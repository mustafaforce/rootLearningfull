package blogs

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

func (r *Repository) Create(ctx context.Context, blog *Blog) error {
	query := `INSERT INTO blogs (owner_user_id, title, slug, content, cover_url, status)
			  VALUES (?, ?, ?, ?, ?, ?)`
	result, err := r.db.ExecContext(ctx, query, blog.OwnerUserID, blog.Title, blog.Slug, blog.Content, blog.CoverURL, blog.Status)
	if err != nil {
		return err
	}
	id, err := result.LastInsertId()
	if err != nil {
		return err
	}
	blog.ID = int(id)
	return nil
}

func (r *Repository) Update(ctx context.Context, blogID int, blog *Blog) error {
	query := `UPDATE blogs
			  SET title = ?, slug = ?, content = ?, cover_url = ?, status = ?
			  WHERE id = ?`
	_, err := r.db.ExecContext(ctx, query, blog.Title, blog.Slug, blog.Content, blog.CoverURL, blog.Status, blogID)
	return err
}

func (r *Repository) Delete(ctx context.Context, blogID int) error {
	_, err := r.db.ExecContext(ctx, "DELETE FROM blogs WHERE id = ?", blogID)
	return err
}

func (r *Repository) BlogExists(ctx context.Context, blogID int) (bool, error) {
	var id int
	err := r.db.QueryRowContext(ctx, "SELECT id FROM blogs WHERE id = ?", blogID).Scan(&id)
	if err == sql.ErrNoRows {
		return false, nil
	}
	return err == nil, err
}

func (r *Repository) IsOwner(ctx context.Context, blogID, userID int) (bool, error) {
	var count int
	err := r.db.QueryRowContext(ctx, "SELECT COUNT(*) FROM blogs WHERE id = ? AND owner_user_id = ?", blogID, userID).Scan(&count)
	return count > 0, err
}

func (r *Repository) SlugExists(ctx context.Context, slug string, excludeID int) (bool, error) {
	query := "SELECT COUNT(*) FROM blogs WHERE slug = ?"
	args := []interface{}{slug}
	if excludeID > 0 {
		query += " AND id <> ?"
		args = append(args, excludeID)
	}
	var count int
	err := r.db.QueryRowContext(ctx, query, args...).Scan(&count)
	return count > 0, err
}

func (r *Repository) GetByID(ctx context.Context, id, userID int) (*Blog, error) {
	query := `SELECT b.id, b.owner_user_id, u.name, u.avatar_url, b.title, b.slug, b.content, b.cover_url, b.status, b.created_at, b.updated_at,
			  (SELECT COUNT(*) FROM blog_reactions br WHERE br.blog_id = b.id AND br.reaction_type = 'helpful') AS helpful_count,
			  (SELECT COUNT(*) FROM blog_reactions br WHERE br.blog_id = b.id AND br.reaction_type = 'inspiring') AS inspiring_count,
			  (SELECT COUNT(*) FROM blog_reactions br WHERE br.blog_id = b.id AND br.reaction_type = 'tried_it') AS tried_it_count,
			  (SELECT br.reaction_type FROM blog_reactions br WHERE br.blog_id = b.id AND br.user_id = ? LIMIT 1) AS user_reaction
			  FROM blogs b
			  JOIN users u ON u.id = b.owner_user_id
			  WHERE b.id = ?`
	row := r.db.QueryRowContext(ctx, query, userID, id)

	var blog Blog
	var coverURL sql.NullString
	var userReaction sql.NullString
	err := row.Scan(&blog.ID, &blog.OwnerUserID, &blog.OwnerName, &blog.OwnerAvatarURL, &blog.Title, &blog.Slug, &blog.Content, &coverURL, &blog.Status, &blog.CreatedAt, &blog.UpdatedAt, &blog.Reactions.Helpful, &blog.Reactions.Inspiring, &blog.Reactions.TriedIt, &userReaction)
	if err != nil {
		return nil, err
	}
	blog.CoverURL = coverURL.String
	blog.UserReaction = userReaction.String
	return &blog, nil
}

func (r *Repository) List(ctx context.Context, limit, offset int, query string, ownerID int, userID int) ([]BlogSummary, error) {
	scoreExpr, scoreArgs, searchCondition, searchArgs, orderBy := buildBlogSearch(query)

	baseQuery := `SELECT b.id, b.owner_user_id, u.name, u.avatar_url, b.title, b.slug,
			  SUBSTRING(b.content, 1, 220) AS excerpt,
			  b.cover_url, b.status, b.created_at, b.updated_at,
			  (SELECT COUNT(*) FROM blog_reactions br WHERE br.blog_id = b.id AND br.reaction_type = 'helpful') AS helpful_count,
			  (SELECT COUNT(*) FROM blog_reactions br WHERE br.blog_id = b.id AND br.reaction_type = 'inspiring') AS inspiring_count,
			  (SELECT COUNT(*) FROM blog_reactions br WHERE br.blog_id = b.id AND br.reaction_type = 'tried_it') AS tried_it_count,
			  (SELECT br.reaction_type FROM blog_reactions br WHERE br.blog_id = b.id AND br.user_id = ? LIMIT 1) AS user_reaction,
			  ` + scoreExpr + ` AS score
		  FROM blogs b
		  JOIN users u ON u.id = b.owner_user_id`

	var conditions []string
	var conditionArgs []interface{}
	if ownerID > 0 {
		conditions = append(conditions, "b.owner_user_id = ?")
		conditionArgs = append(conditionArgs, ownerID)
	}
	if searchCondition != "" {
		conditions = append(conditions, searchCondition)
		conditionArgs = append(conditionArgs, searchArgs...)
	}

	if len(conditions) > 0 {
		baseQuery += " WHERE " + strings.Join(conditions, " AND ")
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

	var blogs []BlogSummary
	for rows.Next() {
		var blog BlogSummary
		var coverURL, excerpt sql.NullString
		var userReaction sql.NullString
		var score float64
		err := rows.Scan(&blog.ID, &blog.OwnerUserID, &blog.OwnerName, &blog.OwnerAvatarURL, &blog.Title, &blog.Slug, &excerpt, &coverURL, &blog.Status, &blog.CreatedAt, &blog.UpdatedAt, &blog.Reactions.Helpful, &blog.Reactions.Inspiring, &blog.Reactions.TriedIt, &userReaction, &score)
		if err != nil {
			return nil, err
		}
		blog.Excerpt = strings.TrimSpace(excerpt.String)
		blog.CoverURL = coverURL.String
		blog.UserReaction = userReaction.String
		blogs = append(blogs, blog)
	}
	return blogs, nil
}

func (r *Repository) ListFollowing(ctx context.Context, userID, limit, offset int) ([]BlogSummary, error) {
	query := `SELECT b.id, b.owner_user_id, u.name, u.avatar_url, b.title, b.slug,
			  SUBSTRING(b.content, 1, 220) AS excerpt,
			  b.cover_url, b.status, b.created_at, b.updated_at,
			  (SELECT COUNT(*) FROM blog_reactions br WHERE br.blog_id = b.id AND br.reaction_type = 'helpful') AS helpful_count,
			  (SELECT COUNT(*) FROM blog_reactions br WHERE br.blog_id = b.id AND br.reaction_type = 'inspiring') AS inspiring_count,
			  (SELECT COUNT(*) FROM blog_reactions br WHERE br.blog_id = b.id AND br.reaction_type = 'tried_it') AS tried_it_count,
			  (SELECT br.reaction_type FROM blog_reactions br WHERE br.blog_id = b.id AND br.user_id = ? LIMIT 1) AS user_reaction
		  FROM user_follows uf
		  JOIN blogs b ON b.owner_user_id = uf.following_id
		  JOIN users u ON u.id = b.owner_user_id
		  WHERE uf.follower_id = ?
		  ORDER BY b.created_at DESC
		  LIMIT ? OFFSET ?`

	rows, err := r.db.QueryContext(ctx, query, userID, userID, limit, offset)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var blogs []BlogSummary
	for rows.Next() {
		var blog BlogSummary
		var coverURL, excerpt sql.NullString
		var userReaction sql.NullString
		err := rows.Scan(&blog.ID, &blog.OwnerUserID, &blog.OwnerName, &blog.OwnerAvatarURL, &blog.Title, &blog.Slug, &excerpt, &coverURL, &blog.Status, &blog.CreatedAt, &blog.UpdatedAt, &blog.Reactions.Helpful, &blog.Reactions.Inspiring, &blog.Reactions.TriedIt, &userReaction)
		if err != nil {
			return nil, err
		}
		blog.Excerpt = strings.TrimSpace(excerpt.String)
		blog.CoverURL = coverURL.String
		blog.UserReaction = userReaction.String
		blogs = append(blogs, blog)
	}
	return blogs, nil
}

func (r *Repository) GetReaction(ctx context.Context, blogID, userID int) (string, error) {
	var reaction sql.NullString
	err := r.db.QueryRowContext(ctx, "SELECT reaction_type FROM blog_reactions WHERE blog_id = ? AND user_id = ?", blogID, userID).Scan(&reaction)
	if err == sql.ErrNoRows {
		return "", nil
	}
	if err != nil {
		return "", err
	}
	return reaction.String, nil
}

func (r *Repository) UpsertReaction(ctx context.Context, blogID, userID int, reactionType string) error {
	query := `INSERT INTO blog_reactions (blog_id, user_id, reaction_type)
			  VALUES (?, ?, ?)
			  ON DUPLICATE KEY UPDATE reaction_type = VALUES(reaction_type), updated_at = CURRENT_TIMESTAMP`
	_, err := r.db.ExecContext(ctx, query, blogID, userID, reactionType)
	return err
}

func (r *Repository) DeleteReaction(ctx context.Context, blogID, userID int) error {
	_, err := r.db.ExecContext(ctx, "DELETE FROM blog_reactions WHERE blog_id = ? AND user_id = ?", blogID, userID)
	return err
}

func (r *Repository) GetReactionCounts(ctx context.Context, blogID int) (Reactions, error) {
	query := `SELECT
			  COALESCE(SUM(CASE WHEN reaction_type = 'helpful' THEN 1 ELSE 0 END), 0) AS helpful_count,
			  COALESCE(SUM(CASE WHEN reaction_type = 'inspiring' THEN 1 ELSE 0 END), 0) AS inspiring_count,
			  COALESCE(SUM(CASE WHEN reaction_type = 'tried_it' THEN 1 ELSE 0 END), 0) AS tried_it_count
			  FROM blog_reactions
			  WHERE blog_id = ?`

	var counts Reactions
	err := r.db.QueryRowContext(ctx, query, blogID).Scan(&counts.Helpful, &counts.Inspiring, &counts.TriedIt)
	if err != nil {
		return Reactions{}, err
	}
	return counts, nil
}

func (r *Repository) ListLinks(ctx context.Context, blogID int) ([]BlogLink, error) {
	query := `SELECT id, blog_id, label, url, position, created_at
			  FROM blog_links
			  WHERE blog_id = ?
			  ORDER BY position ASC, id ASC`
	rows, err := r.db.QueryContext(ctx, query, blogID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var links []BlogLink
	for rows.Next() {
		var link BlogLink
		if err := rows.Scan(&link.ID, &link.BlogID, &link.Label, &link.URL, &link.Position, &link.CreatedAt); err != nil {
			return nil, err
		}
		links = append(links, link)
	}
	return links, nil
}

func (r *Repository) ReplaceLinks(ctx context.Context, blogID int, links []BlogLinkInput) error {
	tx, err := r.db.BeginTx(ctx, nil)
	if err != nil {
		return err
	}
	defer tx.Rollback()

	if _, err := tx.ExecContext(ctx, "DELETE FROM blog_links WHERE blog_id = ?", blogID); err != nil {
		return err
	}

	if len(links) == 0 {
		return tx.Commit()
	}

	stmt, err := tx.PrepareContext(ctx, `INSERT INTO blog_links (blog_id, label, url, position) VALUES (?, ?, ?, ?)`)
	if err != nil {
		return err
	}
	defer stmt.Close()

	for _, link := range links {
		if _, err := stmt.ExecContext(ctx, blogID, link.Label, link.URL, link.Position); err != nil {
			return err
		}
	}

	return tx.Commit()
}

func buildBlogSearch(raw string) (string, []interface{}, string, []interface{}, string) {
	normalized := strings.TrimSpace(raw)
	if normalized == "" {
		return "0", nil, "", nil, "b.created_at DESC"
	}

	lower := strings.ToLower(normalized)
	likeValue := "%" + lower + "%"
	prefixValue := lower + "%"
	booleanQuery, useFulltext := buildBlogBooleanQuery(normalized, 3)

	if useFulltext {
		scoreExpr := `(MATCH(b.title, b.content) AGAINST (? IN BOOLEAN MODE)) * 2 +
			(CASE WHEN LOWER(b.title) LIKE ? THEN 0.6 ELSE 0 END) +
			(CASE WHEN LOWER(b.content) LIKE ? THEN 0.3 ELSE 0 END) +
			(CASE WHEN LOWER(u.name) LIKE ? THEN 0.35 ELSE 0 END)`
		scoreArgs := []interface{}{booleanQuery, prefixValue, likeValue, likeValue}
		searchCondition := `(MATCH(b.title, b.content) AGAINST (? IN BOOLEAN MODE)
			OR LOWER(b.title) LIKE ?
			OR LOWER(b.content) LIKE ?
			OR LOWER(u.name) LIKE ?)`
		searchArgs := []interface{}{booleanQuery, likeValue, likeValue, likeValue}
		return scoreExpr, scoreArgs, searchCondition, searchArgs, "score DESC, b.created_at DESC"
	}

	scoreExpr := `(CASE WHEN LOWER(b.title) LIKE ? THEN 1 ELSE 0 END) +
		(CASE WHEN LOWER(b.title) LIKE ? THEN 0.6 ELSE 0 END) +
		(CASE WHEN LOWER(b.content) LIKE ? THEN 0.3 ELSE 0 END) +
		(CASE WHEN LOWER(u.name) LIKE ? THEN 0.35 ELSE 0 END)`
	scoreArgs := []interface{}{prefixValue, likeValue, likeValue, likeValue}
	searchCondition := `(LOWER(b.title) LIKE ?
		OR LOWER(b.content) LIKE ?
		OR LOWER(u.name) LIKE ?)`
	searchArgs := []interface{}{likeValue, likeValue, likeValue}
	return scoreExpr, scoreArgs, searchCondition, searchArgs, "score DESC, b.created_at DESC"
}

func buildBlogBooleanQuery(raw string, minLen int) (string, bool) {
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
