/**
 * Response utility functions for consistent API responses
 */

export interface ApiResponse<T = any> {
    success: boolean;
    data?: T;
    error?: string;
    message?: string;
}

/**
 * Create a success JSON response
 */
export function jsonResponse<T>(data: T, status: number = 200): Response {
    return new Response(JSON.stringify({ success: true, data }), {
        status,
        headers: {
            'Content-Type': 'application/json',
            ...corsHeaders(),
        },
    });
}

/**
 * Create an error JSON response
 */
export function errorResponse(message: string, status: number = 500): Response {
    return new Response(JSON.stringify({ success: false, error: message }), {
        status,
        headers: {
            'Content-Type': 'application/json',
            ...corsHeaders(),
        },
    });
}

/**
 * CORS headers for all responses
 */
export function corsHeaders(): Record<string, string> {
    return {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    };
}

/**
 * Handle CORS preflight requests
 */
export function handleOptions(): Response {
    return new Response(null, {
        status: 204,
        headers: corsHeaders(),
    });
}

/**
 * Parse request body as JSON
 */
export async function parseJsonBody<T>(request: Request): Promise<T> {
    try {
        return await request.json();
    } catch (error) {
        throw new Error('Invalid JSON in request body');
    }
}
