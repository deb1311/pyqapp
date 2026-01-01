import { SupabaseClient } from '@supabase/supabase-js';
import { jsonResponse, errorResponse } from '../utils/response';
import { getCachedResponse, cacheResponse, CACHE_TTL, createCacheableRequest } from '../utils/cache';
import { getOptionalUser } from '../auth';
import { Env } from '../supabase';

/**
 * Pagination constants
 */
const DEFAULT_PAGE_LIMIT = 20;
const MAX_PAGE_LIMIT = 50;

/**
 * GET /api/questions
 * Query params: subjectId, chapterId, years, difficulty, cohort, page, limit
 */
export async function getQuestions(
    request: Request,
    supabase: SupabaseClient,
    env: Env
): Promise<Response> {
    try {
        const url = new URL(request.url);
        const subjectId = url.searchParams.get('subjectId');
        const chapterId = url.searchParams.get('chapterId');
        const years = url.searchParams.get('years') || 'all';
        const difficulty = url.searchParams.get('difficulty') || 'all';
        const cohort = url.searchParams.get('cohort');
        const page = parseInt(url.searchParams.get('page') || '1', 10);
        const limit = Math.min(
            parseInt(url.searchParams.get('limit') || String(DEFAULT_PAGE_LIMIT), 10),
            MAX_PAGE_LIMIT
        );

        // Validate required parameters
        if (!subjectId || !chapterId || !cohort) {
            return errorResponse('Missing required parameters: subjectId, chapterId, cohort', 400);
        }

        // Check for optional user authentication (for bookmark state)
        const user = await getOptionalUser(request, supabase);

        // If user is authenticated, DO NOT cache (user-specific bookmark data)
        const shouldCache = !user;
        let cached = null;

        if (shouldCache) {
            const cacheableRequest = createCacheableRequest(request.url);
            cached = await getCachedResponse(cacheableRequest);
            if (cached) {
                return cached;
            }
        }

        // Build base query - join with question_cohorts to filter by cohort
        let query = supabase
            .from('questions')
            .select('*, question_cohorts!inner(cohort_id)', { count: 'exact' })
            .eq('subject_id', subjectId)
            .eq('chapter_id', chapterId)
            .eq('question_cohorts.cohort_id', cohort);

        // Apply year filter
        if (years !== 'all') {
            const yearNum = parseInt(years, 10);
            if (!isNaN(yearNum)) {
                const currentYear = new Date().getFullYear();
                const minYear = currentYear - yearNum;
                query = query.gte('year', minYear);
            }
        }

        // Apply difficulty filter
        if (difficulty !== 'all') {
            query = query.eq('difficulty', difficulty);
        }

        // Apply pagination
        const offset = (page - 1) * limit;
        query = query.range(offset, offset + limit - 1);

        // Execute query
        const { data, error, count } = await query;

        if (error) {
            console.error('Error fetching questions:', error);
            return errorResponse('Failed to fetch questions', 500);
        }

        // If user is authenticated, fetch bookmark states
        let questionsWithBookmarks = data;
        if (user && data) {
            const questionIds = data.map((q: any) => q.id);

            const { data: bookmarks } = await supabase
                .from('bookmarks')
                .select('question_id')
                .eq('user_id', user.id)
                .in('question_id', questionIds);

            const bookmarkedIds = new Set(bookmarks?.map((b: any) => b.question_id) || []);

            questionsWithBookmarks = data.map((q: any) => ({
                ...q,
                bookmarked: bookmarkedIds.has(q.id),
            }));
        }

        // Prepare response with pagination metadata
        const responseData = {
            questions: questionsWithBookmarks,
            pagination: {
                page,
                limit,
                total: count || 0,
                totalPages: Math.ceil((count || 0) / limit),
            },
        };

        const response = jsonResponse(responseData);

        // Cache only if no user-specific data
        if (shouldCache) {
            const cacheableRequest = createCacheableRequest(request.url);
            await cacheResponse(cacheableRequest, response, CACHE_TTL.QUESTIONS);
        }

        return response;
    } catch (error) {
        console.error('Unexpected error in getQuestions:', error);
        return errorResponse('Internal server error', 500);
    }
}

/**
 * GET /api/questions/:questionId
 * Returns single question with options, explanation, and bookmark state
 */
export async function getQuestionById(
    request: Request,
    supabase: SupabaseClient,
    env: Env,
    params: Record<string, string>
): Promise<Response> {
    try {
        const { questionId } = params;

        if (!questionId) {
            return errorResponse('Missing questionId parameter', 400);
        }

        // Check for optional user authentication
        const user = await getOptionalUser(request, supabase);

        // Fetch question with options and explanation
        const { data: question, error: questionError } = await supabase
            .from('questions')
            .select('*, options(*), explanations(*)')
            .eq('id', questionId)
            .single();

        if (questionError) {
            if (questionError.code === 'PGRST116') {
                return errorResponse('Question not found', 404);
            }
            console.error('Error fetching question:', questionError);
            return errorResponse('Failed to fetch question', 500);
        }

        // If user is authenticated, fetch bookmark state
        let bookmarked = false;
        if (user) {
            const { data: bookmark } = await supabase
                .from('bookmarks')
                .select('id')
                .eq('user_id', user.id)
                .eq('question_id', questionId)
                .single();

            bookmarked = !!bookmark;
        }

        const responseData = {
            ...question,
            bookmarked,
        };

        return jsonResponse(responseData);
    } catch (error) {
        console.error('Unexpected error in getQuestionById:', error);
        return errorResponse('Internal server error', 500);
    }
}
