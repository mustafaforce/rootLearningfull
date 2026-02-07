package notifications

import "time"

type NotificationType string

const (
	TypeFollowed    NotificationType = "followed"
	TypePostStarred NotificationType = "post_starred"
	TypeCommented   NotificationType = "commented"
	TypeMentioned   NotificationType = "mentioned"
)

type Notification struct {
	ID              int              `json:"id"`
	RecipientUserID int              `json:"recipient_user_id"`
	ActorUserID     int              `json:"actor_user_id"`
	Type            NotificationType `json:"type"`
	PostID          *int             `json:"post_id"`
	BlogID          *int             `json:"blog_id"`
	CodeEntryID     *int             `json:"code_entry_id"`
	QuestionID      *int             `json:"question_id"`
	EpisodeID       *int             `json:"episode_id"`
	CommentID       *int             `json:"comment_id"`
	CreatedAt       time.Time        `json:"created_at"`
	ReadAt          *time.Time       `json:"read_at"`
}

type NotificationItem struct {
	ID             int              `json:"id"`
	Type           NotificationType `json:"type"`
	CreatedAt      time.Time        `json:"created_at"`
	ReadAt         *time.Time       `json:"read_at"`
	ActorID        int              `json:"actor_id"`
	ActorName      string           `json:"actor_name"`
	ActorAvatarURL *string          `json:"actor_avatar_url"`
	PostID         *int             `json:"post_id"`
	PostTitle      *string          `json:"post_title"`
	PostCoverURL   *string          `json:"post_cover_url"`
	BlogID         *int             `json:"blog_id"`
	BlogTitle      *string          `json:"blog_title"`
	CodeEntryID    *int             `json:"code_entry_id"`
	CodeEntryTitle *string          `json:"code_entry_title"`
	QuestionID     *int             `json:"question_id"`
	QuestionTitle  *string          `json:"question_title"`
	EpisodeID      *int             `json:"episode_id"`
	EpisodeTitle   *string          `json:"episode_title"`
	EpisodeIdx     *int             `json:"episode_idx"`
	CommentID      *int             `json:"comment_id"`
}
