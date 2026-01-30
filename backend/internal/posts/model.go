package posts

import "time"

type Post struct {
	ID          int       `json:"id"`
	OwnerUserID int       `json:"owner_user_id"`
	Title       string    `json:"title"`
	Description string    `json:"description"`
	SourceType  string    `json:"source_type"`
	SourceURL   string    `json:"source_url"`
	CoverURL    string    `json:"cover_url"`
	Visibility  string    `json:"visibility"`
	StarCount   int       `json:"star_count"`
	CreatedAt   time.Time `json:"created_at"`
	UpdatedAt   time.Time `json:"updated_at"`
}

type CreatePostRequest struct {
	Title       string `json:"title" binding:"required"`
	Description string `json:"description"`
	SourceType  string `json:"source_type"`
	SourceURL   string `json:"source_url"`
	CoverURL    string `json:"cover_url"`
	Visibility  string `json:"visibility"`
}
