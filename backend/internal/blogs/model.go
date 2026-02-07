package blogs

import "time"

type Blog struct {
	ID             int        `json:"id"`
	OwnerUserID    int        `json:"owner_user_id"`
	OwnerName      string     `json:"owner_name"`
	OwnerAvatarURL *string    `json:"owner_avatar_url"`
	Title          string     `json:"title"`
	Slug           string     `json:"slug"`
	Content        string     `json:"content"`
	Excerpt        string     `json:"excerpt,omitempty"`
	CoverURL       string     `json:"cover_url"`
	Status         string     `json:"status"`
	CreatedAt      time.Time  `json:"created_at"`
	UpdatedAt      time.Time  `json:"updated_at"`
	Links          []BlogLink `json:"links,omitempty"`
	Reactions      Reactions  `json:"reactions"`
	UserReaction   string     `json:"user_reaction"`
}

type BlogSummary struct {
	ID             int       `json:"id"`
	OwnerUserID    int       `json:"owner_user_id"`
	OwnerName      string    `json:"owner_name"`
	OwnerAvatarURL *string   `json:"owner_avatar_url"`
	Title          string    `json:"title"`
	Slug           string    `json:"slug"`
	Excerpt        string    `json:"excerpt"`
	CoverURL       string    `json:"cover_url"`
	Status         string    `json:"status"`
	CreatedAt      time.Time `json:"created_at"`
	UpdatedAt      time.Time `json:"updated_at"`
	Reactions      Reactions `json:"reactions"`
	UserReaction   string    `json:"user_reaction"`
}

type Reactions struct {
	Helpful   int `json:"helpful"`
	Inspiring int `json:"inspiring"`
	TriedIt   int `json:"tried_it"`
}

type BlogLink struct {
	ID        int       `json:"id"`
	BlogID    int       `json:"blog_id"`
	Label     string    `json:"label"`
	URL       string    `json:"url"`
	Position  int       `json:"position"`
	CreatedAt time.Time `json:"created_at"`
}

type BlogLinkInput struct {
	Label    string `json:"label" binding:"required"`
	URL      string `json:"url" binding:"required"`
	Position int    `json:"position"`
}

type CreateBlogRequest struct {
	Title    string          `json:"title" binding:"required"`
	Content  string          `json:"content" binding:"required"`
	CoverURL string          `json:"cover_url"`
	Links    []BlogLinkInput `json:"links"`
}

type UpdateBlogRequest struct {
	Title    string          `json:"title" binding:"required"`
	Content  string          `json:"content" binding:"required"`
	CoverURL string          `json:"cover_url"`
	Links    []BlogLinkInput `json:"links"`
}
