package comments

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

func (r *Repository) Create(ctx context.Context, comment *Comment) error {
	query := `INSERT INTO comments (post_id, episode_id, user_id, parent_comment_id, body) 
			  VALUES (?, ?, ?, ?, ?)`
	result, err := r.db.ExecContext(ctx, query, comment.PostID, comment.EpisodeID, comment.UserID, comment.ParentCommentID, comment.Body)
	if err != nil {
		return err
	}
	id, err := result.LastInsertId()
	if err != nil {
		return err
	}
	comment.ID = int(id)
	return nil
}

func (r *Repository) GetByEpisode(ctx context.Context, postID, episodeID int, currentUserID int, limit, offset int) ([]*CommentWithUser, error) {
	query := `SELECT c.id, c.post_id, c.episode_id, c.user_id, c.parent_comment_id, c.body, c.created_at, c.updated_at, 
			  u.name, u.avatar_url, 
			  (SELECT COUNT(*) FROM comment_votes WHERE comment_id = c.id) as votes_count,
			  (SELECT COUNT(*) FROM comment_votes WHERE comment_id = c.id AND user_id = ?) as user_voted
			  FROM comments c
			  JOIN users u ON c.user_id = u.id
			  WHERE c.post_id = ? AND c.episode_id = ?
			  ORDER BY c.created_at ASC
			  LIMIT ? OFFSET ?`

	rows, err := r.db.QueryContext(ctx, query, currentUserID, postID, episodeID, limit, offset)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var comments []*CommentWithUser
	for rows.Next() {
		var c CommentWithUser
		var userVoted int
		var avatarURL sql.NullString
		err := rows.Scan(
			&c.ID, &c.PostID, &c.EpisodeID, &c.UserID, &c.ParentCommentID, &c.Body, &c.CreatedAt, &c.UpdatedAt,
			&c.UserName, &avatarURL, &c.VotesCount, &userVoted,
		)
		if err != nil {
			return nil, err
		}
		c.UserAvatarURL = avatarURL.String
		c.UserVoted = userVoted > 0
		comments = append(comments, &c)
	}
	return comments, nil
}

func (r *Repository) GetByID(ctx context.Context, id int) (*Comment, error) {
	query := `SELECT id, post_id, episode_id, user_id, parent_comment_id, body, created_at, updated_at 
			  FROM comments WHERE id = ?`
	row := r.db.QueryRowContext(ctx, query, id)

	var c Comment
	err := row.Scan(&c.ID, &c.PostID, &c.EpisodeID, &c.UserID, &c.ParentCommentID, &c.Body, &c.CreatedAt, &c.UpdatedAt)
	if err != nil {
		return nil, err
	}
	return &c, nil
}

func (r *Repository) Delete(ctx context.Context, id int) error {
	query := `DELETE FROM comments WHERE id = ?`
	_, err := r.db.ExecContext(ctx, query, id)
	return err
}

func (r *Repository) HasVoted(ctx context.Context, commentID, userID int) (bool, error) {
	query := `SELECT COUNT(*) FROM comment_votes WHERE comment_id = ? AND user_id = ?`
	var count int
	err := r.db.QueryRowContext(ctx, query, commentID, userID).Scan(&count)
	return count > 0, err
}

func (r *Repository) AddVote(ctx context.Context, commentID, userID int) error {
	query := `INSERT INTO comment_votes (comment_id, user_id) VALUES (?, ?)`
	_, err := r.db.ExecContext(ctx, query, commentID, userID)
	return err
}

func (r *Repository) RemoveVote(ctx context.Context, commentID, userID int) error {
	query := `DELETE FROM comment_votes WHERE comment_id = ? AND user_id = ?`
	_, err := r.db.ExecContext(ctx, query, commentID, userID)
	return err
}
