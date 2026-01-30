package posts

import (
	"context"
	"errors"
)

type Service struct {
	repo *Repository
}

var ErrPostNotFound = errors.New("post not found")

func NewService(repo *Repository) *Service {
	return &Service{repo: repo}
}

func (s *Service) CreatePost(ctx context.Context, ownerID int, req CreatePostRequest) (*Post, error) {
	post := &Post{
		OwnerUserID: ownerID,
		Title:       req.Title,
		Description: req.Description,
		SourceType:  req.SourceType,
		SourceURL:   req.SourceURL,
		CoverURL:    req.CoverURL,
		Visibility:  req.Visibility,
	}
	if post.Visibility == "" {
		post.Visibility = "public"
	}
	if post.SourceType == "" {
		post.SourceType = "other"
	}

	err := s.repo.Create(ctx, post)
	return post, err
}

func (s *Service) GetPosts(ctx context.Context, limit, offset int) ([]Post, error) {
	return s.repo.List(ctx, limit, offset)
}

func (s *Service) GetPostDetail(ctx context.Context, id int) (*Post, error) {
	return s.repo.GetByID(ctx, id)
}

func (s *Service) ToggleStar(ctx context.Context, postID, userID int) (bool, int, error) {
	exists, err := s.repo.PostExists(ctx, postID)
	if err != nil {
		return false, 0, err
	}
	if !exists {
		return false, 0, ErrPostNotFound
	}

	hasStar, err := s.repo.HasStar(ctx, postID, userID)
	if err != nil {
		return false, 0, err
	}

	if hasStar {
		if err := s.repo.RemoveStar(ctx, postID, userID); err != nil {
			return false, 0, err
		}
	} else {
		if err := s.repo.AddStar(ctx, postID, userID); err != nil {
			return false, 0, err
		}
	}

	starCount, err := s.repo.CountStars(ctx, postID)
	if err != nil {
		return !hasStar, 0, err
	}

	return !hasStar, starCount, nil
}
