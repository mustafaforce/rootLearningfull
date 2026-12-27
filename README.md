# Root Learning

A social learning platform that helps people finish the courses they start. Share a playlist or course, let others join, and track progress together episode by episode.

## Features

- Learning posts with ordered episodes from YouTube, Udemy or any other link
- Join a post, mark episodes as done, see everyone's progress and resume where you stopped
- Threaded comments with votes on each episode
- Stars, saved posts, followers and notifications
- Full-text search for posts, plus search for people
- File uploads with type and size checks
- Light and dark theme

## Tech

| Part | Built with |
|---|---|
| Backend | Go, Gin, MySQL, JWT |
| Frontend | React 19, React Router, Vite |

The backend is split by feature. Each folder in `backend/internal/` has a handler, a service and a repository, connected in `backend/cmd/api/main.go`.

## Run it

You need Go 1.25+, Node.js 20.19+ or 22.12+, and MySQL 8+.

1. Create the database and tables:

   ```bash
   cd backend
   cat database/*.sql | mysql -u root -p
   ```

2. Create your settings file, then set `JWT_SECRET` and your database login in it:

   ```bash
   cp .env.example .env
   ```

3. Start the API on port 8080:

   ```bash
   go run ./cmd/api
   ```

4. In another terminal, start the frontend:

   ```bash
   cd frontend
   npm install
   npm run dev
   ```

5. Open http://localhost:5173.

### Sample data

This adds users, posts, episodes and comments. Use it on a development database only: every sample user has the password `password123`.

```bash
cd backend
go run ./cmd/seed
```

If the API runs elsewhere, set `VITE_API_URL` in `frontend/.env.local`, for example `VITE_API_URL=https://api.example.com/api`.

## Checks

```bash
cd backend && go vet ./... && go test ./...
```

```bash
cd frontend && npm run lint && npm run build
```

Tests cover token checks. Other features do not have automated tests yet.

## License

[MIT](LICENSE)
