import { createSupabaseClient, Env } from './supabase';
import { Router } from './router';
import { handleOptions, errorResponse } from './utils/response';

// Import handlers
import { getSubjects } from './handlers/subjects';
import { getChapters } from './handlers/chapters';
import { getQuestions, getQuestionById } from './handlers/questions';
import { getBookmarks, toggleBookmark } from './handlers/bookmarks';
import { createTest, submitTest } from './handlers/tests';

/**
 * Main Cloudflare Worker entry point
 */
export default {
    async fetch(request: Request, env: Env): Promise<Response> {
        try {
            // Handle CORS preflight
            if (request.method === 'OPTIONS') {
                return handleOptions();
            }

            // Create Supabase client
            const supabase = createSupabaseClient(env);

            // Initialize router
            const router = new Router();

            // Register routes

            // Public routes - Subjects & Chapters
            router.get('/api/subjects', getSubjects);
            router.get('/api/subjects/:subjectId/chapters', getChapters);

            // Public routes - Questions
            router.get('/api/questions', getQuestions);
            router.get('/api/questions/:questionId', getQuestionById);

            // Protected routes - Bookmarks
            router.get('/api/bookmarks', getBookmarks);
            router.post('/api/bookmarks/toggle', toggleBookmark);

            // Protected routes - Tests
            router.post('/api/tests', createTest);
            router.post('/api/tests/:testId/submit', submitTest);

            // Handle the request
            const response = await router.handle(request, supabase, env);

            if (response) {
                return response;
            }

            // No route matched
            return errorResponse('Route not found', 404);
        } catch (error) {
            console.error('Unhandled error in worker:', error);
            return errorResponse('Internal server error', 500);
        }
    },
};
