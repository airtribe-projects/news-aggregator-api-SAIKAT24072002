# Personalized News Aggregator API

A REST API that authenticates users, stores their news preferences, retrieves personalized or searched articles from NewsAPI.org, and lets each user maintain private read and favorite lists. Data is intentionally stored in memory, matching the lightweight assignment architecture.

## Features

- Registration with validation and bcrypt password hashing
- Login with expiring HS256 JSON Web Tokens
- Bearer-token authentication on all user and news resources
- Replaceable, user-specific news preferences
- Personalized feed and keyword search through NewsAPI.org
- Stable article IDs derived from provider URLs
- Idempotent read and favorite operations
- Deterministic, TTL-based result caching
- Provider timeout, rate-limit, malformed-response, and availability handling
- Consistent validation errors, unknown-route handling, and centralized error responses

## Technology

Node.js 18+, Express 4, bcryptjs, jsonwebtoken, the built-in Fetch API, Tap, and Supertest.

## Project structure

```text
app.js                     Express application (safe to import in tests)
server.js                  Listening process entry point
src/config.js              Environment configuration
src/middleware/            Authentication and error middleware
src/routes/                User and news endpoints
src/services/              NewsAPI client and TTL cache
src/utils/                 Validation and async helpers
src/storage.js             In-memory user storage
test/                      Supplied and additional integration tests
```

## Setup

Prerequisites: Node.js 18 or newer, npm, and a NewsAPI.org development key for live news.

```bash
npm install
cp .env.example .env
npm start
```

On Windows PowerShell, use `Copy-Item .env.example .env`. Replace all placeholder secrets before deployment. The server defaults to `http://localhost:3000`.

### Environment variables

| Variable | Purpose | Default |
| --- | --- | --- |
| `PORT` | HTTP port | `3000` |
| `NODE_ENV` | Runtime environment | `development` |
| `JWT_SECRET` | Token signing secret; mandatory in production | development-only fallback outside production |
| `JWT_EXPIRES_IN` | jsonwebtoken lifetime expression | `1h` |
| `NEWS_API_KEY` | NewsAPI.org key | empty |
| `NEWS_API_BASE_URL` | Provider API root (also useful for isolated tests) | `https://newsapi.org/v2` |
| `NEWS_REQUEST_TIMEOUT_MS` | Upstream timeout | `5000` |
| `CACHE_TTL_MS` | News/search cache lifetime | `300000` |

If `NEWS_API_KEY` is absent, authenticated feed and search requests return an honest empty `news` array with `providerConfigured: false`; the service never fabricates articles.

## Authentication

Register, then submit the same email/password to login. Send the returned JWT on protected requests:

```http
Authorization: Bearer <jwt>
```

Tokens use HS256 and contain the user's internal ID as `sub`. Missing, malformed, invalid, expired, or unknown-user tokens return `401`. Password hashes are never included in API responses.

## Endpoints

All bodies are JSON. Every `/news` endpoint and both preference endpoints require a Bearer token.

| Method | Path | Body | Success |
| --- | --- | --- | --- |
| `GET` | `/health` | — | `200 { "status": "ok" }` |
| `POST` | `/users/signup` | `name`, `email`, `password`, `preferences` | `200`, sanitized user |
| `POST` | `/users/login` | `email`, `password` | `200`, JWT token |
| `GET` | `/users/preferences` | — | `200`, preferences |
| `PUT` | `/users/preferences` | `preferences` | `200`, replaced preferences |
| `GET` | `/news` | — | `200`, personalized news |
| `GET` | `/news/search/:keyword` | — | `200`, matching news |
| `POST` | `/news/:id/read` | — | `200`, saved article |
| `POST` | `/news/:id/favorite` | — | `200`, saved article |
| `GET` | `/news/read` | — | `200`, user's read articles |
| `GET` | `/news/favorites` | — | `200`, user's favorites |

Preferences must be a non-empty array of at most 20 non-empty strings, each at most 50 characters. Passwords must be 8–128 characters and contain uppercase, lowercase, numeric, and special characters. To mark an article, first retrieve it from `/news` or `/news/search/:keyword`, then use its returned `id`.

### Example requests

```bash
curl -X POST http://localhost:3000/users/signup \
  -H "Content-Type: application/json" \
  -d '{"name":"Clark Kent","email":"clark@example.com","password":"Krypt0n!te","preferences":["technology","science"]}'

curl -X POST http://localhost:3000/users/login \
  -H "Content-Type: application/json" \
  -d '{"email":"clark@example.com","password":"Krypt0n!te"}'

curl http://localhost:3000/news \
  -H "Authorization: Bearer <jwt>"

curl http://localhost:3000/news/search/artificial%20intelligence \
  -H "Authorization: Bearer <jwt>"

curl -X POST http://localhost:3000/news/<article-id>/favorite \
  -H "Authorization: Bearer <jwt>"
```

Typical success:

```json
{
  "news": [],
  "cached": false,
  "providerConfigured": false
}
```

Errors have one shape:

```json
{
  "error": {
    "code": "INVALID_CREDENTIALS",
    "message": "Invalid email or password"
  }
}
```

Common statuses are `200` success, `400` malformed/invalid input, `401` authentication failure, `404` route or article not found, `409` duplicate account, `429` provider rate limit, `502` rejected/malformed provider response, `503` provider unavailable, and `504` provider timeout.

## Caching and provider behavior

Personalized results are cached by normalized preference query; searches are cached separately by normalized keyword. Entries expire after `CACHE_TTL_MS`. Only public provider results are shared, while preferences and saved lists remain per-user. NewsAPI.org's free development plan may impose request quotas, result limits, delayed data, and production-use restrictions; consult the provider's current terms.

## Tests

```bash
npm test
```

The suite uses provider mocks and requires no real API key. It covers the supplied contract plus authentication edge cases, caching, searches, saved lists, provider failures/timeouts, malformed JSON, and unknown routes.

## Security and limitations

- `.env`, logs, coverage, and dependencies are ignored by Git. Never commit real tokens or secrets.
- Configure a long random `JWT_SECRET` and HTTPS in production.
- Storage and cache are process-local and reset whenever the server restarts; this is not suitable for horizontal scaling.
- There is no token revocation or refresh-token flow.
- Article read/favorite operations work on articles already observed by the running process.
- The API does not conceal NewsAPI.org licensing or free-tier constraints; live behavior depends on the configured provider account.
