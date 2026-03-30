# fynd-core-be

A production-ready social graph backend built with **Node.js**, **Express**, **MongoDB**, and **Redis**.

Core feature: BFS-based friend recommendations traversing adjacency lists, with mutual connection queries served from Redis cache.

---

## Tech Stack

| Layer | Technology |
|---|---|
| Runtime | Node.js ≥ 18 |
| Framework | Express 4 |
| Database | MongoDB (Mongoose) |
| Cache | Redis (ioredis) |
| Auth | JWT (access + refresh tokens) |
| Validation | Joi |
| Logging | Winston + Morgan |
| Security | Helmet, CORS, rate-limit-redis |

---

## Getting Started

### Prerequisites
- Node.js ≥ 18
- MongoDB running locally (or a remote URI)
- Redis on `127.0.0.1:6379` _(optional — app works without it, caching is skipped)_

### Installation

```bash
git clone <repo-url>
cd fynd-core-be
npm install
cp .env.example .env
```

### Configure `.env`

```env
MONGO_URI=mongodb://localhost:27017/fynd_core_be
JWT_ACCESS_SECRET=your_long_random_secret
JWT_REFRESH_SECRET=another_long_random_secret
```

All other values have sensible defaults. See `.env.example` for the full list.

### Run

```bash
# Development (with auto-reload)
npm run dev

# Production
npm start
```

Server starts on `http://localhost:3000` by default.

---

## Project Structure

```
fynd-core-be/
├── server.js               # Entry point — startup & graceful shutdown
├── src/
│   ├── app.js              # Express app (middleware stack, routes)
│   ├── config/
│   │   ├── env.js          # Env validation (fails fast on missing vars)
│   │   ├── constants.js    # Cache keys, HTTP codes, BFS limits
│   │   ├── database.js     # MongoDB connection + pooling
│   │   └── redis.js        # ioredis client + reconnect strategy
│   ├── models/
│   │   ├── User.model.js           # Adjacency-list graph node
│   │   └── FriendRequest.model.js  # Request lifecycle
│   ├── services/
│   │   ├── graph.service.js         # BFS traversal engine
│   │   ├── cache.service.js         # Cache-aside Redis wrapper
│   │   ├── auth.service.js          # Register, login, token management
│   │   ├── user.service.js          # Profile CRUD & search
│   │   ├── friend.service.js        # Friendship lifecycle
│   │   ├── recommendation.service.js# BFS + cache orchestration
│   │   └── feed.service.js          # Friend activity feed
│   ├── controllers/         # Thin HTTP handlers
│   ├── routes/v1/           # Versioned REST routes
│   ├── middlewares/         # auth, rate-limit, validate, error, logger
│   ├── validators/          # Joi schemas
│   └── utils/               # logger, AppError, asyncHandler, jwt, pagination
```

---

## API Reference

All routes are prefixed with `/api/v1`.

### Auth

```
POST   /auth/register         Register new account
POST   /auth/login            Login → returns access token + refresh cookie
POST   /auth/refresh          Issue new access token from refresh token
POST   /auth/logout           Revoke tokens (requires Bearer token)
```

### Users

```
GET    /users/me              My profile (cached)
PUT    /users/me              Update profile
DELETE /users/me              Soft-delete account
GET    /users/search?q=       Search by username / full name
GET    /users/:userId         Any user's public profile
```

### Friends

```
GET    /friends                            My friends list (paginated)
GET    /friends/requests/pending           Incoming pending requests
POST   /friends/request/:receiverId        Send friend request
PUT    /friends/request/:requestId/accept  Accept request
PUT    /friends/request/:requestId/reject  Reject request
DELETE /friends/request/:requestId/cancel  Cancel sent request
DELETE /friends/:friendId                  Unfriend
```

### Recommendations

```
GET    /recommendations?limit=20       BFS friend suggestions (Redis: 5 min TTL)
GET    /recommendations/mutual/:userId Mutual connections (Redis: 10 min TTL)
```

### Feed

```
GET    /feed?page=1&limit=20   Friend activity feed (Redis: 2 min TTL)
```

### Health

```
GET    /health    Returns MongoDB & Redis connection status
```

---

## Authentication

All routes except `/auth/register`, `/auth/login`, `/auth/refresh`, and `/health` require a Bearer token:

```
Authorization: Bearer <accessToken>
```

- **Access tokens** expire in 15 minutes
- **Refresh tokens** are stored in an HttpOnly cookie and expire in 7 days
- On logout, the access token JTI is blacklisted in Redis

---

## Graph Engine (BFS)

Friends are stored as an **adjacency list** (`friends: [ObjectId]`) on each `User` document.

**Recommendation algorithm:**
1. Fetch the seed user's direct friends (level 1)
2. Batch-fetch level-1 friends' friends via `$in` query (level 2)
3. Score each new candidate by how many level-1 nodes introduced them (mutual count)
4. Sort descending by mutual count, return top N
5. Cache result in Redis for 5 minutes; invalidate on any friend change

**Mutual connections:** Set intersection of two users' `friends` arrays — cached for 10 minutes.

---

## Redis Behaviour

Redis is **fully active** but non-blocking:

- If Redis is unavailable at startup, a warning is logged and the app continues without caching (live MongoDB query on every request)
- ioredis reconnects automatically with exponential backoff (50 ms → 2 s cap, max 10 retries)
- Once Redis recovers, caching resumes transparently
- The `/health` endpoint shows the current Redis status

---

## Rate Limits

| Scope | Limit |
|---|---|
| Global | 100 req / 15 min |
| Auth endpoints | 10 req / 15 min |
| Graph/recommendation | 200 req / 1 min |

Limits use the Redis store when available, fall back to in-memory.

---

## Environment Variables

| Variable | Default | Description |
|---|---|---|
| `PORT` | `3000` | HTTP port |
| `NODE_ENV` | `development` | Environment |
| `MONGO_URI` | _(required)_ | MongoDB connection string |
| `REDIS_HOST` | `127.0.0.1` | Redis host |
| `REDIS_PORT` | `6379` | Redis port |
| `REDIS_PASSWORD` | _(empty)_ | Redis password |
| `JWT_ACCESS_SECRET` | _(required)_ | Access token signing secret |
| `JWT_REFRESH_SECRET` | _(required)_ | Refresh token signing secret |
| `JWT_ACCESS_EXPIRES_IN` | `15m` | Access token lifetime |
| `JWT_REFRESH_EXPIRES_IN` | `7d` | Refresh token lifetime |
| `BFS_MAX_DEPTH` | `2` | BFS traversal depth |
| `RECOMMENDATION_LIMIT` | `20` | Max recommendations returned |
| `RECOMMENDATION_CACHE_TTL` | `300` | Cache TTL in seconds |
| `MUTUAL_CACHE_TTL` | `600` | Mutual connections cache TTL |
| `FEED_CACHE_TTL` | `120` | Feed cache TTL |

See `.env.example` for the complete list.

---

## Quick Test

```bash
# Register
curl -X POST http://localhost:3000/api/v1/auth/register \
  -H "Content-Type: application/json" \
  -d '{"username":"alice","email":"alice@test.com","password":"Test@1234","fullName":"Alice"}'

# Login
curl -X POST http://localhost:3000/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"alice@test.com","password":"Test@1234"}'

# Get recommendations (replace <token> with accessToken from login)
curl http://localhost:3000/api/v1/recommendations \
  -H "Authorization: Bearer <token>"

# Health check
curl http://localhost:3000/health
```
