package collections

import "time"

type CollectionSummary struct {
	ID             int        `json:"id"`
	OwnerUserID    int        `json:"owner_user_id"`
	OwnerName      string     `json:"owner_name"`
	OwnerAvatarURL *string    `json:"owner_avatar_url"`
	Title          string     `json:"title"`
	Description    *string    `json:"description"`
	CoverURL       *string    `json:"cover_url"`
	ItemCount      int        `json:"item_count"`
	CreatedAt      time.Time  `json:"created_at"`
	UpdatedAt      time.Time  `json:"updated_at"`
}

type Collection struct {
	CollectionSummary
	Items []CollectionItem `json:"items"`
}

type CollectionItem struct {
	ID             int        `json:"id"`
	ContentType    string     `json:"content_type"`
	ContentID      int        `json:"content_id"`
	Position       int        `json:"position"`
	Title          string     `json:"title"`
	Excerpt        string     `json:"excerpt"`
	CoverURL       *string    `json:"cover_url"`
	OwnerUserID    int        `json:"owner_user_id"`
	OwnerName      string     `json:"owner_name"`
	OwnerAvatarURL *string    `json:"owner_avatar_url"`
	CreatedAt      time.Time  `json:"created_at"`
}

type CollectionItemInput struct {
	ContentType string `json:"content_type" binding:"required"`
	ContentID   int    `json:"content_id" binding:"required"`
	Position    int    `json:"position"`
}

type CreateCollectionRequest struct {
	Title       string                `json:"title" binding:"required"`
	Description *string               `json:"description"`
	CoverURL    *string               `json:"cover_url"`
	Items       []CollectionItemInput `json:"items"`
}

type UpdateCollectionRequest struct {
	Title       string                `json:"title" binding:"required"`
	Description *string               `json:"description"`
	CoverURL    *string               `json:"cover_url"`
	Items       []CollectionItemInput `json:"items"`
}
