# RootLearningfull Plan (Frontend + Backend)

This repo aims to solve "playlist drop-off" by turning learning playlists into shared, social "races":
someone creates a learning post (e.g., a YouTube playlist), manually adds episodes, and others join to
track progress together, discuss episode-specific issues, and upvote helpful replies.

## North Star MVP
- Auth: signup/login (already started) + user profiles.
- Learning posts: create a post with a link (YouTube playlist or any platform) + metadata.
- Episodes: post owner/admin adds ordered episodes (100+ supported).
- Race/join: users join a post and track per-episode completion.
- Progress visibility: show leaderboard/progress bars for participants.
- Discussions: per-episode comments with nested replies + upvotes.

## Proposed Domain Model (DB-first)
Minimal tables (MySQL) to support MVP cleanly.

- users
  - id, name, email, password_hash, avatar_url, bio, created_at
- learning_posts
  - id, owner_user_id, title, description, source_type (youtube/udemy/etc), source_url, cover_url
  - visibility (public/unlisted), created_at, updated_at
- episodes
  - id, post_id, idx (1..N), title, episode_url, duration_seconds (optional), created_at
  - unique(post_id, idx)
- post_participants
  - id, post_id, user_id, joined_at
  - unique(post_id, user_id)
- episode_progress
  - id, post_id, episode_id, user_id, status (not_started/in_progress/done), completed_at, updated_at
  - unique(post_id, episode_id, user_id)
- comments
  - id, post_id, episode_id, user_id, parent_comment_id (nullable), body, created_at, updated_at
  - index(post_id, episode_id)
- comment_votes
  - id, comment_id, user_id, value (+1/-1) OR just (+1) for MVP
  - unique(comment_id, user_id)

Optional later:
- notifications, bookmarks, tags, report/moderation, audit logs.

## Backend Plan (Go + Gin + MySQL)

### 1) Foundation
- Folder conventions: `backend/internal/<feature>` (match existing auth structure).
- Add migrations approach:
  - Option A: lightweight SQL migrations tracked in repo (recommended for this stage).
  - Option B: use a migration tool (goose/atlas) when ready.
- Common utilities:
  - request validation helpers, pagination types, error response shape.
- Auth middleware:
  - JWT validation + user context (existing `internal/middleware/auth.go` can be extended/used).

### 2) Feature Modules (MVP)

1. users
  - GET `/api/me`
  - PATCH `/api/me` (name, bio, avatar_url)

2. learning_posts
  - POST `/api/posts` (create)
  - GET `/api/posts` (public feed + pagination + basic search)
  - GET `/api/posts/:id` (details + counts)
  - PATCH `/api/posts/:id` (owner only)
  - DELETE `/api/posts/:id` (owner only; soft-delete recommended)

3. episodes
  - POST `/api/posts/:id/episodes` (bulk insert/update; owner only)
  - GET `/api/posts/:id/episodes` (ordered list)

4. participation + progress
  - POST `/api/posts/:id/join`
  - POST `/api/posts/:id/leave`
  - GET `/api/posts/:id/progress` (aggregated leaderboard + my progress)
  - PUT `/api/posts/:postId/episodes/:episodeId/progress` (set status/done)

5. comments + replies + votes
  - GET `/api/posts/:postId/episodes/:episodeId/comments` (tree response or flat + parent ids)
  - POST `/api/posts/:postId/episodes/:episodeId/comments` (root comment)
  - POST `/api/comments/:commentId/replies`
  - POST `/api/comments/:commentId/vote` (toggle upvote for MVP)
  - DELETE `/api/comments/:commentId` (author or moderator)

### 3) Implementation Order (Backend)
1. DB migrations for learning_posts + episodes + participants + progress.
2. Auth middleware + `GET /api/me` to validate end-to-end session.
3. Posts CRUD + episodes read endpoints (unblocks frontend browse).
4. Join + progress write + leaderboard aggregation.
5. Comments/replies + upvotes + pagination.
6. Hardening: rate limiting (simple), request validation, improved error messages.

### 4) Non-functional (MVP)
- Pagination defaults (e.g., limit=20).
- Indexes for: feed order, episode list, comments, votes, progress.
- Soft delete fields to avoid orphaned rows (optional but recommended).
- CORS config: restrict origins for production.

## Frontend Plan (Vite + React + React Router)

### 1) App Structure
- Keep feature-first folders (already started): `src/features/<feature>/...`
- Add:
  - `src/features/posts` (feed + post details)
  - `src/features/episodes` (episode list + player link out)
  - `src/features/progress` (my progress + leaderboard)
  - `src/features/comments` (thread UI + vote)
  - `src/components/layout` (navbar, shell)
  - `src/lib/auth` (token + current user helpers)

### 2) Routes (MVP)
- Public:
  - `/login`
  - `/signup`
- Protected:
  - `/` (feed of learning posts)
  - `/posts/new` (create post)
  - `/posts/:postId` (post overview + join + progress summary)
  - `/posts/:postId/episodes` (episode list + completion toggles)
  - `/posts/:postId/episodes/:episodeId` (episode detail + comments thread)
  - `/me` (profile)

### 3) UI/UX (MVP)
- Feed cards: title, platform, participants count, progress snapshot.
- Post detail: join button, episode count, owner info, leaderboard preview.
- Episode list:
  - show idx/title/link
  - quick "mark done" toggle
  - show my completion % and streak (optional)
- Comments:
  - nested replies (2-3 levels is fine for MVP)
  - upvote button + count
  - sort: "Top" (by votes) / "Newest"

### 4) Data Layer
- Extend `src/lib/api.js`:
  - handle non-2xx, attach JSON errors, centralize base URL
  - add `put`, `patch`, `del`
- Add `useAuth()`:
  - stores token/user, reads from localStorage, exposes logout
- Fetch patterns:
  - MVP can use `useEffect` + local state
  - Later: introduce React Query/SWR if needed

### 5) Implementation Order (Frontend)
1. Replace temporary HomePage with Feed page calling `GET /api/posts`.
2. Post creation page + validation.
3. Post detail page + episode list page.
4. Join + progress toggles + progress bar UI.
5. Episode detail page + comment thread + votes.
6. Profile page + settings.

## Testing + Acceptance (MVP)
- Backend:
  - unit tests for services (auth already exists; add posts/progress/comments)
  - integration tests for key flows (create post -> add episodes -> join -> mark done -> comment)
- Frontend:
  - smoke test routes and auth guard
  - manual acceptance checklist:
    - create post, add 100+ episodes, join from another account, progress updates live on refresh
    - comment + reply + upvote works and persists

## “Later” Enhancements (After MVP)
- Auto-import episodes from YouTube playlist (if/when desired) + fallback to manual edits.
- Notifications (replies, mentions, race milestones).
- Moderation tools (report, delete, ban).
- Real-time updates (WebSocket/SSE) for progress and comments.

