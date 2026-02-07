package collections

import (
	"context"
	"database/sql"
	"errors"
	"strconv"
	"strings"
)

var (
	ErrCollectionNotFound = errors.New("collection not found")
	ErrUnauthorized       = errors.New("not allowed")
	ErrInvalidInput       = errors.New("invalid input")
	ErrInvalidItem        = errors.New("invalid collection item")
)

type Service struct {
	repo *Repository
}

func NewService(repo *Repository) *Service {
	return &Service{repo: repo}
}

func (s *Service) ListCollections(ctx context.Context, ownerID, limit, offset int) ([]CollectionSummary, error) {
	if limit <= 0 {
		limit = 20
	}
	if offset < 0 {
		offset = 0
	}
	return s.repo.List(ctx, ownerID, limit, offset)
}

func (s *Service) GetCollection(ctx context.Context, collectionID int) (*Collection, error) {
	summary, err := s.repo.GetByID(ctx, collectionID)
	if err != nil {
		if errors.Is(err, sql.ErrNoRows) {
			return nil, ErrCollectionNotFound
		}
		return nil, err
	}

	items, err := s.repo.ListItems(ctx, collectionID)
	if err != nil {
		return nil, err
	}

	filtered := items[:0]
	for _, item := range items {
		if strings.TrimSpace(item.Title) == "" {
			continue
		}
		filtered = append(filtered, item)
	}

	return &Collection{
		CollectionSummary: *summary,
		Items:             filtered,
	}, nil
}

func (s *Service) CreateCollection(ctx context.Context, ownerID int, req CreateCollectionRequest) (*Collection, error) {
	if strings.TrimSpace(req.Title) == "" {
		return nil, ErrInvalidInput
	}

	items, err := s.normalizeItems(ctx, req.Items)
	if err != nil {
		return nil, err
	}

	id, err := s.repo.Create(ctx, ownerID, &req)
	if err != nil {
		return nil, err
	}

	if err := s.repo.ReplaceItems(ctx, id, items); err != nil {
		return nil, err
	}

	return s.GetCollection(ctx, id)
}

func (s *Service) UpdateCollection(ctx context.Context, collectionID, userID int, req UpdateCollectionRequest) (*Collection, error) {
	if strings.TrimSpace(req.Title) == "" {
		return nil, ErrInvalidInput
	}

	if _, err := s.repo.GetByID(ctx, collectionID); err != nil {
		if errors.Is(err, sql.ErrNoRows) {
			return nil, ErrCollectionNotFound
		}
		return nil, err
	}

	isOwner, err := s.repo.IsOwner(ctx, collectionID, userID)
	if err != nil {
		return nil, err
	}
	if !isOwner {
		return nil, ErrUnauthorized
	}

	items, err := s.normalizeItems(ctx, req.Items)
	if err != nil {
		return nil, err
	}

	if err := s.repo.Update(ctx, collectionID, &req); err != nil {
		return nil, err
	}

	if err := s.repo.ReplaceItems(ctx, collectionID, items); err != nil {
		return nil, err
	}

	return s.GetCollection(ctx, collectionID)
}

func (s *Service) DeleteCollection(ctx context.Context, collectionID, userID int) error {
	if _, err := s.repo.GetByID(ctx, collectionID); err != nil {
		if errors.Is(err, sql.ErrNoRows) {
			return ErrCollectionNotFound
		}
		return err
	}

	isOwner, err := s.repo.IsOwner(ctx, collectionID, userID)
	if err != nil {
		return err
	}
	if !isOwner {
		return ErrUnauthorized
	}
	return s.repo.Delete(ctx, collectionID)
}

func (s *Service) normalizeItems(ctx context.Context, input []CollectionItemInput) ([]CollectionItemInput, error) {
	if len(input) == 0 {
		return nil, ErrInvalidInput
	}
	if len(input) > 50 {
		return nil, ErrInvalidInput
	}

	normalized := make([]CollectionItemInput, 0, len(input))
	seen := make(map[string]struct{})

	for idx, item := range input {
		contentType := strings.TrimSpace(strings.ToLower(item.ContentType))
		if contentType == "" || item.ContentID <= 0 {
			return nil, ErrInvalidItem
		}

		key := contentType + ":" + strconv.Itoa(item.ContentID)
		if _, exists := seen[key]; exists {
			continue
		}
		seen[key] = struct{}{}

		exists, err := s.itemExists(ctx, contentType, item.ContentID)
		if err != nil {
			return nil, err
		}
		if !exists {
			return nil, ErrInvalidItem
		}

		normalized = append(normalized, CollectionItemInput{
			ContentType: contentType,
			ContentID:   item.ContentID,
			Position:    idx,
		})
	}

	return normalized, nil
}

func (s *Service) itemExists(ctx context.Context, contentType string, contentID int) (bool, error) {
	switch contentType {
	case "race":
		return s.repo.RaceExists(ctx, contentID)
	case "blog":
		return s.repo.BlogExists(ctx, contentID)
	case "code":
		return s.repo.CodeEntryExists(ctx, contentID)
	default:
		return false, ErrInvalidItem
	}
}
