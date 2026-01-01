import { SupabaseClient } from '@supabase/supabase-js';
import { jsonResponse, errorResponse } from '../utils/response';
import { getCachedResponse, cacheResponse, CACHE_TTL, createCacheableRequest } from '../utils/cache';
import { Env } from '../supabase';

/**
 * GET /api/subjects
 * Returns all subjects
 */
export async function getSubjects(
    request: Request,
    supabase: SupabaseClient,
    env: Env
): Promise<Response> {
    try {
        // Try to get cached response
        const cacheableRequest = createCacheableRequest(request.url);
        const cached = await getCachedResponse(cacheableRequest);
        if (cached) {
            return cached;
        }

        // Fetch subjects from Supabase
        const { data, error } = await supabase
            .from('subjects')
            .select('*')
            .order('name');

        if (error) {
            console.error('Error fetching subjects:', error);
            return errorResponse('Failed to fetch subjects', 500);
        }

        // Create response
        const response = jsonResponse(data);

        // Cache the response
        await cacheResponse(cacheableRequest, response, CACHE_TTL.SUBJECTS);

        return response;
    } catch (error) {
        console.error('Unexpected error in getSubjects:', error);
        return errorResponse('Internal server error', 500);
    }
}
