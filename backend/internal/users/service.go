package users

import (
	"context"
	"errors"
)

type Service struct {
	repo *Repository
}

var ErrSelfFollow = errors.New("cannot follow yourself")

func NewService(repo *Repository) *Service {
	return &Service{repo: repo}
}

func (s *Service) GetProfile(ctx context.Context, id int) (*UserProfile, error) {
	return s.GetProfileForViewer(ctx, id, id)
}

func (s *Service) GetProfileForViewer(ctx context.Context, id int, viewerID int) (*UserProfile, error) {
	user, err := s.repo.GetByID(ctx, id)
	if err != nil {
		return nil, err
	}

	links, err := s.repo.GetLinks(ctx, id)
	if err != nil {
		return nil, err
	}

	followers, following, err := s.repo.GetFollowerCounts(ctx, id)
	if err != nil {
		return nil, err
	}

	races, err := s.repo.GetSharedRaces(ctx, id, 3)
	if err != nil {
		return nil, err
	}
	user.Links = links
	user.FollowersCount = followers
	user.FollowingCount = following
	user.SharedRaces = races

	if viewerID != 0 && viewerID != id {
		isFollowing, err := s.repo.IsFollowing(ctx, viewerID, id)
		if err != nil {
			return nil, err
		}
		user.IsFollowing = isFollowing
	}
	return user, nil
}

func (s *Service) CreateLink(ctx context.Context, userID int, req *CreateLinkRequest) (int, error) {
	return s.repo.CreateLink(ctx, userID, req)
}

func (s *Service) DeleteLink(ctx context.Context, userID int, linkID int) error {
	return s.repo.DeleteLink(ctx, userID, linkID)
}

func (s *Service) Follow(ctx context.Context, followerID, followingID int) error {
	if followerID == followingID {
		return ErrSelfFollow
	}
	return s.repo.Follow(ctx, followerID, followingID)
}

func (s *Service) Unfollow(ctx context.Context, followerID, followingID int) error {
	if followerID == followingID {
		return ErrSelfFollow
	}
	return s.repo.Unfollow(ctx, followerID, followingID)
}

func (s *Service) GetFollowers(ctx context.Context, userID, viewerID, limit, offset int) ([]FollowUser, error) {
	if limit <= 0 {
		limit = 20
	}
	if offset < 0 {
		offset = 0
	}
	return s.repo.GetFollowers(ctx, userID, viewerID, limit, offset)
}

func (s *Service) GetFollowing(ctx context.Context, userID, viewerID, limit, offset int) ([]FollowUser, error) {
	if limit <= 0 {
		limit = 20
	}
	if offset < 0 {
		offset = 0
	}
	return s.repo.GetFollowing(ctx, userID, viewerID, limit, offset)
}

func (s *Service) UpdateProfile(ctx context.Context, id int, req *UpdateProfileRequest) error {
	return s.repo.Update(ctx, id, req)
}

func (s *Service) SearchUsers(ctx context.Context, query string, limit, offset int) ([]UserSearchItem, error) {
	if limit <= 0 {
		limit = 20
	}
	if offset < 0 {
		offset = 0
	}
	return s.repo.SearchUsers(ctx, query, limit, offset)
}
