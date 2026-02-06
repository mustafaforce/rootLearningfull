package posts

import (
	"context"
	"database/sql"
	"root-learning-backend/internal/database"
	"strings"
	"unicode"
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

func (r *Repository) ListSaved(ctx context.Context, userID, limit, offset int, query, category, sort string) ([]Post, error) {
	scoreExpr, scoreArgs, searchCondition, searchArgs, relevanceOrder := buildPostSearch(query)

	baseQuery := `SELECT lp.id, lp.owner_user_id, u.name, u.avatar_url, lp.title, lp.description, lp.source_type, lp.source_url, lp.cover_url,
	                 lp.episode_count,
	                 COALESCE(lp.category, '') AS category,
	                 (SELECT COUNT(*) FROM post_stars ps WHERE ps.post_id = lp.id) AS star_count,
	                 EXISTS(SELECT 1 FROM post_stars ps WHERE ps.post_id = lp.id AND ps.user_id = ?) AS starred,
	                 TRUE AS saved,
	                 lp.created_at, lp.updated_at,
	                 ` + scoreExpr + ` AS score
			  FROM post_saves psave
			  JOIN learning_posts lp ON lp.id = psave.post_id
			  JOIN users u ON u.id = lp.owner_user_id`

	var conditions []string
	conditionArgs := []interface{}{}
	conditions = append(conditions, "psave.user_id = ?")
	conditionArgs = append(conditionArgs, userID)

	if strings.TrimSpace(category) != "" && !strings.EqualFold(category, "all") {
		conditions = append(conditions, "lp.category = ?")
		conditionArgs = append(conditionArgs, strings.TrimSpace(category))
	}
	if searchCondition != "" {
		conditions = append(conditions, searchCondition)
		conditionArgs = append(conditionArgs, searchArgs...)
	}

	if len(conditions) > 0 {
		baseQuery += " WHERE " + strings.Join(conditions, " AND ")
	}

	orderBy := "psave.created_at DESC"
	sortValue := strings.ToLower(strings.TrimSpace(sort))
	switch sortValue {
	case "saved_oldest":
		orderBy = "psave.created_at ASC"
	case "stars":
		orderBy = "star_count DESC, psave.created_at DESC"
	case "title":
		orderBy = "lp.title ASC"
	case "recent":
		orderBy = "lp.created_at DESC"
	case "oldest":
		orderBy = "lp.created_at ASC"
	case "relevance":
		if searchCondition != "" {
			orderBy = relevanceOrder
		}
	}
	if searchCondition != "" && (sortValue == "" || sortValue == "relevance") {
		orderBy = relevanceOrder
	}

	baseQuery += " ORDER BY " + orderBy + " LIMIT ? OFFSET ?"

	args := []interface{}{userID}
	args = append(args, scoreArgs...)
	args = append(args, conditionArgs...)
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
		var score float64
		err := rows.Scan(&p.ID, &p.OwnerUserID, &p.OwnerName, &p.OwnerAvatar, &p.Title, &description, &p.SourceType, &sourceURL, &coverURL, &p.EpisodeCount, &p.Category, &p.StarCount, &p.Starred, &p.Saved, &p.CreatedAt, &p.UpdatedAt, &score)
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
	scoreExpr, scoreArgs, searchCondition, searchArgs, relevanceOrder := buildPostSearch(query)

	baseQuery := `SELECT lp.id, lp.owner_user_id, u.name, u.avatar_url, lp.title, lp.description, lp.source_type, lp.source_url, lp.cover_url,
	                 lp.episode_count,
	                 COALESCE(lp.category, '') AS category,
	                 (SELECT COUNT(*) FROM post_stars ps WHERE ps.post_id = lp.id) AS star_count,
	                 EXISTS(SELECT 1 FROM post_stars ps WHERE ps.post_id = lp.id AND ps.user_id = ?) AS starred,
	                 EXISTS(SELECT 1 FROM post_saves psave WHERE psave.post_id = lp.id AND psave.user_id = ?) AS saved,
	                 lp.created_at, lp.updated_at,
	                 ` + scoreExpr + ` AS score
			  FROM learning_posts lp
			  JOIN users u ON u.id = lp.owner_user_id`

	var conditions []string
	conditionArgs := []interface{}{}

	if ownerID > 0 {
		conditions = append(conditions, "lp.owner_user_id = ?")
		conditionArgs = append(conditionArgs, ownerID)
	}
	if strings.TrimSpace(category) != "" {
		conditions = append(conditions, "lp.category = ?")
		conditionArgs = append(conditionArgs, category)
	}
	if searchCondition != "" {
		conditions = append(conditions, searchCondition)
		conditionArgs = append(conditionArgs, searchArgs...)
	}

	if len(conditions) > 0 {
		baseQuery += " WHERE " + strings.Join(conditions, " AND ")
	}

	orderBy := "lp.created_at DESC"
	if searchCondition != "" {
		orderBy = relevanceOrder
	}

	baseQuery += " ORDER BY " + orderBy + " LIMIT ? OFFSET ?"

	args := []interface{}{userID, userID}
	args = append(args, scoreArgs...)
	args = append(args, conditionArgs...)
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
		var score float64
		err := rows.Scan(&p.ID, &p.OwnerUserID, &p.OwnerName, &p.OwnerAvatar, &p.Title, &description, &p.SourceType, &sourceURL, &coverURL, &p.EpisodeCount, &p.Category, &p.StarCount, &p.Starred, &p.Saved, &p.CreatedAt, &p.UpdatedAt, &score)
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

func (r *Repository) ListFollowing(ctx context.Context, userID, limit, offset int, category string) ([]Post, error) {
	baseQuery := `SELECT lp.id, lp.owner_user_id, u.name, u.avatar_url, lp.title, lp.description, lp.source_type, lp.source_url, lp.cover_url,
	                 lp.episode_count,
	                 COALESCE(lp.category, '') AS category,
	                 (SELECT COUNT(*) FROM post_stars ps WHERE ps.post_id = lp.id) AS star_count,
	                 EXISTS(SELECT 1 FROM post_stars ps WHERE ps.post_id = lp.id AND ps.user_id = ?) AS starred,
	                 EXISTS(SELECT 1 FROM post_saves psave WHERE psave.post_id = lp.id AND psave.user_id = ?) AS saved,
	                 lp.created_at, lp.updated_at
			  FROM user_follows uf
			  JOIN learning_posts lp ON lp.owner_user_id = uf.following_id
			  JOIN users u ON u.id = lp.owner_user_id`

	var conditions []string
	var conditionArgs []interface{}
	conditions = append(conditions, "uf.follower_id = ?")
	conditionArgs = append(conditionArgs, userID)

	if strings.TrimSpace(category) != "" && !strings.EqualFold(category, "all") {
		conditions = append(conditions, "lp.category = ?")
		conditionArgs = append(conditionArgs, strings.TrimSpace(category))
	}

	if len(conditions) > 0 {
		baseQuery += " WHERE " + strings.Join(conditions, " AND ")
	}

	baseQuery += " ORDER BY lp.created_at DESC LIMIT ? OFFSET ?"

	args := []interface{}{userID, userID}
	args = append(args, conditionArgs...)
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

func buildPostSearch(raw string) (string, []interface{}, string, []interface{}, string) {
	normalized := strings.TrimSpace(raw)
	if normalized == "" {
		return "0", nil, "", nil, "lp.created_at DESC"
	}

	lower := strings.ToLower(normalized)
	likeValue := "%" + lower + "%"
	prefixValue := lower + "%"
	booleanQuery, useFulltext := buildPostBooleanQuery(normalized, 3)

	if useFulltext {
		scoreExpr := `(MATCH(lp.title, lp.category, lp.description) AGAINST (? IN BOOLEAN MODE)) * 3 +
			(MATCH(lp.title) AGAINST (? IN BOOLEAN MODE)) * 2 +
			(CASE WHEN LOWER(lp.title) LIKE ? THEN 1 ELSE 0 END) +
			(CASE WHEN LOWER(lp.title) LIKE ? THEN 0.6 ELSE 0 END) +
			(CASE WHEN LOWER(lp.category) LIKE ? THEN 0.5 ELSE 0 END) +
			(CASE WHEN LOWER(lp.description) LIKE ? THEN 0.25 ELSE 0 END) +
			(CASE WHEN LOWER(u.name) LIKE ? THEN 0.35 ELSE 0 END) +
			(CASE WHEN SOUNDEX(lp.title) = SOUNDEX(?) THEN 0.45 ELSE 0 END) +
			(CASE WHEN SOUNDEX(u.name) = SOUNDEX(?) THEN 0.25 ELSE 0 END)`
		scoreArgs := []interface{}{
			booleanQuery,
			booleanQuery,
			prefixValue,
			likeValue,
			likeValue,
			likeValue,
			likeValue,
			normalized,
			normalized,
		}
		searchCondition := `(MATCH(lp.title, lp.category, lp.description) AGAINST (? IN BOOLEAN MODE)
			OR LOWER(lp.title) LIKE ?
			OR LOWER(lp.category) LIKE ?
			OR LOWER(lp.description) LIKE ?
			OR LOWER(u.name) LIKE ?
			OR SOUNDEX(lp.title) = SOUNDEX(?)
			OR SOUNDEX(u.name) = SOUNDEX(?))`
		searchArgs := []interface{}{
			booleanQuery,
			likeValue,
			likeValue,
			likeValue,
			likeValue,
			normalized,
			normalized,
		}
		return scoreExpr, scoreArgs, searchCondition, searchArgs, "score DESC, star_count DESC, lp.created_at DESC"
	}

	scoreExpr := `(CASE WHEN LOWER(lp.title) LIKE ? THEN 1 ELSE 0 END) +
		(CASE WHEN LOWER(lp.title) LIKE ? THEN 0.6 ELSE 0 END) +
		(CASE WHEN LOWER(lp.category) LIKE ? THEN 0.5 ELSE 0 END) +
		(CASE WHEN LOWER(lp.description) LIKE ? THEN 0.25 ELSE 0 END) +
		(CASE WHEN LOWER(u.name) LIKE ? THEN 0.35 ELSE 0 END) +
		(CASE WHEN SOUNDEX(lp.title) = SOUNDEX(?) THEN 0.45 ELSE 0 END) +
		(CASE WHEN SOUNDEX(u.name) = SOUNDEX(?) THEN 0.25 ELSE 0 END)`
	scoreArgs := []interface{}{
		prefixValue,
		likeValue,
		likeValue,
		likeValue,
		likeValue,
		normalized,
		normalized,
	}
	searchCondition := `(LOWER(lp.title) LIKE ?
		OR LOWER(lp.category) LIKE ?
		OR LOWER(lp.description) LIKE ?
		OR LOWER(u.name) LIKE ?
		OR SOUNDEX(lp.title) = SOUNDEX(?)
		OR SOUNDEX(u.name) = SOUNDEX(?))`
	searchArgs := []interface{}{
		likeValue,
		likeValue,
		likeValue,
		likeValue,
		normalized,
		normalized,
	}
	return scoreExpr, scoreArgs, searchCondition, searchArgs, "score DESC, star_count DESC, lp.created_at DESC"
}

func buildPostBooleanQuery(raw string, minLen int) (string, bool) {
	terms := strings.Fields(strings.ToLower(raw))
	var tokens []string
	useFulltext := false

	for _, term := range terms {
		var b strings.Builder
		for _, r := range term {
			if unicode.IsLetter(r) || unicode.IsDigit(r) {
				b.WriteRune(r)
			}
		}
		clean := b.String()
		if clean == "" {
			continue
		}
		if len([]rune(clean)) >= minLen {
			useFulltext = true
		}
		tokens = append(tokens, clean+"*")
	}

	if len(tokens) == 0 || !useFulltext {
		return "", false
	}
	return strings.Join(tokens, " "), true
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

func (r *Repository) DeleteAsset(ctx context.Context, postID, ownerID, assetID int) (bool, error) {
	result, err := r.db.ExecContext(ctx, `DELETE FROM post_assets WHERE id = ? AND post_id = ? AND owner_user_id = ?`, assetID, postID, ownerID)
	if err != nil {
		return false, err
	}
	affected, err := result.RowsAffected()
	if err != nil {
		return false, err
	}
	return affected > 0, nil
}
