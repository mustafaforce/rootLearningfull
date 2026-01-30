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
	query := `INSERT INTO learning_posts (owner_user_id, title, description, source_type, source_url, cover_url, episode_count, category) 
			  VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
	result, err := r.db.ExecContext(ctx, query, post.OwnerUserID, post.Title, post.Description, post.SourceType, post.SourceURL, post.CoverURL, post.EpisodeCount, post.Category)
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

func (r *Repository) PostExists(ctx context.Context, postID int) (bool, error) {
	var id int
	err := r.db.QueryRowContext(ctx, "SELECT id FROM learning_posts WHERE id = ?", postID).Scan(&id)
	if err == sql.ErrNoRows {
		return false, nil
	}
	return err == nil, err
}

func (r *Repository) HasStar(ctx context.Context, postID, userID int) (bool, error) {
	var count int
	err := r.db.QueryRowContext(ctx, "SELECT COUNT(*) FROM post_stars WHERE post_id = ? AND user_id = ?", postID, userID).Scan(&count)
	return count > 0, err
}

func (r *Repository) AddStar(ctx context.Context, postID, userID int) error {
	query := `INSERT INTO post_stars (post_id, user_id) VALUES (?, ?)
			  ON DUPLICATE KEY UPDATE created_at = created_at`
	_, err := r.db.ExecContext(ctx, query, postID, userID)
	return err
}

func (r *Repository) RemoveStar(ctx context.Context, postID, userID int) error {
	_, err := r.db.ExecContext(ctx, "DELETE FROM post_stars WHERE post_id = ? AND user_id = ?", postID, userID)
	return err
}

func (r *Repository) CountStars(ctx context.Context, postID int) (int, error) {
	var count int
	err := r.db.QueryRowContext(ctx, "SELECT COUNT(*) FROM post_stars WHERE post_id = ?", postID).Scan(&count)
	return count, err
}

func (r *Repository) IsOwner(ctx context.Context, postID, userID int) (bool, error) {
	var count int
	err := r.db.QueryRowContext(ctx, "SELECT COUNT(*) FROM learning_posts WHERE id = ? AND owner_user_id = ?", postID, userID).Scan(&count)
	return count > 0, err
}

func (r *Repository) Update(ctx context.Context, postID int, req *UpdatePostRequest) error {
	query := `UPDATE learning_posts
			  SET title = ?, description = ?, source_url = ?, cover_url = ?, episode_count = ?, category = ?
			  WHERE id = ?`
	_, err := r.db.ExecContext(ctx, query, req.Title, req.Description, req.SourceURL, req.CoverURL, req.EpisodeCount, req.Category, postID)
	return err
}

func (r *Repository) List(ctx context.Context, limit, offset int) ([]Post, error) {
	query := `SELECT lp.id, lp.owner_user_id, u.name, u.avatar_url, lp.title, lp.description, lp.source_type, lp.source_url, lp.cover_url,
	                 lp.episode_count,
	                 COALESCE(lp.category, '') AS category,
	                 (SELECT COUNT(*) FROM post_stars ps WHERE ps.post_id = lp.id) AS star_count,
	                 lp.created_at, lp.updated_at
			  FROM learning_posts lp
			  JOIN users u ON u.id = lp.owner_user_id
			  ORDER BY lp.created_at DESC LIMIT ? OFFSET ?`
	rows, err := r.db.QueryContext(ctx, query, limit, offset)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var posts []Post
	for rows.Next() {
		var p Post
		err := rows.Scan(&p.ID, &p.OwnerUserID, &p.OwnerName, &p.OwnerAvatar, &p.Title, &p.Description, &p.SourceType, &p.SourceURL, &p.CoverURL, &p.EpisodeCount, &p.Category, &p.StarCount, &p.CreatedAt, &p.UpdatedAt)
		if err != nil {
			return nil, err
		}
		posts = append(posts, p)
	}
	return posts, nil
}

func (r *Repository) GetByID(ctx context.Context, id int) (*Post, error) {
	query := `SELECT lp.id, lp.owner_user_id, u.name, u.avatar_url, lp.title, lp.description, lp.source_type, lp.source_url, lp.cover_url,
	                 lp.episode_count,
	                 COALESCE(lp.category, '') AS category,
	                 (SELECT COUNT(*) FROM post_stars ps WHERE ps.post_id = lp.id) AS star_count,
	                 lp.created_at, lp.updated_at
			  FROM learning_posts lp
			  JOIN users u ON u.id = lp.owner_user_id
			  WHERE lp.id = ?`
	row := r.db.QueryRowContext(ctx, query, id)

	var p Post
	err := row.Scan(&p.ID, &p.OwnerUserID, &p.OwnerName, &p.OwnerAvatar, &p.Title, &p.Description, &p.SourceType, &p.SourceURL, &p.CoverURL, &p.EpisodeCount, &p.Category, &p.StarCount, &p.CreatedAt, &p.UpdatedAt)
	if err != nil {
		return nil, err
	}
	return &p, nil
}
