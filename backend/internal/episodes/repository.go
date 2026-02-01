package episodes

import (
	"context"
	"database/sql"
	"root-learning-backend/internal/database"
)

type Repository struct {
	db *sql.DB
}

func NewRepository() *Repository {
	return &Repository{db: database.DB}
}

func (r *Repository) BulkInsert(ctx context.Context, postID int, episodes []Episode) error {
	tx, err := r.db.BeginTx(ctx, nil)
	if err != nil {
		return err
	}
	defer tx.Rollback()

	// Delete existing episodes for this post if we want to overwrite
	// or we can just ignore and let UNIQUE constraint handle it.
	// For simplicity, let's delete and re-insert for bulk update.
	_, err = tx.ExecContext(ctx, "DELETE FROM episodes WHERE post_id = ?", postID)
	if err != nil {
		return err
	}

	query := `INSERT INTO episodes (post_id, idx, title, episode_url, duration_seconds) VALUES (?, ?, ?, ?, ?)`
	stmt, err := tx.PrepareContext(ctx, query)
	if err != nil {
		return err
	}
	defer stmt.Close()

	for _, e := range episodes {
		_, err = stmt.ExecContext(ctx, postID, e.Idx, e.Title, e.EpisodeURL, e.DurationSeconds)
		if err != nil {
			return err
		}
	}

	return tx.Commit()
}

func (r *Repository) ListByPostID(ctx context.Context, postID int) ([]Episode, error) {
	query := `SELECT id, post_id, idx, title, episode_url, duration_seconds, created_at FROM episodes WHERE post_id = ? ORDER BY idx ASC`
	rows, err := r.db.QueryContext(ctx, query, postID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var episodes []Episode
	for rows.Next() {
		var e Episode
		err := rows.Scan(&e.ID, &e.PostID, &e.Idx, &e.Title, &e.EpisodeURL, &e.DurationSeconds, &e.CreatedAt)
		if err != nil {
			return nil, err
		}
		episodes = append(episodes, e)
	}
	return episodes, nil
}

func (r *Repository) IsOwner(ctx context.Context, postID, userID int) (bool, error) {
	var count int
	query := "SELECT COUNT(*) FROM learning_posts WHERE id = ? AND owner_user_id = ?"
	err := r.db.QueryRowContext(ctx, query, postID, userID).Scan(&count)
	return count > 0, err
}
