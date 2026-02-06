package highlights

import (
	"context"
	"database/sql"
	"root-learning-backend/internal/database"
	"time"
)

type Repository struct {
	db *sql.DB
}

func NewRepository() *Repository {
	return &Repository{db: database.DB}
}

func (r *Repository) ListCodeHighlights(ctx context.Context, since time.Time, limit int) ([]CodeHighlight, error) {
	query := `SELECT e.id, e.type, e.title, u.name, u.avatar_url, e.created_at
			  FROM code_entries e
			  JOIN users u ON u.id = e.owner_user_id
			  WHERE e.created_at >= ?
			  ORDER BY e.created_at DESC
			  LIMIT ?`
	rows, err := r.db.QueryContext(ctx, query, since, limit)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var entries []CodeHighlight
	for rows.Next() {
		var entry CodeHighlight
		if err := rows.Scan(&entry.ID, &entry.Type, &entry.Title, &entry.OwnerName, &entry.OwnerAvatarURL, &entry.CreatedAt); err != nil {
			return nil, err
		}
		entries = append(entries, entry)
	}
	return entries, nil
}

func (r *Repository) ListRaceHighlights(ctx context.Context, since time.Time, limit int) ([]RaceHighlight, error) {
	query := `SELECT lp.id, lp.title, COALESCE(lp.category, '') AS category, u.name, u.avatar_url,
			  (SELECT COUNT(*) FROM post_stars ps WHERE ps.post_id = lp.id) AS star_count,
			  lp.created_at
			  FROM learning_posts lp
			  JOIN users u ON u.id = lp.owner_user_id
			  WHERE lp.created_at >= ?
			  ORDER BY star_count DESC, lp.created_at DESC
			  LIMIT ?`
	rows, err := r.db.QueryContext(ctx, query, since, limit)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var races []RaceHighlight
	for rows.Next() {
		var race RaceHighlight
		if err := rows.Scan(&race.ID, &race.Title, &race.Category, &race.OwnerName, &race.OwnerAvatarURL, &race.StarCount, &race.CreatedAt); err != nil {
			return nil, err
		}
		races = append(races, race)
	}
	return races, nil
}

func (r *Repository) ListQuestionHighlights(ctx context.Context, since time.Time, limit int) ([]QuestionHighlight, error) {
	query := `SELECT q.id, q.title, u.name, u.avatar_url,
			  (SELECT COUNT(*) FROM code_answers a WHERE a.question_id = q.id) AS answer_count,
			  q.created_at
			  FROM code_questions q
			  JOIN users u ON u.id = q.owner_user_id
			  WHERE q.created_at >= ?
			  ORDER BY answer_count DESC, q.created_at DESC
			  LIMIT ?`
	rows, err := r.db.QueryContext(ctx, query, since, limit)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var questions []QuestionHighlight
	for rows.Next() {
		var question QuestionHighlight
		if err := rows.Scan(&question.ID, &question.Title, &question.OwnerName, &question.OwnerAvatarURL, &question.AnswerCount, &question.CreatedAt); err != nil {
			return nil, err
		}
		questions = append(questions, question)
	}
	return questions, nil
}
