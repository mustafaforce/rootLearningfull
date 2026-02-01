# Repository Guidelines

## Project Structure & Module Organization
- `backend/` is the Go API (Gin). Entry point: `backend/cmd/api/main.go`.
- Backend feature modules live in `backend/internal/<feature>/` with `handler.go`, `service.go`, `repository.go`, `model.go`.
- Shared DB setup is in `backend/internal/database/db.go`.
- `frontend/` is a Vite + React app. UI code lives in `frontend/src/` with `components/`, `features/`, `lib/`, and `styles/`.
- SQL schema files live at repo root (e.g., `comments_votes_schema.sql`, `episodes_schema.sql`).

## Architecture Overview
- The React frontend talks to the Go REST API via `frontend/src/lib/api.js` using `VITE_API_URL`.
- The API exposes `/api/*` routes in `backend/cmd/api/main.go`, with auth-protected routes guarded by JWT middleware.
- Data is persisted in MySQL; schemas are the root `*_schema.sql` files and DB connection is initialized in `backend/internal/database/db.go`.

## Build, Test, and Development Commands
Frontend (from `frontend/`):
- `npm run dev` — start the Vite dev server.
- `npm run build` — production build to `frontend/dist`.
- `npm run preview` — preview the production build.
- `npm run lint` — ESLint checks.

Backend (from `backend/`):
- `go run ./cmd/api` — run the API server.
- `go test ./...` — run backend tests (none are present yet).
- `go fmt ./...` — format Go code.

## Coding Style & Naming Conventions
- Go: rely on `gofmt`, keep packages feature-scoped in `internal/<feature>`.
- Frontend: follow ESLint rules (`frontend/eslint.config.js`).
- Component and page files are PascalCase (e.g., `PostDetailPage.jsx`).
- Feature structure: `frontend/src/features/<domain>/{pages,components,api}`.

## Testing Guidelines
- No test framework is currently configured for the frontend.
- For backend, add `_test.go` files and run `go test ./...`.
- Prefer colocated tests near their feature module.

## Commit & Pull Request Guidelines
- Commit messages follow Conventional Commits (e.g., `feat: add post editing flow`).
- Keep subjects short, imperative, and scoped to a single change.
- PRs should include: summary, testing notes, and screenshots for UI changes.

## Configuration & Data
- The API expects DB env vars: `DB_USER`, `DB_PASSWORD`, `DB_HOST`, `DB_PORT`, `DB_NAME`, optional `DB_SOCKET`.
- Keep secrets in a local `.env` file; do not commit it.
- Apply the root SQL schemas when provisioning the database.
