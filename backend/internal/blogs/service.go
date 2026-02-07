package blogs

import (
	"context"
	"database/sql"
	"errors"
	"fmt"
	"strings"
)

type Service struct {
	repo *Repository
}

var ErrBlogNotFound = errors.New("blog not found")
var ErrUnauthorized = errors.New("unauthorized")
var ErrInvalidInput = errors.New("invalid input")

func NewService(repo *Repository) *Service {
	return &Service{repo: repo}
}

func (s *Service) CreateBlog(ctx context.Context, ownerID int, req CreateBlogRequest) (*Blog, error) {
	title := strings.TrimSpace(req.Title)
	content := strings.TrimSpace(req.Content)
	if title == "" || content == "" {
		return nil, fmt.Errorf("%w: title and content are required", ErrInvalidInput)
	}

	baseSlug := slugify(title)
	slug, err := s.ensureUniqueSlug(ctx, baseSlug, 0)
	if err != nil {
		return nil, err
	}

	blog := &Blog{
		OwnerUserID: ownerID,
		Title:       title,
		Slug:        slug,
		Content:     content,
		CoverURL:    strings.TrimSpace(req.CoverURL),
		Status:      "published",
	}

	links := normalizeLinks(req.Links)
	if err := validateLinks(links); err != nil {
		return nil, err
	}

	if err := s.repo.Create(ctx, blog); err != nil {
		return nil, err
	}
	if err := s.repo.ReplaceLinks(ctx, blog.ID, links); err != nil {
		return nil, err
	}
	blog.Links = mapLinksInput(links, blog.ID)
	return blog, nil
}

func (s *Service) UpdateBlog(ctx context.Context, userID, blogID int, req UpdateBlogRequest) (*Blog, error) {
	exists, err := s.repo.BlogExists(ctx, blogID)
	if err != nil {
		return nil, err
	}
	if !exists {
		return nil, ErrBlogNotFound
	}

	isOwner, err := s.repo.IsOwner(ctx, blogID, userID)
	if err != nil {
		return nil, err
	}
	if !isOwner {
		return nil, ErrUnauthorized
	}

	title := strings.TrimSpace(req.Title)
	content := strings.TrimSpace(req.Content)
	if title == "" || content == "" {
		return nil, fmt.Errorf("%w: title and content are required", ErrInvalidInput)
	}

	baseSlug := slugify(title)
	slug, err := s.ensureUniqueSlug(ctx, baseSlug, blogID)
	if err != nil {
		return nil, err
	}

	blog := &Blog{
		Title:    title,
		Slug:     slug,
		Content:  content,
		CoverURL: strings.TrimSpace(req.CoverURL),
		Status:   "published",
	}

	links := normalizeLinks(req.Links)
	if err := validateLinks(links); err != nil {
		return nil, err
	}

	if err := s.repo.Update(ctx, blogID, blog); err != nil {
		return nil, err
	}
	if err := s.repo.ReplaceLinks(ctx, blogID, links); err != nil {
		return nil, err
	}

	updated, err := s.repo.GetByID(ctx, blogID, userID)
	if err != nil {
		return nil, err
	}
	updated.Links, _ = s.repo.ListLinks(ctx, blogID)
	return updated, nil
}

func (s *Service) DeleteBlog(ctx context.Context, userID, blogID int) error {
	exists, err := s.repo.BlogExists(ctx, blogID)
	if err != nil {
		return err
	}
	if !exists {
		return ErrBlogNotFound
	}

	isOwner, err := s.repo.IsOwner(ctx, blogID, userID)
	if err != nil {
		return err
	}
	if !isOwner {
		return ErrUnauthorized
	}

	return s.repo.Delete(ctx, blogID)
}

func (s *Service) GetBlogs(ctx context.Context, limit, offset int, query string, ownerID int, userID int) ([]BlogSummary, error) {
	return s.repo.List(ctx, limit, offset, query, ownerID, userID)
}

func (s *Service) GetFollowingBlogs(ctx context.Context, userID, limit, offset int) ([]BlogSummary, error) {
	return s.repo.ListFollowing(ctx, userID, limit, offset)
}

func (s *Service) GetBlogDetail(ctx context.Context, blogID, userID int) (*Blog, error) {
	blog, err := s.repo.GetByID(ctx, blogID, userID)
	if err != nil {
		if errors.Is(err, sql.ErrNoRows) {
			return nil, ErrBlogNotFound
		}
		return nil, err
	}
	links, err := s.repo.ListLinks(ctx, blogID)
	if err != nil {
		return nil, err
	}
	blog.Links = links
	return blog, nil
}

func (s *Service) ToggleReaction(ctx context.Context, blogID, userID int, reactionType string) (Reactions, string, error) {
	if !isValidReaction(reactionType) {
		return Reactions{}, "", ErrInvalidInput
	}

	exists, err := s.repo.BlogExists(ctx, blogID)
	if err != nil {
		return Reactions{}, "", err
	}
	if !exists {
		return Reactions{}, "", ErrBlogNotFound
	}

	current, err := s.repo.GetReaction(ctx, blogID, userID)
	if err != nil {
		return Reactions{}, "", err
	}

	var userReaction string
	if current == reactionType {
		if err := s.repo.DeleteReaction(ctx, blogID, userID); err != nil {
			return Reactions{}, "", err
		}
		userReaction = ""
	} else {
		if err := s.repo.UpsertReaction(ctx, blogID, userID, reactionType); err != nil {
			return Reactions{}, "", err
		}
		userReaction = reactionType
	}

	counts, err := s.repo.GetReactionCounts(ctx, blogID)
	if err != nil {
		return Reactions{}, "", err
	}

	return counts, userReaction, nil
}

func isValidReaction(value string) bool {
	switch strings.TrimSpace(value) {
	case "helpful", "inspiring", "tried_it":
		return true
	default:
		return false
	}
}

func (s *Service) ensureUniqueSlug(ctx context.Context, base string, excludeID int) (string, error) {
	if base == "" {
		base = "blog"
	}
	slug := base
	for i := 1; ; i++ {
		exists, err := s.repo.SlugExists(ctx, slug, excludeID)
		if err != nil {
			return "", err
		}
		if !exists {
			return slug, nil
		}
		slug = fmt.Sprintf("%s-%d", base, i+1)
	}
}

func slugify(input string) string {
	lower := strings.ToLower(strings.TrimSpace(input))
	var b strings.Builder
	lastDash := false
	for _, r := range lower {
		switch {
		case r >= 'a' && r <= 'z':
			b.WriteRune(r)
			lastDash = false
		case r >= '0' && r <= '9':
			b.WriteRune(r)
			lastDash = false
		default:
			if !lastDash {
				b.WriteRune('-')
				lastDash = true
			}
		}
	}
	slug := strings.Trim(b.String(), "-")
	return slug
}

func normalizeLinks(links []BlogLinkInput) []BlogLinkInput {
	if len(links) == 0 {
		return nil
	}

	normalized := make([]BlogLinkInput, 0, len(links))
	for idx, link := range links {
		label := strings.TrimSpace(link.Label)
		url := strings.TrimSpace(link.URL)
		if label == "" && url == "" {
			continue
		}
		position := link.Position
		if position == 0 {
			position = idx
		}
		normalized = append(normalized, BlogLinkInput{
			Label:    label,
			URL:      url,
			Position: position,
		})
	}
	return normalized
}

func validateLinks(links []BlogLinkInput) error {
	for _, link := range links {
		if strings.TrimSpace(link.Label) == "" || strings.TrimSpace(link.URL) == "" {
			return fmt.Errorf("%w: each link needs a label and url", ErrInvalidInput)
		}
	}
	return nil
}

func mapLinksInput(links []BlogLinkInput, blogID int) []BlogLink {
	if len(links) == 0 {
		return nil
	}
	mapped := make([]BlogLink, 0, len(links))
	for _, link := range links {
		mapped = append(mapped, BlogLink{
			BlogID:   blogID,
			Label:    link.Label,
			URL:      link.URL,
			Position: link.Position,
		})
	}
	return mapped
}
