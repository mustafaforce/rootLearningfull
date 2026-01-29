package posts

import "context"

type Service struct {
	repo *Repository
}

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
