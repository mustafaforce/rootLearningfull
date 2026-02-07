package users

import (
	"context"
	"database/sql"
	"strings"
	"unicode"

	"root-learning-backend/internal/database"
)

type Repository struct {
	db *sql.DB
}

func NewRepository() *Repository {
	return &Repository{db: database.DB}
}

func (r *Repository) GetByID(ctx context.Context, id int) (*UserProfile, error) {
	query := `SELECT id, name, email, avatar_url, cover_url, bio, website_url, twitter_url, github_url, linkedin_url, created_at FROM users WHERE id = ?`
	row := r.db.QueryRowContext(ctx, query, id)

	var user UserProfile
	err := row.Scan(&user.ID, &user.Name, &user.Email, &user.AvatarURL, &user.CoverURL, &user.Bio, &user.WebsiteURL, &user.TwitterURL, &user.GithubURL, &user.LinkedinURL, &user.CreatedAt)
	if err != nil {
		return nil, err
	}
	return &user, nil
}

func (r *Repository) Update(ctx context.Context, id int, req *UpdateProfileRequest) error {
	query := `UPDATE users SET name = ?, avatar_url = ?, cover_url = ?, bio = ?, website_url = ?, twitter_url = ?, github_url = ?, linkedin_url = ? WHERE id = ?`
	_, err := r.db.ExecContext(ctx, query, req.Name, req.AvatarURL, req.CoverURL, req.Bio, req.WebsiteURL, req.TwitterURL, req.GithubURL, req.LinkedinURL, id)
	return err
}

func (r *Repository) GetSharedRaces(ctx context.Context, userID int, limit int) ([]SharedRace, error) {
	if limit <= 0 {
		limit = 3
	}
	query := `SELECT lp.id, lp.title, lp.description, lp.episode_count,
	                 (SELECT COUNT(*) FROM post_stars ps WHERE ps.post_id = lp.id) AS star_count,
	                 lp.created_at
			  FROM learning_posts lp
			  WHERE lp.owner_user_id = ?
			  ORDER BY lp.created_at DESC
			  LIMIT ?`
	rows, err := r.db.QueryContext(ctx, query, userID, limit)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var races []SharedRace
	for rows.Next() {
		var race SharedRace
		if err := rows.Scan(&race.ID, &race.Title, &race.Description, &race.EpisodeCount, &race.StarCount, &race.CreatedAt); err != nil {
			return nil, err
		}
		races = append(races, race)
	}
	return races, nil
}

func (r *Repository) GetLinks(ctx context.Context, userID int) ([]UserLink, error) {
	query := `SELECT id, label, url FROM user_links WHERE user_id = ? ORDER BY id DESC`
	rows, err := r.db.QueryContext(ctx, query, userID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var links []UserLink
	for rows.Next() {
		var link UserLink
		if err := rows.Scan(&link.ID, &link.Label, &link.URL); err != nil {
			return nil, err
		}
		links = append(links, link)
	}
	return links, nil
}

func (r *Repository) CreateLink(ctx context.Context, userID int, req *CreateLinkRequest) (int, error) {
	query := `INSERT INTO user_links (user_id, label, url) VALUES (?, ?, ?)`
	result, err := r.db.ExecContext(ctx, query, userID, req.Label, req.URL)
	if err != nil {
		return 0, err
	}
	id, err := result.LastInsertId()
	return int(id), err
}

func (r *Repository) DeleteLink(ctx context.Context, userID int, linkID int) error {
	query := `DELETE FROM user_links WHERE id = ? AND user_id = ?`
	_, err := r.db.ExecContext(ctx, query, linkID, userID)
	return err
}

func (r *Repository) GetFollowerCounts(ctx context.Context, userID int) (int, int, error) {
	var followers int
	var following int
	if err := r.db.QueryRowContext(ctx, "SELECT COUNT(*) FROM user_follows WHERE following_id = ?", userID).Scan(&followers); err != nil {
		return 0, 0, err
	}
	if err := r.db.QueryRowContext(ctx, "SELECT COUNT(*) FROM user_follows WHERE follower_id = ?", userID).Scan(&following); err != nil {
		return 0, 0, err
	}
	return followers, following, nil
}

func (r *Repository) Follow(ctx context.Context, followerID, followingID int) error {
	query := `INSERT INTO user_follows (follower_id, following_id) VALUES (?, ?)
			  ON DUPLICATE KEY UPDATE created_at = created_at`
	_, err := r.db.ExecContext(ctx, query, followerID, followingID)
	return err
}

func (r *Repository) Unfollow(ctx context.Context, followerID, followingID int) error {
	_, err := r.db.ExecContext(ctx, "DELETE FROM user_follows WHERE follower_id = ? AND following_id = ?", followerID, followingID)
	return err
}

func (r *Repository) IsFollowing(ctx context.Context, followerID, followingID int) (bool, error) {
	var count int
	if err := r.db.QueryRowContext(ctx, "SELECT COUNT(*) FROM user_follows WHERE follower_id = ? AND following_id = ?", followerID, followingID).Scan(&count); err != nil {
		return false, err
	}
	return count > 0, nil
}

func (r *Repository) GetFollowers(ctx context.Context, userID, viewerID, limit, offset int) ([]FollowUser, error) {
	query := `SELECT u.id, u.name, u.avatar_url,
	                 CASE WHEN vf.follower_id IS NULL THEN FALSE ELSE TRUE END AS is_following
			  FROM user_follows uf
			  JOIN users u ON u.id = uf.follower_id
			  LEFT JOIN user_follows vf ON vf.follower_id = ? AND vf.following_id = u.id
			  WHERE uf.following_id = ?
			  ORDER BY uf.created_at DESC
			  LIMIT ? OFFSET ?`
	rows, err := r.db.QueryContext(ctx, query, viewerID, userID, limit, offset)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var users []FollowUser
	for rows.Next() {
		var user FollowUser
		if err := rows.Scan(&user.ID, &user.Name, &user.AvatarURL, &user.IsFollowing); err != nil {
			return nil, err
		}
		users = append(users, user)
	}
	return users, nil
}

func (r *Repository) GetFollowing(ctx context.Context, userID, viewerID, limit, offset int) ([]FollowUser, error) {
	query := `SELECT u.id, u.name, u.avatar_url,
	                 CASE WHEN vf.follower_id IS NULL THEN FALSE ELSE TRUE END AS is_following
			  FROM user_follows uf
			  JOIN users u ON u.id = uf.following_id
			  LEFT JOIN user_follows vf ON vf.follower_id = ? AND vf.following_id = u.id
			  WHERE uf.follower_id = ?
			  ORDER BY uf.created_at DESC
			  LIMIT ? OFFSET ?`
	rows, err := r.db.QueryContext(ctx, query, viewerID, userID, limit, offset)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var users []FollowUser
	for rows.Next() {
		var user FollowUser
		if err := rows.Scan(&user.ID, &user.Name, &user.AvatarURL, &user.IsFollowing); err != nil {
			return nil, err
		}
		users = append(users, user)
	}
	return users, nil
}

func (r *Repository) SearchUsers(ctx context.Context, query string, limit, offset int) ([]UserSearchItem, error) {
	normalized := strings.TrimSpace(query)
	if normalized == "" {
		return []UserSearchItem{}, nil
	}

	lower := strings.ToLower(normalized)
	likeValue := "%" + lower + "%"
	prefixValue := lower + "%"
	booleanQuery, useFulltext := buildBooleanQuery(normalized, 3)

	var querySQL string
	var args []interface{}

	if useFulltext {
		querySQL = `SELECT id, name, email, avatar_url,
				   (MATCH(name) AGAINST (? IN BOOLEAN MODE)) * 3 +
				   (CASE WHEN LOWER(name) LIKE ? THEN 1 ELSE 0 END) +
				   (CASE WHEN LOWER(name) LIKE ? THEN 0.6 ELSE 0 END) +
				   (CASE WHEN LOWER(email) LIKE ? THEN 0.4 ELSE 0 END) +
				   (CASE WHEN SOUNDEX(name) = SOUNDEX(?) THEN 0.3 ELSE 0 END) AS score
				FROM users
				WHERE MATCH(name) AGAINST (? IN BOOLEAN MODE)
				   OR LOWER(name) LIKE ?
				   OR LOWER(email) LIKE ?
				   OR SOUNDEX(name) = SOUNDEX(?)
				ORDER BY score DESC, name ASC
				LIMIT ? OFFSET ?`
		args = []interface{}{
			booleanQuery,
			prefixValue,
			likeValue,
			likeValue,
			normalized,
			booleanQuery,
			likeValue,
			likeValue,
			normalized,
			limit,
			offset,
		}
	} else {
		querySQL = `SELECT id, name, email, avatar_url,
				   (CASE WHEN LOWER(name) LIKE ? THEN 1 ELSE 0 END) +
				   (CASE WHEN LOWER(name) LIKE ? THEN 0.6 ELSE 0 END) +
				   (CASE WHEN LOWER(email) LIKE ? THEN 0.4 ELSE 0 END) +
				   (CASE WHEN SOUNDEX(name) = SOUNDEX(?) THEN 0.3 ELSE 0 END) AS score
				FROM users
				WHERE LOWER(name) LIKE ?
				   OR LOWER(email) LIKE ?
				   OR SOUNDEX(name) = SOUNDEX(?)
				ORDER BY score DESC, name ASC
				LIMIT ? OFFSET ?`
		args = []interface{}{
			prefixValue,
			likeValue,
			likeValue,
			normalized,
			likeValue,
			likeValue,
			normalized,
			limit,
			offset,
		}
	}

	rows, err := r.db.QueryContext(ctx, querySQL, args...)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var users []UserSearchItem
	for rows.Next() {
		var user UserSearchItem
		var score float64
		if err := rows.Scan(&user.ID, &user.Name, &user.Email, &user.AvatarURL, &score); err != nil {
			return nil, err
		}
		users = append(users, user)
	}
	return users, nil
}

func (r *Repository) ListFollowSuggestions(ctx context.Context, userID, limit int) ([]FollowSuggestion, error) {
	query := `SELECT u.id, u.name, u.avatar_url,
	                 IFNULL(tag_scores.shared_count, 0) AS shared_count,
	                 IFNULL(activity_scores.activity_count, 0) AS activity_count,
	                 IFNULL(activity_scores.last_activity, u.created_at) AS last_activity
	          FROM users u
	          LEFT JOIN (
	              SELECT ce.owner_user_id AS user_id,
	                     COUNT(DISTINCT et.tag_id) AS shared_count
	              FROM code_entries ce
	              JOIN code_entry_tags et ON et.entry_id = ce.id
	              JOIN (
	                  SELECT DISTINCT et.tag_id
	                  FROM code_entries ce
	                  JOIN code_entry_tags et ON et.entry_id = ce.id
	                  WHERE ce.owner_user_id = ?
	              ) viewer_tags ON viewer_tags.tag_id = et.tag_id
	              WHERE ce.owner_user_id <> ?
	              GROUP BY ce.owner_user_id
	          ) tag_scores ON tag_scores.user_id = u.id
	          LEFT JOIN (
	              SELECT owner_user_id AS user_id,
	                     COUNT(*) AS activity_count,
	                     MAX(created_at) AS last_activity
	              FROM (
	                  SELECT owner_user_id, created_at FROM code_entries WHERE created_at >= DATE_SUB(NOW(), INTERVAL 30 DAY)
	                  UNION ALL
	                  SELECT owner_user_id, created_at FROM blogs WHERE created_at >= DATE_SUB(NOW(), INTERVAL 30 DAY)
	                  UNION ALL
	                  SELECT owner_user_id, created_at FROM learning_posts WHERE created_at >= DATE_SUB(NOW(), INTERVAL 30 DAY)
	              ) activity
	              GROUP BY owner_user_id
	          ) activity_scores ON activity_scores.user_id = u.id
	          LEFT JOIN user_follows uf ON uf.follower_id = ? AND uf.following_id = u.id
	          WHERE u.id <> ? AND uf.follower_id IS NULL
	          ORDER BY (IFNULL(tag_scores.shared_count, 0) * 3 + IFNULL(activity_scores.activity_count, 0)) DESC,
	                   activity_scores.last_activity DESC,
	                   u.created_at DESC
	          LIMIT ?`

	rows, err := r.db.QueryContext(ctx, query, userID, userID, userID, userID, limit)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var suggestions []FollowSuggestion
	for rows.Next() {
		var suggestion FollowSuggestion
		var lastActivity sql.NullTime
		if err := rows.Scan(&suggestion.ID, &suggestion.Name, &suggestion.AvatarURL, &suggestion.SharedTagCount, &suggestion.ActivityCount, &lastActivity); err != nil {
			return nil, err
		}
		suggestions = append(suggestions, suggestion)
	}
	return suggestions, nil
}

func (r *Repository) ListSharedTags(ctx context.Context, viewerID, candidateID, limit int) ([]string, error) {
	query := `SELECT t.label, COUNT(*) AS tag_count
	          FROM code_entries ce
	          JOIN code_entry_tags et ON et.entry_id = ce.id
	          JOIN code_tags t ON t.id = et.tag_id
	          JOIN (
	              SELECT DISTINCT et.tag_id
	              FROM code_entries ce
	              JOIN code_entry_tags et ON et.entry_id = ce.id
	              WHERE ce.owner_user_id = ?
	          ) viewer_tags ON viewer_tags.tag_id = et.tag_id
	          WHERE ce.owner_user_id = ?
	          GROUP BY t.label
	          ORDER BY tag_count DESC, t.label ASC
	          LIMIT ?`

	rows, err := r.db.QueryContext(ctx, query, viewerID, candidateID, limit)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	tags := []string{}
	for rows.Next() {
		var label string
		var count int
		if err := rows.Scan(&label, &count); err != nil {
			return nil, err
		}
		tags = append(tags, label)
	}
	return tags, nil
}

func buildBooleanQuery(raw string, minLen int) (string, bool) {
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
