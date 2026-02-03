package posts

import (
	"context"
	"database/sql"
	"root-learning-backend/internal/database"
	"strings"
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

func (r *Repository) HasSave(ctx context.Context, postID, userID int) (bool, error) {
	var count int
	err := r.db.QueryRowContext(ctx, "SELECT COUNT(*) FROM post_saves WHERE post_id = ? AND user_id = ?", postID, userID).Scan(&count)
	return count > 0, err
}

func (r *Repository) AddSave(ctx context.Context, postID, userID int) error {
	query := `INSERT INTO post_saves (post_id, user_id) VALUES (?, ?)
			  ON DUPLICATE KEY UPDATE created_at = created_at`
	_, err := r.db.ExecContext(ctx, query, postID, userID)
	return err
}

func (r *Repository) RemoveSave(ctx context.Context, postID, userID int) error {
	_, err := r.db.ExecContext(ctx, "DELETE FROM post_saves WHERE post_id = ? AND user_id = ?", postID, userID)
	return err
}

func (r *Repository) CountStars(ctx context.Context, postID int) (int, error) {
	var count int
	err := r.db.QueryRowContext(ctx, "SELECT COUNT(*) FROM post_stars WHERE post_id = ?", postID).Scan(&count)
	return count, err
}

func (r *Repository) ListSaved(ctx context.Context, userID, limit, offset int) ([]Post, error) {
	query := `SELECT lp.id, lp.owner_user_id, u.name, u.avatar_url, lp.title, lp.description, lp.source_type, lp.source_url, lp.cover_url,
	                 lp.episode_count,
	                 COALESCE(lp.category, '') AS category,
	                 (SELECT COUNT(*) FROM post_stars ps WHERE ps.post_id = lp.id) AS star_count,
	                 EXISTS(SELECT 1 FROM post_stars ps WHERE ps.post_id = lp.id AND ps.user_id = ?) AS starred,
	                 TRUE AS saved,
	                 lp.created_at, lp.updated_at
			  FROM post_saves psave
			  JOIN learning_posts lp ON lp.id = psave.post_id
			  JOIN users u ON u.id = lp.owner_user_id
			  WHERE psave.user_id = ?
			  ORDER BY psave.created_at DESC
			  LIMIT ? OFFSET ?`

	rows, err := r.db.QueryContext(ctx, query, userID, userID, limit, offset)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var posts []Post
	for rows.Next() {
		var p Post
		var description, sourceURL, coverURL sql.NullString
		err := rows.Scan(&p.ID, &p.OwnerUserID, &p.OwnerName, &p.OwnerAvatar, &p.Title, &description, &p.SourceType, &sourceURL, &coverURL, &p.EpisodeCount, &p.Category, &p.StarCount, &p.Starred, &p.Saved, &p.CreatedAt, &p.UpdatedAt)
		if err != nil {
			return nil, err
		}
		p.Description = description.String
		p.SourceURL = sourceURL.String
		p.CoverURL = coverURL.String
		posts = append(posts, p)
	}
	return posts, nil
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

func (r *Repository) List(ctx context.Context, limit, offset int, query, category string, ownerID, userID int) ([]Post, error) {
	baseQuery := `SELECT lp.id, lp.owner_user_id, u.name, u.avatar_url, lp.title, lp.description, lp.source_type, lp.source_url, lp.cover_url,
	                 lp.episode_count,
	                 COALESCE(lp.category, '') AS category,
	                 (SELECT COUNT(*) FROM post_stars ps WHERE ps.post_id = lp.id) AS star_count,
	                 EXISTS(SELECT 1 FROM post_stars ps WHERE ps.post_id = lp.id AND ps.user_id = ?) AS starred,
	                 EXISTS(SELECT 1 FROM post_saves psave WHERE psave.post_id = lp.id AND psave.user_id = ?) AS saved,
	                 lp.created_at, lp.updated_at
			  FROM learning_posts lp
			  JOIN users u ON u.id = lp.owner_user_id`

	var conditions []string
	args := []interface{}{userID, userID}
	if ownerID > 0 {
		conditions = append(conditions, "lp.owner_user_id = ?")
		args = append(args, ownerID)
	}
	if strings.TrimSpace(category) != "" {
		conditions = append(conditions, "lp.category = ?")
		args = append(args, category)
	}

	normalizedQuery := strings.TrimSpace(query)
	if normalizedQuery != "" {
		if len([]rune(normalizedQuery)) < 3 {
			searchValue := "%" + strings.ToLower(normalizedQuery) + "%"
			conditions = append(conditions, "(LOWER(lp.title) LIKE ? OR LOWER(lp.category) LIKE ? OR LOWER(lp.description) LIKE ? OR LOWER(u.name) LIKE ?)")
			args = append(args, searchValue, searchValue, searchValue, searchValue)
		} else {
			conditions = append(conditions, "(MATCH(lp.title, lp.category, lp.description) AGAINST (? IN NATURAL LANGUAGE MODE) OR MATCH(u.name) AGAINST (? IN NATURAL LANGUAGE MODE))")
			args = append(args, normalizedQuery, normalizedQuery)
		}
	}

	if len(conditions) > 0 {
		baseQuery += " WHERE " + strings.Join(conditions, " AND ")
	}

	baseQuery += " ORDER BY lp.created_at DESC LIMIT ? OFFSET ?"
	args = append(args, limit, offset)

	rows, err := r.db.QueryContext(ctx, baseQuery, args...)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var posts []Post
	for rows.Next() {
		var p Post
		var description, sourceURL, coverURL sql.NullString
		err := rows.Scan(&p.ID, &p.OwnerUserID, &p.OwnerName, &p.OwnerAvatar, &p.Title, &description, &p.SourceType, &sourceURL, &coverURL, &p.EpisodeCount, &p.Category, &p.StarCount, &p.Starred, &p.Saved, &p.CreatedAt, &p.UpdatedAt)
		if err != nil {
			return nil, err
		}
		p.Description = description.String
		p.SourceURL = sourceURL.String
		p.CoverURL = coverURL.String
		posts = append(posts, p)
	}
	return posts, nil
}

func (r *Repository) GetByID(ctx context.Context, id int, userID int) (*Post, error) {
	query := `SELECT lp.id, lp.owner_user_id, u.name, u.avatar_url, lp.title, lp.description, lp.source_type, lp.source_url, lp.cover_url,
	                 lp.episode_count,
	                 COALESCE(lp.category, '') AS category,
	                 (SELECT COUNT(*) FROM post_stars ps WHERE ps.post_id = lp.id) AS star_count,
	                 EXISTS(SELECT 1 FROM post_stars ps WHERE ps.post_id = lp.id AND ps.user_id = ?) AS starred,
	                 EXISTS(SELECT 1 FROM post_saves psave WHERE psave.post_id = lp.id AND psave.user_id = ?) AS saved,
	                 lp.created_at, lp.updated_at
			  FROM learning_posts lp
			  JOIN users u ON u.id = lp.owner_user_id
			  WHERE lp.id = ?`
	row := r.db.QueryRowContext(ctx, query, userID, userID, id)

	var p Post
	var description, sourceURL, coverURL sql.NullString
	err := row.Scan(&p.ID, &p.OwnerUserID, &p.OwnerName, &p.OwnerAvatar, &p.Title, &description, &p.SourceType, &sourceURL, &coverURL, &p.EpisodeCount, &p.Category, &p.StarCount, &p.Starred, &p.Saved, &p.CreatedAt, &p.UpdatedAt)
	if err != nil {
		return nil, err
	}
	p.Description = description.String
	p.SourceURL = sourceURL.String
	p.CoverURL = coverURL.String
	return &p, nil
}

func (r *Repository) CreateAsset(ctx context.Context, asset *PostAsset) error {
	query := `INSERT INTO post_assets (post_id, owner_user_id, file_url, file_name, mime_type, size_bytes)
			  VALUES (?, ?, ?, ?, ?, ?)`
	result, err := r.db.ExecContext(ctx, query, asset.PostID, asset.OwnerUserID, asset.FileURL, asset.FileName, asset.MimeType, asset.SizeBytes)
	if err != nil {
		return err
	}
	id, err := result.LastInsertId()
	if err != nil {
		return err
	}
	asset.ID = int(id)
	return nil
}

func (r *Repository) ListAssets(ctx context.Context, postID int) ([]PostAsset, error) {
	query := `SELECT id, post_id, owner_user_id, file_url, file_name, mime_type, size_bytes, created_at
			  FROM post_assets
			  WHERE post_id = ?
			  ORDER BY created_at DESC`
	rows, err := r.db.QueryContext(ctx, query, postID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var assets []PostAsset
	for rows.Next() {
		var asset PostAsset
		if err := rows.Scan(&asset.ID, &asset.PostID, &asset.OwnerUserID, &asset.FileURL, &asset.FileName, &asset.MimeType, &asset.SizeBytes, &asset.CreatedAt); err != nil {
			return nil, err
		}
		assets = append(assets, asset)
	}
	return assets, nil
}
