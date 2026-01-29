package posts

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

func (r *Repository) Create(ctx context.Context, post *Post) error {
	query := `INSERT INTO learning_posts (owner_user_id, title, description, source_type, source_url, cover_url, visibility) 
			  VALUES (?, ?, ?, ?, ?, ?, ?)`
	result, err := r.db.ExecContext(ctx, query, post.OwnerUserID, post.Title, post.Description, post.SourceType, post.SourceURL, post.CoverURL, post.Visibility)
	if err != nil {
		return err
	}
	id, err := result.LastInsertId()
	if err != nil {
		return err
	}
	post.ID = int(id)
	return nil
}

func (r *Repository) List(ctx context.Context, limit, offset int) ([]Post, error) {
	query := `SELECT id, owner_user_id, title, description, source_type, source_url, cover_url, visibility, created_at, updated_at 
			  FROM learning_posts WHERE visibility = 'public' ORDER BY created_at DESC LIMIT ? OFFSET ?`
	rows, err := r.db.QueryContext(ctx, query, limit, offset)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var posts []Post
	for rows.Next() {
		var p Post
		err := rows.Scan(&p.ID, &p.OwnerUserID, &p.Title, &p.Description, &p.SourceType, &p.SourceURL, &p.CoverURL, &p.Visibility, &p.CreatedAt, &p.UpdatedAt)
		if err != nil {
			return nil, err
		}
		posts = append(posts, p)
	}
	return posts, nil
}

func (r *Repository) GetByID(ctx context.Context, id int) (*Post, error) {
	query := `SELECT id, owner_user_id, title, description, source_type, source_url, cover_url, visibility, created_at, updated_at 
			  FROM learning_posts WHERE id = ?`
	row := r.db.QueryRowContext(ctx, query, id)

	var p Post
	err := row.Scan(&p.ID, &p.OwnerUserID, &p.Title, &p.Description, &p.SourceType, &p.SourceURL, &p.CoverURL, &p.Visibility, &p.CreatedAt, &p.UpdatedAt)
	if err != nil {
		return nil, err
	}
	return &p, nil
}
