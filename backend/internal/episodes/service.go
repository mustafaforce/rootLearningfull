package episodes

import (
	"context"
	"errors"
)

type Service struct {
	repo *Repository
}

func NewService(repo *Repository) *Service {
	return &Service{repo: repo}
}

func (s *Service) BulkCreateEpisodes(ctx context.Context, userID, postID int, req CreateEpisodesRequest) error {
	// Check ownership
	isOwner, err := s.repo.IsOwner(ctx, postID, userID)
	if err != nil {
		return err
	}
	if !isOwner {
		return errors.New("unauthorized: you do not own this post")
	}

	var episodes []Episode
	for _, item := range req.Episodes {
		episodes = append(episodes, Episode{
			Idx:             item.Idx,
			Title:           item.Title,
			EpisodeURL:      item.EpisodeURL,
			DurationSeconds: item.DurationSeconds,
		})
	}

	return s.repo.BulkInsert(ctx, postID, episodes)
}

func (s *Service) GetEpisodes(ctx context.Context, postID int) ([]Episode, error) {
	return s.repo.ListByPostID(ctx, postID)
}
