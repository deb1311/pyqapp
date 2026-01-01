import { SupabaseClient } from '@supabase/supabase-js';
import { jsonResponse, errorResponse, parseJsonBody } from '../utils/response';
import { authenticateUser } from '../auth';
import { Env } from '../supabase';

/**
 * POST /api/tests
 * Create a new test
 */
export async function createTest(
    request: Request,
    supabase: SupabaseClient,
    env: Env
): Promise<Response> {
    try {
        // Authenticate user
        const user = await authenticateUser(request, supabase);

        // Parse request body
        const body = await parseJsonBody<{
            questionIds: string[];
            timeLimit: number;
        }>(request);

        if (!body.questionIds || !Array.isArray(body.questionIds) || body.questionIds.length === 0) {
            return errorResponse('Missing or invalid questionIds array', 400);
        }

        if (!body.timeLimit || typeof body.timeLimit !== 'number') {
            return errorResponse('Missing or invalid timeLimit', 400);
        }

        const { questionIds, timeLimit } = body;

        // Create test record
        const { data: test, error: insertError } = await supabase
            .from('tests')
            .insert({
                user_id: user.id,
                question_ids: questionIds,
                time_limit: timeLimit,
                status: 'in_progress',
            })
            .select()
            .single();

        if (insertError) {
            console.error('Error creating test:', insertError);
            return errorResponse('Failed to create test', 500);
        }

        return jsonResponse(test, 201);
    } catch (error: any) {
        if (error.message === 'Missing authorization token' || error.message === 'Invalid or expired token') {
            return errorResponse(error.message, 401);
        }
        if (error.message === 'Invalid JSON in request body') {
            return errorResponse(error.message, 400);
        }
        console.error('Unexpected error in createTest:', error);
        return errorResponse('Internal server error', 500);
    }
}

/**
 * POST /api/tests/:testId/submit
 * Submit test answers and calculate results
 */
export async function submitTest(
    request: Request,
    supabase: SupabaseClient,
    env: Env,
    params: Record<string, string>
): Promise<Response> {
    try {
        const { testId } = params;

        if (!testId) {
            return errorResponse('Missing testId parameter', 400);
        }

        // Authenticate user
        const user = await authenticateUser(request, supabase);

        // Parse request body
        const body = await parseJsonBody<{
            answers: Array<{
                questionId: string;
                selectedOptionId?: string;
            }>;
        }>(request);

        if (!body.answers || !Array.isArray(body.answers)) {
            return errorResponse('Missing or invalid answers array', 400);
        }

        const { answers } = body;

        // Fetch test and verify ownership
        const { data: test, error: testError } = await supabase
            .from('tests')
            .select('*')
            .eq('id', testId)
            .single();

        if (testError) {
            if (testError.code === 'PGRST116') {
                return errorResponse('Test not found', 404);
            }
            console.error('Error fetching test:', testError);
            return errorResponse('Failed to fetch test', 500);
        }

        // Verify ownership
        if (test.user_id !== user.id) {
            return errorResponse('Unauthorized: Test does not belong to user', 403);
        }

        // Check if test is already completed
        if (test.status === 'completed') {
            return errorResponse('Test has already been submitted', 400);
        }

        // Process each answer
        let correct = 0;
        let incorrect = 0;
        let skipped = 0;

        const testAnswers = [];

        for (const answer of answers) {
            const { questionId, selectedOptionId } = answer;

            // Determine if answer is correct
            let isCorrect = false;
            let isSkipped = !selectedOptionId;

            if (selectedOptionId) {
                // Fetch the correct answer for this question
                const { data: option, error: optionError } = await supabase
                    .from('options')
                    .select('is_correct')
                    .eq('id', selectedOptionId)
                    .eq('question_id', questionId)
                    .single();

                if (optionError) {
                    console.error('Error fetching option:', optionError);
                    // Log but continue processing other answers
                    isCorrect = false;
                } else {
                    isCorrect = option?.is_correct || false;
                }
            }

            // Update counters
            if (isSkipped) {
                skipped++;
            } else if (isCorrect) {
                correct++;
            } else {
                incorrect++;
            }

            // Prepare test answer record
            testAnswers.push({
                test_id: testId,
                question_id: questionId,
                selected_option_id: selectedOptionId || null,
                is_correct: isCorrect,
                is_skipped: isSkipped,
            });
        }

        // Insert all test answers
        const { error: answersError } = await supabase
            .from('test_answers')
            .insert(testAnswers);

        if (answersError) {
            console.error('Error inserting test answers:', answersError);
            return errorResponse('Failed to save test answers', 500);
        }

        // Update test with results - store as raw counts (per user requirements)
        const { error: updateError } = await supabase
            .from('tests')
            .update({
                status: 'completed',
                correct_count: correct,
                incorrect_count: incorrect,
                skipped_count: skipped,
                completed_at: new Date().toISOString(),
            })
            .eq('id', testId);

        if (updateError) {
            console.error('Error updating test:', updateError);
            return errorResponse('Failed to update test', 500);
        }

        // Return detailed results
        const results = {
            testId,
            total: answers.length,
            correct,
            incorrect,
            skipped,
            status: 'completed',
        };

        return jsonResponse(results);
    } catch (error: any) {
        if (error.message === 'Missing authorization token' || error.message === 'Invalid or expired token') {
            return errorResponse(error.message, 401);
        }
        if (error.message === 'Invalid JSON in request body') {
            return errorResponse(error.message, 400);
        }
        console.error('Unexpected error in submitTest:', error);
        return errorResponse('Internal server error', 500);
    }
}
