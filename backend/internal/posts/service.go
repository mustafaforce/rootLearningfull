package posts

import (
	"context"
	"errors"
)

type Service struct {
	repo *Repository
}

var ErrPostNotFound = errors.New("post not found")
var ErrUnauthorized = errors.New("unauthorized")
var ErrAssetNotFound = errors.New("asset not found")

func NewService(repo *Repository) *Service {
	return &Service{repo: repo}
}

func (s *Service) CreatePost(ctx context.Context, ownerID int, req CreatePostRequest) (*Post, error) {
	post := &Post{
		OwnerUserID:  ownerID,
		Title:        req.Title,
		Description:  req.Description,
		SourceType:   req.SourceType,
		SourceURL:    req.SourceURL,
		CoverURL:     req.CoverURL,
		EpisodeCount: req.EpisodeCount,
		Category:     req.Category,
	}
	if post.SourceType == "" {
		post.SourceType = "other"
	}

	err := s.repo.Create(ctx, post)
	return post, err
}

func (s *Service) GetPosts(ctx context.Context, limit, offset int, query, category string, ownerID, userID int) ([]Post, error) {
	return s.repo.List(ctx, limit, offset, query, category, ownerID, userID)
}

func (s *Service) GetFollowingPosts(ctx context.Context, userID, limit, offset int, category string) ([]Post, error) {
	return s.repo.ListFollowing(ctx, userID, limit, offset, category)
}

func (s *Service) GetPostDetail(ctx context.Context, id int, userID int) (*Post, error) {
	return s.repo.GetByID(ctx, id, userID)
}

func (s *Service) UpdatePost(ctx context.Context, userID, postID int, req *UpdatePostRequest) (*Post, error) {
	exists, err := s.repo.PostExists(ctx, postID)
	if err != nil {
		return nil, err
	}
	if !exists {
		return nil, ErrPostNotFound
	}

	isOwner, err := s.repo.IsOwner(ctx, postID, userID)
	if err != nil {
		return nil, err
	}
	if !isOwner {
		return nil, ErrUnauthorized
	}

	if err := s.repo.Update(ctx, postID, req); err != nil {
		return nil, err
	}
	return s.repo.GetByID(ctx, postID, userID)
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

func (s *Service) ToggleSave(ctx context.Context, postID, userID int) (bool, error) {
	exists, err := s.repo.PostExists(ctx, postID)
	if err != nil {
		return false, err
	}
	if !exists {
		return false, ErrPostNotFound
	}

	hasSave, err := s.repo.HasSave(ctx, postID, userID)
	if err != nil {
		return false, err
	}

	if hasSave {
		if err := s.repo.RemoveSave(ctx, postID, userID); err != nil {
			return false, err
		}
		return false, nil
	}

	if err := s.repo.AddSave(ctx, postID, userID); err != nil {
		return false, err
	}
	return true, nil
}

func (s *Service) GetSavedPosts(ctx context.Context, userID, limit, offset int, query, category, sort string) ([]Post, error) {
	return s.repo.ListSaved(ctx, userID, limit, offset, query, category, sort)
}

func (s *Service) AddAsset(ctx context.Context, userID, postID int, asset *PostAsset) (*PostAsset, error) {
	exists, err := s.repo.PostExists(ctx, postID)
	if err != nil {
		return nil, err
	}
	if !exists {
		return nil, ErrPostNotFound
	}

	isOwner, err := s.repo.IsOwner(ctx, postID, userID)
	if err != nil {
		return nil, err
	}
	if !isOwner {
		return nil, ErrUnauthorized
	}

	asset.PostID = postID
	asset.OwnerUserID = userID
	if err := s.repo.CreateAsset(ctx, asset); err != nil {
		return nil, err
	}
	return asset, nil
}

func (s *Service) ListAssets(ctx context.Context, postID int) ([]PostAsset, error) {
	exists, err := s.repo.PostExists(ctx, postID)
	if err != nil {
		return nil, err
	}
	if !exists {
		return nil, ErrPostNotFound
	}
	return s.repo.ListAssets(ctx, postID)
}

func (s *Service) RemoveAsset(ctx context.Context, userID, postID, assetID int) error {
	exists, err := s.repo.PostExists(ctx, postID)
	if err != nil {
		return err
	}
	if !exists {
		return ErrPostNotFound
	}

	isOwner, err := s.repo.IsOwner(ctx, postID, userID)
	if err != nil {
		return err
	}
	if !isOwner {
		return ErrUnauthorized
	}

	removed, err := s.repo.DeleteAsset(ctx, postID, userID, assetID)
	if err != nil {
		return err
	}
	if !removed {
		return ErrAssetNotFound
	}
	return nil
}
