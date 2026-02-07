package users

import "time"

type UserProfile struct {
	ID             int          `json:"id"`
	Name           string       `json:"name"`
	Email          string       `json:"email"`
	AvatarURL      *string      `json:"avatar_url"`
	CoverURL       *string      `json:"cover_url"`
	Bio            *string      `json:"bio"`
	WebsiteURL     *string      `json:"website_url"`
	TwitterURL     *string      `json:"twitter_url"`
	GithubURL      *string      `json:"github_url"`
	LinkedinURL    *string      `json:"linkedin_url"`
	Links          []UserLink   `json:"links"`
	FollowersCount int          `json:"followers_count"`
	FollowingCount int          `json:"following_count"`
	IsFollowing    bool         `json:"is_following"`
	SharedRaces    []SharedRace `json:"shared_races"`
	CreatedAt      time.Time    `json:"created_at"`
}

type UpdateProfileRequest struct {
	Name        string  `json:"name"`
	AvatarURL   *string `json:"avatar_url"`
	CoverURL    *string `json:"cover_url"`
	Bio         *string `json:"bio"`
	WebsiteURL  *string `json:"website_url"`
	TwitterURL  *string `json:"twitter_url"`
	GithubURL   *string `json:"github_url"`
	LinkedinURL *string `json:"linkedin_url"`
}

type SharedRace struct {
	ID           int       `json:"id"`
	Title        string    `json:"title"`
	Description  string    `json:"description"`
	EpisodeCount int       `json:"episode_count"`
	StarCount    int       `json:"star_count"`
	CreatedAt    time.Time `json:"created_at"`
}

type UserLink struct {
	ID    int    `json:"id"`
	Label string `json:"label"`
	URL   string `json:"url"`
}

type CreateLinkRequest struct {
	Label string `json:"label" binding:"required"`
	URL   string `json:"url" binding:"required"`
}

type FollowUser struct {
	ID          int     `json:"id"`
	Name        string  `json:"name"`
	AvatarURL   *string `json:"avatar_url"`
	IsFollowing bool    `json:"is_following"`
}

type FollowSuggestion struct {
	ID             int      `json:"id"`
	Name           string   `json:"name"`
	AvatarURL      *string  `json:"avatar_url"`
	SharedTags     []string `json:"shared_tags,omitempty"`
	Reason         string   `json:"reason"`
	SharedTagCount int      `json:"-"`
	ActivityCount  int      `json:"-"`
}

type UserSearchItem struct {
	ID        int     `json:"id"`
	Name      string  `json:"name"`
	Email     string  `json:"email"`
	AvatarURL *string `json:"avatar_url"`
}
