package progress

import "time"

type ProgressStatus string

const (
	StatusNotStarted ProgressStatus = "not_started"
	StatusInProgress ProgressStatus = "in_progress"
	StatusDone       ProgressStatus = "done"
)

type JoinResponse struct {
	PostID   int       `json:"post_id"`
	UserID   int       `json:"user_id"`
	JoinedAt time.Time `json:"joined_at"`
}

type Participant struct {
	UserID        int       `json:"user_id"`
	Name          string    `json:"name"`
	AvatarURL     *string   `json:"avatar_url"`
	JoinedAt      time.Time `json:"joined_at"`
	Completed     int       `json:"completed"`
	TotalEpisodes int       `json:"total_episodes"`
	Percent       float64   `json:"percent"`
}

type ParticipantProgress struct {
	UserID     int
	Name       string
	Completed  int
	InProgress int
}

type MyProgress struct {
	Joined          bool                   `json:"joined"`
	Completed       int                    `json:"completed"`
	InProgress      int                    `json:"in_progress"`
	NotStarted      int                    `json:"not_started"`
	TotalEpisodes   int                    `json:"total_episodes"`
	Percent         float64                `json:"percent"`
	EpisodeStatuses map[int]ProgressStatus `json:"episode_statuses"`
}

type ProgressResponse struct {
	PostID        int           `json:"post_id"`
	TotalEpisodes int           `json:"total_episodes"`
	Participants  []Participant `json:"participants"`
	Me            MyProgress    `json:"me"`
}

type UpdateProgressRequest struct {
	Status ProgressStatus `json:"status" binding:"required"`
}

type ResumePost struct {
	ID              int     `json:"id"`
	OwnerUserID     int     `json:"owner_user_id"`
	OwnerName       string  `json:"owner_name"`
	OwnerAvatarURL  *string `json:"owner_avatar_url"`
	Title           string  `json:"title"`
	CoverURL        *string `json:"cover_url"`
	Category        string  `json:"category"`
}

type ResumeEpisode struct {
	ID         int            `json:"id"`
	Idx        int            `json:"idx"`
	Title      string         `json:"title"`
	EpisodeURL *string        `json:"episode_url"`
	Status     ProgressStatus `json:"status"`
}

type ResumeProgress struct {
	Completed     int     `json:"completed"`
	TotalEpisodes int     `json:"total_episodes"`
	Percent       float64 `json:"percent"`
}

type ResumeResponse struct {
	Post        ResumePost     `json:"post"`
	Episode     ResumeEpisode  `json:"episode"`
	Progress    ResumeProgress `json:"progress"`
	LastUpdated time.Time      `json:"last_updated"`
}
