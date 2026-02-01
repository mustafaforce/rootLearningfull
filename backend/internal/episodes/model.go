package episodes

import "time"

type Episode struct {
	ID              int       `json:"id"`
	PostID          int       `json:"post_id"`
	Idx             int       `json:"idx"`
	Title           string    `json:"title"`
	EpisodeURL      string    `json:"episode_url"`
	DurationSeconds *int      `json:"duration_seconds"`
	CreatedAt       time.Time `json:"created_at"`
}

type CreateEpisodeItem struct {
	Idx             int    `json:"idx"`
	Title           string `json:"title" binding:"required"`
	EpisodeURL      string `json:"episode_url"`
	DurationSeconds *int   `json:"duration_seconds"`
}

type CreateEpisodesRequest struct {
	Episodes []CreateEpisodeItem `json:"episodes" binding:"required"`
}
