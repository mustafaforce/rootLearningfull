package comments

import "time"

type Comment struct {
	ID              int       `json:"id"`
	PostID          int       `json:"post_id"`
	EpisodeID       int       `json:"episode_id"`
	UserID          int       `json:"user_id"`
	ParentCommentID *int      `json:"parent_comment_id"`
	Body            string    `json:"body"`
	CreatedAt       time.Time `json:"created_at"`
	UpdatedAt       time.Time `json:"updated_at"`
}

type CommentWithUser struct {
	ID              int                `json:"id"`
	PostID          int                `json:"post_id"`
	EpisodeID       int                `json:"episode_id"`
	UserID          int                `json:"user_id"`
	ParentCommentID *int               `json:"parent_comment_id"`
	Body            string             `json:"body"`
	CreatedAt       time.Time          `json:"created_at"`
	UpdatedAt       time.Time          `json:"updated_at"`
	UserName        string             `json:"user_name"`
	UserAvatarURL   string             `json:"user_avatar_url"`
	VotesCount      int                `json:"votes_count"`
	UserVoted       bool               `json:"user_voted"`
	Replies         []*CommentWithUser `json:"replies,omitempty"`
}

type CreateCommentRequest struct {
	Body string `json:"body" binding:"required"`
}

type CommentVote struct {
	ID        int `json:"id"`
	CommentID int `json:"comment_id"`
	UserID    int `json:"user_id"`
	Value     int `json:"value"`
}
