package highlights

import "time"

type CodeHighlight struct {
	ID             int       `json:"id"`
	Type           string    `json:"type"`
	Title          string    `json:"title"`
	OwnerName      string    `json:"owner_name"`
	OwnerAvatarURL *string   `json:"owner_avatar_url"`
	CreatedAt      time.Time `json:"created_at"`
}

type RaceHighlight struct {
	ID             int       `json:"id"`
	Title          string    `json:"title"`
	Category       string    `json:"category"`
	OwnerName      string    `json:"owner_name"`
	OwnerAvatarURL *string   `json:"owner_avatar_url"`
	StarCount      int       `json:"star_count"`
	CreatedAt      time.Time `json:"created_at"`
}

type QuestionHighlight struct {
	ID             int       `json:"id"`
	Title          string    `json:"title"`
	OwnerName      string    `json:"owner_name"`
	OwnerAvatarURL *string   `json:"owner_avatar_url"`
	AnswerCount    int       `json:"answer_count"`
	CreatedAt      time.Time `json:"created_at"`
}

type WeeklyHighlights struct {
	RangeStart  time.Time           `json:"range_start"`
	RangeEnd    time.Time           `json:"range_end"`
	CodeEntries []CodeHighlight     `json:"code_entries"`
	Races       []RaceHighlight     `json:"races"`
	Questions   []QuestionHighlight `json:"questions"`
}
