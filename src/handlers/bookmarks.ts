import { SupabaseClient } from '@supabase/supabase-js';
import { jsonResponse, errorResponse, parseJsonBody } from '../utils/response';
import { authenticateUser } from '../auth';
import { Env } from '../supabase';

/**
 * GET /api/bookmarks
 * Returns all bookmarks for authenticated user
 */
export async function getBookmarks(
    request: Request,
    supabase: SupabaseClient,
    env: Env
): Promise<Response> {
    try {
        // Authenticate user
        const user = await authenticateUser(request, supabase);

        // Fetch bookmarks with full question data
        const { data, error } = await supabase
            .from('bookmarks')
            .select('*, questions(*)')
            .eq('user_id', user.id)
            .order('created_at', { ascending: false });

        if (error) {
            console.error('Error fetching bookmarks:', error);
            return errorResponse('Failed to fetch bookmarks', 500);
        }

        // Extract just the questions from bookmarks
        const bookmarkedQuestions = data?.map((bookmark: any) => ({
            ...bookmark.questions,
            bookmarked: true,
        })) || [];

        return jsonResponse(bookmarkedQuestions);
    } catch (error: any) {
        if (error.message === 'Missing authorization token' || error.message === 'Invalid or expired token') {
            return errorResponse(error.message, 401);
        }
        console.error('Unexpected error in getBookmarks:', error);
        return errorResponse('Internal server error', 500);
    }
}

/**
 * POST /api/bookmarks/toggle
 * Toggle bookmark for a question
 */
export async function toggleBookmark(
    request: Request,
    supabase: SupabaseClient,
    env: Env
): Promise<Response> {
    try {
        // Authenticate user
        const user = await authenticateUser(request, supabase);

        // Parse request body
        const body = await parseJsonBody<{ questionId: string }>(request);

        if (!body.questionId) {
            return errorResponse('Missing questionId in request body', 400);
        }

        const { questionId } = body;

        // Check if bookmark exists
        const { data: existing, error: fetchError } = await supabase
            .from('bookmarks')
            .select('id')
            .eq('user_id', user.id)
            .eq('question_id', questionId)
            .single();

        if (fetchError && fetchError.code !== 'PGRST116') {
            console.error('Error checking bookmark:', fetchError);
            return errorResponse('Failed to check bookmark', 500);
        }

        let bookmarked = false;

        if (existing) {
            // Bookmark exists - delete it
            const { error: deleteError } = await supabase
                .from('bookmarks')
                .delete()
                .eq('user_id', user.id)
                .eq('question_id', questionId);

            if (deleteError) {
                console.error('Error deleting bookmark:', deleteError);
                return errorResponse('Failed to remove bookmark', 500);
            }

            bookmarked = false;
        } else {
            // Bookmark doesn't exist - create it
            const { error: insertError } = await supabase
                .from('bookmarks')
                .insert({
                    user_id: user.id,
                    question_id: questionId,
                });

            if (insertError) {
                console.error('Error creating bookmark:', insertError);
                return errorResponse('Failed to add bookmark', 500);
            }

            bookmarked = true;
        }

        return jsonResponse({ bookmarked });
    } catch (error: any) {
        if (error.message === 'Missing authorization token' || error.message === 'Invalid or expired token') {
            return errorResponse(error.message, 401);
        }
        if (error.message === 'Invalid JSON in request body') {
            return errorResponse(error.message, 400);
        }
        console.error('Unexpected error in toggleBookmark:', error);
        return errorResponse('Internal server error', 500);
    }
}
