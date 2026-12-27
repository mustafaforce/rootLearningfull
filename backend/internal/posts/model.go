package posts

import "time"

type Post struct {
	ID           int         `json:"id"`
	OwnerUserID  int         `json:"owner_user_id"`
	OwnerName    string      `json:"owner_name"`
	OwnerAvatar  *string     `json:"owner_avatar_url"`
	Title        string      `json:"title"`
	Description  string      `json:"description"`
	SourceType   string      `json:"source_type"`
	SourceURL    string      `json:"source_url"`
	CoverURL     string      `json:"cover_url"`
	EpisodeCount int         `json:"episode_count"`
	Category     string      `json:"category"`
	StarCount    int         `json:"star_count"`
	Starred      bool        `json:"starred"`
	Saved        bool        `json:"saved"`
	CreatedAt    time.Time   `json:"created_at"`
	UpdatedAt    time.Time   `json:"updated_at"`
	Assets       []PostAsset `json:"assets,omitempty"`
}

type CreatePostRequest struct {
	Title        string `json:"title" binding:"required"`
	Description  string `json:"description"`
	SourceType   string `json:"source_type" binding:"required"`
	SourceURL    string `json:"source_url" binding:"required"`
	CoverURL     string `json:"cover_url"`
	EpisodeCount int    `json:"episode_count"`
	Category     string `json:"category"`
}

type UpdatePostRequest struct {
	Title        string `json:"title" binding:"required"`
	Description  string `json:"description"`
	SourceURL    string `json:"source_url" binding:"required"`
	CoverURL     string `json:"cover_url"`
	EpisodeCount int    `json:"episode_count"`
	Category     string `json:"category"`
}

type PostAsset struct {
	ID          int       `json:"id"`
	PostID      int       `json:"post_id"`
	OwnerUserID int       `json:"owner_user_id"`
	FileURL     string    `json:"file_url"`
	FileName    string    `json:"file_name"`
	MimeType    string    `json:"mime_type"`
	SizeBytes   int64     `json:"size_bytes"`
	CreatedAt   time.Time `json:"created_at"`
}
