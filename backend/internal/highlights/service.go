package highlights

import (
	"context"
	"time"
)

type Service struct {
	repo *Repository
}

func NewService(repo *Repository) *Service {
	return &Service{repo: repo}
}

func (s *Service) GetWeeklyHighlights(ctx context.Context) (*WeeklyHighlights, error) {
	now := time.Now().UTC()
	since := now.AddDate(0, 0, -7)

	codeEntries, err := s.repo.ListCodeHighlights(ctx, since, 5)
	if err != nil {
		return nil, err
	}
	races, err := s.repo.ListRaceHighlights(ctx, since, 3)
	if err != nil {
		return nil, err
	}
	questions, err := s.repo.ListQuestionHighlights(ctx, since, 5)
	if err != nil {
		return nil, err
	}

	return &WeeklyHighlights{
		RangeStart:  since,
		RangeEnd:    now,
		CodeEntries: codeEntries,
		Races:       races,
		Questions:   questions,
	}, nil
}
