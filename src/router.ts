import { SupabaseClient } from '@supabase/supabase-js';
import { Env } from './supabase';

/**
 * Route handler function type
 */
export type RouteHandler = (
    request: Request,
    supabase: SupabaseClient,
    env: Env,
    params: Record<string, string>
) => Promise<Response>;

/**
 * Route definition
 */
interface Route {
    method: string;
    pattern: RegExp;
    handler: RouteHandler;
    paramNames: string[];
}

/**
 * Simple router for Cloudflare Workers
 */
export class Router {
    private routes: Route[] = [];

    /**
     * Add a GET route
     */
    get(path: string, handler: RouteHandler): void {
        this.addRoute('GET', path, handler);
    }

    /**
     * Add a POST route
     */
    post(path: string, handler: RouteHandler): void {
        this.addRoute('POST', path, handler);
    }

    /**
     * Add a route with method and path pattern
     */
    private addRoute(method: string, path: string, handler: RouteHandler): void {
        const paramNames: string[] = [];

        // Convert path pattern to regex, extracting parameter names
        const pattern = path.replace(/:([a-zA-Z0-9_]+)/g, (_, paramName) => {
            paramNames.push(paramName);
            return '([^/]+)';
        });

        const regex = new RegExp(`^${pattern}$`);

        this.routes.push({
            method,
            pattern: regex,
            handler,
            paramNames,
        });
    }

    /**
     * Match and execute a route
     */
    async handle(
        request: Request,
        supabase: SupabaseClient,
        env: Env
    ): Promise<Response | null> {
        const url = new URL(request.url);
        const path = url.pathname;
        const method = request.method;

        for (const route of this.routes) {
            if (route.method !== method) continue;

            const match = path.match(route.pattern);
            if (!match) continue;

            // Extract path parameters
            const params: Record<string, string> = {};
            route.paramNames.forEach((name, index) => {
                params[name] = match[index + 1];
            });

            // Execute handler
            return await route.handler(request, supabase, env, params);
        }

        return null; // No route matched
    }
}
