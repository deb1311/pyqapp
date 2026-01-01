import { SupabaseClient } from '@supabase/supabase-js';
import { jsonResponse, errorResponse } from '../utils/response';
import { getCachedResponse, cacheResponse, CACHE_TTL, createCacheableRequest } from '../utils/cache';
import { Env } from '../supabase';

/**
 * GET /api/subjects/:subjectId/chapters
 * Returns chapters for a specific subject
 */
export async function getChapters(
    request: Request,
    supabase: SupabaseClient,
    env: Env,
    params: Record<string, string>
): Promise<Response> {
    try {
        const { subjectId } = params;

        if (!subjectId) {
            return errorResponse('Missing subjectId parameter', 400);
        }

        // Try to get cached response
        const cacheableRequest = createCacheableRequest(request.url);
        const cached = await getCachedResponse(cacheableRequest);
        if (cached) {
            return cached;
        }

        // Fetch chapters from Supabase
        const { data, error } = await supabase
            .from('chapters')
            .select('*')
            .eq('subject_id', subjectId)
            .order('chapter_number');

        if (error) {
            console.error('Error fetching chapters:', error);
            return errorResponse('Failed to fetch chapters', 500);
        }

        // Create response
        const response = jsonResponse(data);

        // Cache the response
        await cacheResponse(cacheableRequest, response, CACHE_TTL.CHAPTERS);

        return response;
    } catch (error) {
        console.error('Unexpected error in getChapters:', error);
        return errorResponse('Internal server error', 500);
    }
}
