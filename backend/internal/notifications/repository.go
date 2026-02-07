package notifications

import (
	"context"
	"database/sql"
	"fmt"
	"strings"

	"root-learning-backend/internal/database"
)

type Repository struct {
	db *sql.DB
}

func NewRepository() *Repository {
	return &Repository{db: database.DB}
}

func (r *Repository) Create(ctx context.Context, notification *Notification) error {
	query := `INSERT INTO notifications (recipient_user_id, actor_user_id, type, post_id, blog_id, code_entry_id, code_question_id, episode_id, comment_id)
			  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
	result, err := r.db.ExecContext(
		ctx,
		query,
		notification.RecipientUserID,
		notification.ActorUserID,
		notification.Type,
		notification.PostID,
		notification.BlogID,
		notification.CodeEntryID,
		notification.QuestionID,
		notification.EpisodeID,
		notification.CommentID,
	)
	if err != nil {
		return err
	}
	id, err := result.LastInsertId()
	if err == nil {
		notification.ID = int(id)
	}
	return err
}

func (r *Repository) CreateMany(ctx context.Context, notifications []Notification) error {
	if len(notifications) == 0 {
		return nil
	}
	tx, err := r.db.BeginTx(ctx, nil)
	if err != nil {
		return err
	}
	defer tx.Rollback()

	stmt, err := tx.PrepareContext(ctx, `INSERT INTO notifications (recipient_user_id, actor_user_id, type, post_id, blog_id, code_entry_id, code_question_id, episode_id, comment_id)
		VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`)
	if err != nil {
		return err
	}
	defer stmt.Close()

	for i := range notifications {
		n := notifications[i]
		if n.RecipientUserID == n.ActorUserID {
			continue
		}
		if _, err := stmt.ExecContext(ctx, n.RecipientUserID, n.ActorUserID, n.Type, n.PostID, n.BlogID, n.CodeEntryID, n.QuestionID, n.EpisodeID, n.CommentID); err != nil {
			return err
		}
	}

	return tx.Commit()
}

func (r *Repository) List(ctx context.Context, recipientID, limit, offset int) ([]NotificationItem, error) {
	query := `SELECT n.id, n.type, n.created_at, n.read_at,
	                 n.actor_user_id, u.name, u.avatar_url,
	                 n.post_id, lp.title, lp.cover_url,
	                 n.blog_id, b.title,
	                 n.code_entry_id, ce.title,
	                 n.code_question_id, cq.title,
	                 n.episode_id, e.title, e.idx,
	                 n.comment_id
			  FROM notifications n
			  JOIN users u ON u.id = n.actor_user_id
			  LEFT JOIN learning_posts lp ON lp.id = n.post_id
			  LEFT JOIN blogs b ON b.id = n.blog_id
			  LEFT JOIN code_entries ce ON ce.id = n.code_entry_id
			  LEFT JOIN code_questions cq ON cq.id = n.code_question_id
			  LEFT JOIN episodes e ON e.id = n.episode_id
			  WHERE n.recipient_user_id = ?
			  ORDER BY n.created_at DESC
			  LIMIT ? OFFSET ?`

	rows, err := r.db.QueryContext(ctx, query, recipientID, limit, offset)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var items []NotificationItem
	for rows.Next() {
		var item NotificationItem
		var postID, blogID, codeEntryID, questionID, episodeID, commentID sql.NullInt64
		var postTitle, postCoverURL, blogTitle, codeEntryTitle, questionTitle, episodeTitle sql.NullString
		var episodeIdx sql.NullInt64
		var avatarURL sql.NullString
		if err := rows.Scan(
			&item.ID,
			&item.Type,
			&item.CreatedAt,
			&item.ReadAt,
			&item.ActorID,
			&item.ActorName,
			&avatarURL,
			&postID,
			&postTitle,
			&postCoverURL,
			&blogID,
			&blogTitle,
			&codeEntryID,
			&codeEntryTitle,
			&questionID,
			&questionTitle,
			&episodeID,
			&episodeTitle,
			&episodeIdx,
			&commentID,
		); err != nil {
			return nil, err
		}

		if avatarURL.Valid {
			item.ActorAvatarURL = &avatarURL.String
		}
		if postID.Valid {
			id := int(postID.Int64)
			item.PostID = &id
		}
		if postTitle.Valid {
			title := postTitle.String
			item.PostTitle = &title
		}
		if postCoverURL.Valid {
			cover := postCoverURL.String
			item.PostCoverURL = &cover
		}
		if blogID.Valid {
			id := int(blogID.Int64)
			item.BlogID = &id
		}
		if blogTitle.Valid {
			title := blogTitle.String
			item.BlogTitle = &title
		}
		if codeEntryID.Valid {
			id := int(codeEntryID.Int64)
			item.CodeEntryID = &id
		}
		if codeEntryTitle.Valid {
			title := codeEntryTitle.String
			item.CodeEntryTitle = &title
		}
		if questionID.Valid {
			id := int(questionID.Int64)
			item.QuestionID = &id
		}
		if questionTitle.Valid {
			title := questionTitle.String
			item.QuestionTitle = &title
		}
		if episodeID.Valid {
			id := int(episodeID.Int64)
			item.EpisodeID = &id
		}
		if episodeTitle.Valid {
			title := episodeTitle.String
			item.EpisodeTitle = &title
		}
		if episodeIdx.Valid {
			idx := int(episodeIdx.Int64)
			item.EpisodeIdx = &idx
		}
		if commentID.Valid {
			id := int(commentID.Int64)
			item.CommentID = &id
		}

		items = append(items, item)
	}
	return items, nil
}

func (r *Repository) CountUnread(ctx context.Context, recipientID int) (int, error) {
	var count int
	err := r.db.QueryRowContext(ctx, "SELECT COUNT(*) FROM notifications WHERE recipient_user_id = ? AND read_at IS NULL", recipientID).Scan(&count)
	return count, err
}

func (r *Repository) MarkRead(ctx context.Context, recipientID, notificationID int) error {
	_, err := r.db.ExecContext(ctx, "UPDATE notifications SET read_at = NOW() WHERE id = ? AND recipient_user_id = ? AND read_at IS NULL", notificationID, recipientID)
	return err
}

func (r *Repository) MarkAllRead(ctx context.Context, recipientID int) error {
	_, err := r.db.ExecContext(ctx, "UPDATE notifications SET read_at = NOW() WHERE recipient_user_id = ? AND read_at IS NULL", recipientID)
	return err
}

func (r *Repository) GetPostOwnerID(ctx context.Context, postID int) (int, error) {
	var ownerID int
	err := r.db.QueryRowContext(ctx, "SELECT owner_user_id FROM learning_posts WHERE id = ?", postID).Scan(&ownerID)
	if err == sql.ErrNoRows {
		return 0, nil
	}
	return ownerID, err
}

func (r *Repository) GetPostParticipantIDs(ctx context.Context, postID int) ([]int, error) {
	rows, err := r.db.QueryContext(ctx, "SELECT DISTINCT user_id FROM post_participants WHERE post_id = ?", postID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var ids []int
	for rows.Next() {
		var id int
		if err := rows.Scan(&id); err != nil {
			return nil, err
		}
		ids = append(ids, id)
	}
	return ids, nil
}

func (r *Repository) GetCommentAuthorID(ctx context.Context, commentID int) (int, error) {
	var userID int
	err := r.db.QueryRowContext(ctx, "SELECT user_id FROM comments WHERE id = ?", commentID).Scan(&userID)
	if err == sql.ErrNoRows {
		return 0, nil
	}
	return userID, err
}

func (r *Repository) GetUserIDsByNames(ctx context.Context, names []string) ([]int, error) {
	if len(names) == 0 {
		return []int{}, nil
	}

	placeholders := make([]string, 0, len(names))
	args := make([]interface{}, 0, len(names))
	for _, name := range names {
		trimmed := strings.TrimSpace(strings.ToLower(name))
		if trimmed == "" {
			continue
		}
		placeholders = append(placeholders, "?")
		args = append(args, trimmed)
	}
	if len(placeholders) == 0 {
		return []int{}, nil
	}

	query := fmt.Sprintf(`SELECT id FROM users WHERE LOWER(name) IN (%s)`, strings.Join(placeholders, ","))
	rows, err := r.db.QueryContext(ctx, query, args...)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var ids []int
	for rows.Next() {
		var id int
		if err := rows.Scan(&id); err != nil {
			return nil, err
		}
		ids = append(ids, id)
	}
	return ids, nil
}
