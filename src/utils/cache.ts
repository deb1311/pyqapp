/**
 * Cache utility functions using Cloudflare Cache API
 */

/**
 * Cache TTL configurations (in seconds)
 */
export const CACHE_TTL = {
    SUBJECTS: 3600, // 1 hour
    CHAPTERS: 3600, // 1 hour
    QUESTIONS: 600, // 10 minutes (updated per user requirements)
} as const;

/**
 * Generate a cache key for a request
 */
export function generateCacheKey(url: string): string {
    return new URL(url).toString();
}

/**
 * Get cached response if available
 */
export async function getCachedResponse(request: Request): Promise<Response | null> {
    try {
        const cache = caches.default;
        const response = await cache.match(request);
        return response || null;
    } catch (error) {
        console.error('Cache fetch error:', error);
        return null;
    }
}

/**
 * Cache a response with TTL
 */
export async function cacheResponse(
    request: Request,
    response: Response,
    ttl: number
): Promise<void> {
    try {
        const cache = caches.default;
        // Clone the response to avoid consuming it
        const responseToCache = response.clone();

        // Add cache-control headers
        const headers = new Headers(responseToCache.headers);
        headers.set('Cache-Control', `public, max-age=${ttl}`);

        const cachedResponse = new Response(responseToCache.body, {
            status: responseToCache.status,
            statusText: responseToCache.statusText,
            headers,
        });

        await cache.put(request, cachedResponse);
    } catch (error) {
        console.error('Cache put error:', error);
    }
}

/**
 * Create a cacheable request from URL
 */
export function createCacheableRequest(url: string): Request {
    return new Request(url, {
        method: 'GET',
    });
}
