# pyqapp - Cloudflare Workers API Backend

Production-ready TypeScript API backend for exam-prep application (JEE/NEET PYQs) using Cloudflare Workers and Supabase.

## 🚀 Quick Start

### Prerequisites
- Node.js 18+ and npm
- Cloudflare account
- Supabase project with database schema set up

### Installation

```bash
# Install dependencies
npm install

# Create local environment file
cp .dev.vars.example .dev.vars
# Edit .dev.vars with your Supabase credentials
```

### Local Development

```bash
# Start local development server
npm run dev
```

Worker will be available at `http://localhost:8787`

### Deployment

```bash
# Set production secrets (one-time setup)
wrangler secret put SUPABASE_URL
wrangler secret put SUPABASE_SERVICE_ROLE_KEY

# Deploy to Cloudflare
npm run deploy
```

## 📚 API Endpoints

### Public Endpoints (No Auth Required)

#### Get All Subjects
```
GET /api/subjects
```

#### Get Chapters for a Subject
```
GET /api/subjects/:subjectId/chapters
```

#### Get Questions
```
GET /api/questions?subjectId={id}&chapterId={id}&years={3|5|10|all}&difficulty={Easy|Medium|Hard|all}&cohort={id}&page={1}&limit={20}
```

Query Parameters:
- `subjectId` (required) - Subject UUID
- `chapterId` (required) - Chapter UUID
- `cohort` (required) - Cohort UUID
- `years` (optional) - Filter by year range: `3`, `5`, `10`, or `all` (default: `all`)
- `difficulty` (optional) - Filter by difficulty: `Easy`, `Medium`, `Hard`, or `all` (default: `all`)
- `page` (optional) - Page number (default: `1`)
- `limit` (optional) - Items per page (default: `20`, max: `50`)

Returns: Questions array with pagination metadata. If authenticated, includes `bookmarked` field.

#### Get Single Question
```
GET /api/questions/:questionId
```

Returns: Question with options, explanation, and bookmark state (if authenticated)

### Protected Endpoints (Auth Required)

All protected endpoints require `Authorization: Bearer <JWT>` header.

#### Get User Bookmarks
```
GET /api/bookmarks
```

#### Toggle Bookmark
```
POST /api/bookmarks/toggle
Content-Type: application/json

{
  "questionId": "uuid"
}
```

Returns: `{ bookmarked: true }` or `{ bookmarked: false }`

#### Create Test
```
POST /api/tests
Content-Type: application/json

{
  "questionIds": ["uuid1", "uuid2", ...],
  "timeLimit": 10800
}
```

#### Submit Test
```
POST /api/tests/:testId/submit
Content-Type: application/json

{
  "answers": [
    {
      "questionId": "uuid",
      "selectedOptionId": "uuid"  // null or omit for skipped
    }
  ]
}
```

Returns:
```json
{
  "testId": "uuid",
  "total": 10,
  "correct": 7,
  "incorrect": 2,
  "skipped": 1,
  "status": "completed"
}
```

## 🏗️ Project Structure

```
pyqapp/
├── src/
│   ├── index.ts              # Main entry point
│   ├── router.ts             # Request routing
│   ├── supabase.ts           # Supabase client
│   ├── auth.ts               # Authentication middleware
│   ├── handlers/             # API endpoint handlers
│   │   ├── subjects.ts
│   │   ├── chapters.ts
│   │   ├── questions.ts
│   │   ├── bookmarks.ts
│   │   └── tests.ts
│   └── utils/                # Utilities
│       ├── response.ts       # Response helpers
│       └── cache.ts          # Caching utilities
├── wrangler.toml             # Cloudflare Worker config
├── package.json
└── tsconfig.json
```

## ⚡ Features

### Caching Strategy
- **Subjects**: 1 hour TTL
- **Chapters**: 1 hour TTL
- **Questions**: 10 minutes TTL
- **User-specific data**: NO caching (bookmarks, tests)

### Pagination
- Default: 20 items per page
- Maximum: 50 items per page

### Authentication
- JWT validation via Supabase Auth
- Optional auth for read endpoints (adds bookmark state)
- Required auth for write endpoints

### Error Handling
- Consistent JSON error responses
- Proper HTTP status codes
- CORS support for all endpoints

## 🔐 Security

- ✅ No hardcoded credentials
- ✅ Service role key stored in Wrangler secrets
- ✅ JWT validation for protected routes
- ✅ Test ownership verification
- ✅ CORS headers configured

## 🗄️ Database Tables

The backend expects these tables in Supabase:
- `subjects`
- `chapters`
- `questions`
- `options`
- `explanations`
- `cohorts`
- `question_cohorts`
- `bookmarks`
- `tests`
- `test_answers`

**Note**: Database schema should already exist. This backend does NOT modify schema.

## 📝 Environment Variables

### Local Development (.dev.vars)
```
SUPABASE_URL=your-supabase-url
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
```

### Production (Wrangler Secrets)
```bash
wrangler secret put SUPABASE_URL
wrangler secret put SUPABASE_SERVICE_ROLE_KEY
```

## 🧪 Testing

```bash
# Start dev server
npm run dev

# Test public endpoint
curl http://localhost:8787/api/subjects

# Test protected endpoint (replace TOKEN with actual JWT)
curl -H "Authorization: Bearer TOKEN" http://localhost:8787/api/bookmarks
```

## 📦 Dependencies

- `@supabase/supabase-js` - Supabase client
- `@cloudflare/workers-types` - TypeScript types
- `typescript` - TypeScript compiler
- `wrangler` - Cloudflare Workers CLI

## 🚀 Deployment Checklist

- [ ] Set Supabase secrets via `wrangler secret put`
- [ ] Test all endpoints locally
- [ ] Run `npm run deploy`
- [ ] Verify deployed endpoints
- [ ] Update frontend API base URL

## 📄 License

MIT
