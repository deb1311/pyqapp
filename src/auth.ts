import { SupabaseClient } from '@supabase/supabase-js';

/**
 * Authenticated user interface
 */
export interface AuthenticatedUser {
    id: string;
    email?: string;
}

/**
 * Extract JWT token from Authorization header
 */
export function extractToken(request: Request): string | null {
    const authHeader = request.headers.get('Authorization');
    if (!authHeader) return null;

    const parts = authHeader.split(' ');
    if (parts.length !== 2 || parts[0] !== 'Bearer') return null;

    return parts[1];
}

/**
 * Authenticate user using JWT token
 * Returns authenticated user or throws error
 */
export async function authenticateUser(
    request: Request,
    supabase: SupabaseClient
): Promise<AuthenticatedUser> {
    const token = extractToken(request);

    if (!token) {
        throw new Error('Missing authorization token');
    }

    // Validate the JWT token using Supabase Auth
    const { data, error } = await supabase.auth.getUser(token);

    if (error || !data.user) {
        throw new Error('Invalid or expired token');
    }

    return {
        id: data.user.id,
        email: data.user.email,
    };
}

/**
 * Optional authentication - returns user if authenticated, null otherwise
 */
export async function getOptionalUser(
    request: Request,
    supabase: SupabaseClient
): Promise<AuthenticatedUser | null> {
    try {
        return await authenticateUser(request, supabase);
    } catch (error) {
        return null;
    }
}
