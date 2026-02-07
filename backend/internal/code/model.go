package code

import "time"

type EntryType string

const (
	EntryDebugDiary  EntryType = "debug_diary"
	EntryBuildLog    EntryType = "build_log"
	EntryCodeSnippet EntryType = "code_snippet"
	EntryTechStack   EntryType = "tech_stack"
	EntryPeerReview  EntryType = "peer_review"
)

type CodeEntry struct {
	ID             int         `json:"id"`
	OwnerUserID    int         `json:"owner_user_id"`
	OwnerName      string      `json:"owner_name"`
	OwnerAvatarURL *string     `json:"owner_avatar_url"`
	Type           EntryType   `json:"type"`
	Title          string      `json:"title"`
	Summary        string      `json:"summary"`
	Excerpt        string      `json:"excerpt,omitempty"`
	BodyHTML       string      `json:"body_html"`
	Tags           []string    `json:"tags,omitempty"`
	Blocks         []CodeBlock `json:"blocks,omitempty"`
	Saved          bool        `json:"saved"`
	Reactions      Reactions   `json:"reactions"`
	UserReaction   string      `json:"user_reaction"`
	CreatedAt      time.Time   `json:"created_at"`
	UpdatedAt      time.Time   `json:"updated_at"`
}

type CodeEntrySummary struct {
	ID             int       `json:"id"`
	OwnerUserID    int       `json:"owner_user_id"`
	OwnerName      string    `json:"owner_name"`
	OwnerAvatarURL *string   `json:"owner_avatar_url"`
	Type           EntryType `json:"type"`
	Title          string    `json:"title"`
	Summary        string    `json:"summary"`
	Excerpt        string    `json:"excerpt"`
	Tags           []string  `json:"tags,omitempty"`
	Saved          bool      `json:"saved"`
	Reactions      Reactions `json:"reactions"`
	UserReaction   string    `json:"user_reaction"`
	CreatedAt      time.Time `json:"created_at"`
	UpdatedAt      time.Time `json:"updated_at"`
}

type Reactions struct {
	Helpful   int `json:"helpful"`
	Inspiring int `json:"inspiring"`
	TriedIt   int `json:"tried_it"`
}

type CodeBlock struct {
	ID       int    `json:"id"`
	EntryID  int    `json:"entry_id"`
	Language string `json:"language"`
	CodeText string `json:"code_text"`
	Position int    `json:"position"`
}

type CodeBlockInput struct {
	Language string `json:"language" binding:"required"`
	CodeText string `json:"code_text" binding:"required"`
	Position int    `json:"position"`
}

type CodeEntryRequest struct {
	Type     EntryType        `json:"type" binding:"required"`
	Title    string           `json:"title" binding:"required"`
	Summary  string           `json:"summary"`
	BodyHTML string           `json:"body_html" binding:"required"`
	Tags     []string         `json:"tags"`
	Blocks   []CodeBlockInput `json:"blocks"`
}

type CodeEntryUpdateRequest struct {
	Type     EntryType        `json:"type" binding:"required"`
	Title    string           `json:"title" binding:"required"`
	Summary  string           `json:"summary"`
	BodyHTML string           `json:"body_html" binding:"required"`
	Tags     []string         `json:"tags"`
	Blocks   []CodeBlockInput `json:"blocks"`
}

type CodeQuestion struct {
	ID             int       `json:"id"`
	OwnerUserID    int       `json:"owner_user_id"`
	OwnerName      string    `json:"owner_name"`
	OwnerAvatarURL *string   `json:"owner_avatar_url"`
	Title          string    `json:"title"`
	BodyHTML       string    `json:"body_html"`
	Tags           []string  `json:"tags,omitempty"`
	AnswerCount    int       `json:"answer_count"`
	CreatedAt      time.Time `json:"created_at"`
	UpdatedAt      time.Time `json:"updated_at"`
}

type CodeAnswer struct {
	ID             int       `json:"id"`
	QuestionID     int       `json:"question_id"`
	OwnerUserID    int       `json:"owner_user_id"`
	OwnerName      string    `json:"owner_name"`
	OwnerAvatarURL *string   `json:"owner_avatar_url"`
	BodyHTML       string    `json:"body_html"`
	CreatedAt      time.Time `json:"created_at"`
}

type CodeQuestionRequest struct {
	Title    string   `json:"title" binding:"required"`
	BodyHTML string   `json:"body_html" binding:"required"`
	Tags     []string `json:"tags"`
}

type CodeQuestionUpdateRequest struct {
	Title    string   `json:"title" binding:"required"`
	BodyHTML string   `json:"body_html" binding:"required"`
	Tags     []string `json:"tags"`
}

type CodeAnswerRequest struct {
	BodyHTML string `json:"body_html" binding:"required"`
}
