package code

import (
	"context"
	"database/sql"
	"errors"
	"strings"
)

type Service struct {
	repo *Repository
}

var ErrEntryNotFound = errors.New("entry not found")
var ErrQuestionNotFound = errors.New("question not found")
var ErrUnauthorized = errors.New("unauthorized")
var ErrInvalidInput = errors.New("invalid input")

func NewService(repo *Repository) *Service {
	return &Service{repo: repo}
}

func (s *Service) CreateEntry(ctx context.Context, ownerID int, req CodeEntryRequest) (*CodeEntry, error) {
	entryType := normalizeEntryType(req.Type)
	if entryType == "" {
		return nil, ErrInvalidInput
	}
	title := strings.TrimSpace(req.Title)
	body := strings.TrimSpace(req.BodyHTML)
	if title == "" || body == "" {
		return nil, ErrInvalidInput
	}

	entry := &CodeEntry{
		OwnerUserID: ownerID,
		Type:        entryType,
		Title:       title,
		Summary:     strings.TrimSpace(req.Summary),
		BodyHTML:    req.BodyHTML,
	}

	tags := normalizeTags(req.Tags)
	blocks := normalizeBlocks(req.Blocks)
	if err := validateBlocks(blocks); err != nil {
		return nil, ErrInvalidInput
	}

	if err := s.repo.CreateEntry(ctx, entry); err != nil {
		return nil, err
	}
	if err := s.repo.ReplaceEntryBlocks(ctx, entry.ID, blocks); err != nil {
		return nil, err
	}
	if err := s.replaceEntryTags(ctx, entry.ID, tags); err != nil {
		return nil, err
	}

	entry.Tags = tags
	entry.Blocks = mapBlocksInput(blocks, entry.ID)
	return entry, nil
}

func (s *Service) UpdateEntry(ctx context.Context, userID, entryID int, req CodeEntryUpdateRequest) (*CodeEntry, error) {
	exists, err := s.repo.EntryExists(ctx, entryID)
	if err != nil {
		return nil, err
	}
	if !exists {
		return nil, ErrEntryNotFound
	}

	isOwner, err := s.repo.IsEntryOwner(ctx, entryID, userID)
	if err != nil {
		return nil, err
	}
	if !isOwner {
		return nil, ErrUnauthorized
	}

	entryType := normalizeEntryType(req.Type)
	if entryType == "" {
		return nil, ErrInvalidInput
	}
	title := strings.TrimSpace(req.Title)
	body := strings.TrimSpace(req.BodyHTML)
	if title == "" || body == "" {
		return nil, ErrInvalidInput
	}

	entry := &CodeEntry{
		Type:     entryType,
		Title:    title,
		Summary:  strings.TrimSpace(req.Summary),
		BodyHTML: req.BodyHTML,
	}

	tags := normalizeTags(req.Tags)
	blocks := normalizeBlocks(req.Blocks)
	if err := validateBlocks(blocks); err != nil {
		return nil, ErrInvalidInput
	}

	if err := s.repo.UpdateEntry(ctx, entryID, entry); err != nil {
		return nil, err
	}
	if err := s.repo.ReplaceEntryBlocks(ctx, entryID, blocks); err != nil {
		return nil, err
	}
	if err := s.replaceEntryTags(ctx, entryID, tags); err != nil {
		return nil, err
	}

	updated, err := s.repo.GetEntryByID(ctx, entryID, userID)
	if err != nil {
		return nil, err
	}
	updated.Tags, _ = s.repo.ListEntryTags(ctx, entryID)
	updated.Blocks, _ = s.repo.ListEntryBlocks(ctx, entryID)
	return updated, nil
}

func (s *Service) DeleteEntry(ctx context.Context, userID, entryID int) error {
	exists, err := s.repo.EntryExists(ctx, entryID)
	if err != nil {
		return err
	}
	if !exists {
		return ErrEntryNotFound
	}

	isOwner, err := s.repo.IsEntryOwner(ctx, entryID, userID)
	if err != nil {
		return err
	}
	if !isOwner {
		return ErrUnauthorized
	}

	return s.repo.DeleteEntry(ctx, entryID)
}

func (s *Service) GetEntryList(ctx context.Context, entryType EntryType, tag string, ownerID, limit, offset, userID int) ([]CodeEntrySummary, error) {
    entries, err := s.repo.ListEntries(ctx, entryType, tag, ownerID, limit, offset, userID)
	if err != nil {
		return nil, err
	}
	entryIDs := make([]int, 0, len(entries))
	for _, entry := range entries {
		entryIDs = append(entryIDs, entry.ID)
	}
	tagsMap, err := s.repo.ListEntryTagsByIDs(ctx, entryIDs)
	if err != nil {
		return nil, err
	}
	for i := range entries {
		entries[i].Tags = tagsMap[entries[i].ID]
	}
	return entries, nil
}

func (s *Service) GetEntryDetail(ctx context.Context, entryID, userID int) (*CodeEntry, error) {
	entry, err := s.repo.GetEntryByID(ctx, entryID, userID)
	if err != nil {
		if errors.Is(err, sql.ErrNoRows) {
			return nil, ErrEntryNotFound
		}
		return nil, err
	}
	entry.Tags, _ = s.repo.ListEntryTags(ctx, entryID)
	entry.Blocks, _ = s.repo.ListEntryBlocks(ctx, entryID)
	return entry, nil
}

func (s *Service) ToggleReaction(ctx context.Context, entryID, userID int, reactionType string) (Reactions, string, error) {
	if !isValidReaction(reactionType) {
		return Reactions{}, "", ErrInvalidInput
	}

	exists, err := s.repo.EntryExists(ctx, entryID)
	if err != nil {
		return Reactions{}, "", err
	}
	if !exists {
		return Reactions{}, "", ErrEntryNotFound
	}

	current, err := s.repo.GetReaction(ctx, entryID, userID)
	if err != nil {
		return Reactions{}, "", err
	}

	var userReaction string
	if current == reactionType {
		if err := s.repo.DeleteReaction(ctx, entryID, userID); err != nil {
			return Reactions{}, "", err
		}
		userReaction = ""
	} else {
		if err := s.repo.UpsertReaction(ctx, entryID, userID, reactionType); err != nil {
			return Reactions{}, "", err
		}
		userReaction = reactionType
	}

	counts, err := s.repo.GetReactionCounts(ctx, entryID)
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

func (s *Service) ToggleSave(ctx context.Context, entryID, userID int) (bool, error) {
	exists, err := s.repo.EntryExists(ctx, entryID)
	if err != nil {
		return false, err
	}
	if !exists {
		return false, ErrEntryNotFound
	}

	hasSave, err := s.repo.HasSave(ctx, entryID, userID)
	if err != nil {
		return false, err
	}

	if hasSave {
		if err := s.repo.RemoveSave(ctx, entryID, userID); err != nil {
			return false, err
		}
		return false, nil
	}

	if err := s.repo.AddSave(ctx, entryID, userID); err != nil {
		return false, err
	}
	return true, nil
}

func (s *Service) GetSavedEntries(ctx context.Context, userID, limit, offset int) ([]CodeEntrySummary, error) {
	entries, err := s.repo.ListSavedEntries(ctx, userID, limit, offset)
	if err != nil {
		return nil, err
	}
	entryIDs := make([]int, 0, len(entries))
	for _, entry := range entries {
		entryIDs = append(entryIDs, entry.ID)
	}
	tagsMap, err := s.repo.ListEntryTagsByIDs(ctx, entryIDs)
	if err != nil {
		return nil, err
	}
	for i := range entries {
		entries[i].Tags = tagsMap[entries[i].ID]
	}
	return entries, nil
}

func (s *Service) CreateQuestion(ctx context.Context, ownerID int, req CodeQuestionRequest) (*CodeQuestion, error) {
	title := strings.TrimSpace(req.Title)
	body := strings.TrimSpace(req.BodyHTML)
	if title == "" || body == "" {
		return nil, ErrInvalidInput
	}

	question := &CodeQuestion{
		OwnerUserID: ownerID,
		Title:       title,
		BodyHTML:    req.BodyHTML,
	}

	tags := normalizeTags(req.Tags)
	if err := s.repo.CreateQuestion(ctx, question); err != nil {
		return nil, err
	}
	if err := s.replaceQuestionTags(ctx, question.ID, tags); err != nil {
		return nil, err
	}

	question.Tags = tags
	return question, nil
}

func (s *Service) UpdateQuestion(ctx context.Context, userID, questionID int, req CodeQuestionUpdateRequest) (*CodeQuestion, error) {
	exists, err := s.repo.QuestionExists(ctx, questionID)
	if err != nil {
		return nil, err
	}
	if !exists {
		return nil, ErrQuestionNotFound
	}

	isOwner, err := s.repo.IsQuestionOwner(ctx, questionID, userID)
	if err != nil {
		return nil, err
	}
	if !isOwner {
		return nil, ErrUnauthorized
	}

	title := strings.TrimSpace(req.Title)
	body := strings.TrimSpace(req.BodyHTML)
	if title == "" || body == "" {
		return nil, ErrInvalidInput
	}

	question := &CodeQuestion{
		Title:    title,
		BodyHTML: req.BodyHTML,
	}

	tags := normalizeTags(req.Tags)
	if err := s.repo.UpdateQuestion(ctx, questionID, question); err != nil {
		return nil, err
	}
	if err := s.replaceQuestionTags(ctx, questionID, tags); err != nil {
		return nil, err
	}

	updated, err := s.repo.GetQuestionByID(ctx, questionID)
	if err != nil {
		return nil, err
	}
	updated.Tags, _ = s.repo.ListQuestionTags(ctx, questionID)
	return updated, nil
}

func (s *Service) DeleteQuestion(ctx context.Context, userID, questionID int) error {
	exists, err := s.repo.QuestionExists(ctx, questionID)
	if err != nil {
		return err
	}
	if !exists {
		return ErrQuestionNotFound
	}

	isOwner, err := s.repo.IsQuestionOwner(ctx, questionID, userID)
	if err != nil {
		return err
	}
	if !isOwner {
		return ErrUnauthorized
	}

	return s.repo.DeleteQuestion(ctx, questionID)
}

func (s *Service) ListQuestions(ctx context.Context, tag string, ownerID, limit, offset int) ([]CodeQuestion, error) {
    questions, err := s.repo.ListQuestions(ctx, tag, ownerID, limit, offset)
	if err != nil {
		return nil, err
	}
	questionIDs := make([]int, 0, len(questions))
	for _, question := range questions {
		questionIDs = append(questionIDs, question.ID)
	}
	tagsMap, err := s.repo.ListQuestionTagsByIDs(ctx, questionIDs)
	if err != nil {
		return nil, err
	}
	for i := range questions {
		questions[i].Tags = tagsMap[questions[i].ID]
	}
	return questions, nil
}

func (s *Service) GetQuestionDetail(ctx context.Context, questionID int) (*CodeQuestion, []CodeAnswer, error) {
	question, err := s.repo.GetQuestionByID(ctx, questionID)
	if err != nil {
		if errors.Is(err, sql.ErrNoRows) {
			return nil, nil, ErrQuestionNotFound
		}
		return nil, nil, err
	}
	question.Tags, _ = s.repo.ListQuestionTags(ctx, questionID)
	answers, err := s.repo.ListAnswers(ctx, questionID)
	if err != nil {
		return nil, nil, err
	}
	return question, answers, nil
}

func (s *Service) CreateAnswer(ctx context.Context, userID, questionID int, req CodeAnswerRequest) (*CodeAnswer, error) {
	exists, err := s.repo.QuestionExists(ctx, questionID)
	if err != nil {
		return nil, err
	}
	if !exists {
		return nil, ErrQuestionNotFound
	}

	body := strings.TrimSpace(req.BodyHTML)
	if body == "" {
		return nil, ErrInvalidInput
	}

	answer := &CodeAnswer{
		QuestionID:  questionID,
		OwnerUserID: userID,
		BodyHTML:    req.BodyHTML,
	}

	if err := s.repo.CreateAnswer(ctx, answer); err != nil {
		return nil, err
	}
	return answer, nil
}

func (s *Service) replaceEntryTags(ctx context.Context, entryID int, tags []string) error {
	ids, err := s.repo.UpsertTags(ctx, tags)
	if err != nil {
		return err
	}
	return s.repo.ReplaceEntryTags(ctx, entryID, ids)
}

func (s *Service) replaceQuestionTags(ctx context.Context, questionID int, tags []string) error {
	ids, err := s.repo.UpsertTags(ctx, tags)
	if err != nil {
		return err
	}
	return s.repo.ReplaceQuestionTags(ctx, questionID, ids)
}

func normalizeEntryType(input EntryType) EntryType {
	value := strings.TrimSpace(string(input))
	switch value {
	case string(EntryDebugDiary), string(EntryBuildLog), string(EntryCodeSnippet), string(EntryTechStack), string(EntryPeerReview):
		return EntryType(value)
	default:
		return ""
	}
}

func normalizeTags(tags []string) []string {
	seen := map[string]struct{}{}
	cleaned := []string{}
	for _, tag := range tags {
		label := strings.ToLower(strings.TrimSpace(tag))
		if label == "" {
			continue
		}
		if _, ok := seen[label]; ok {
			continue
		}
		seen[label] = struct{}{}
		cleaned = append(cleaned, label)
	}
	return cleaned
}

func normalizeBlocks(blocks []CodeBlockInput) []CodeBlockInput {
	cleaned := make([]CodeBlockInput, 0, len(blocks))
	for idx, block := range blocks {
		language := strings.TrimSpace(block.Language)
		codeText := strings.TrimSpace(block.CodeText)
		if language == "" && codeText == "" {
			continue
		}
		position := block.Position
		if position == 0 {
			position = idx
		}
		cleaned = append(cleaned, CodeBlockInput{
			Language: language,
			CodeText: codeText,
			Position: position,
		})
	}
	return cleaned
}

func validateBlocks(blocks []CodeBlockInput) error {
	for _, block := range blocks {
		if strings.TrimSpace(block.Language) == "" || strings.TrimSpace(block.CodeText) == "" {
			return ErrInvalidInput
		}
	}
	return nil
}

func mapBlocksInput(blocks []CodeBlockInput, entryID int) []CodeBlock {
	if len(blocks) == 0 {
		return nil
	}
	mapped := make([]CodeBlock, 0, len(blocks))
	for _, block := range blocks {
		mapped = append(mapped, CodeBlock{
			EntryID:  entryID,
			Language: block.Language,
			CodeText: block.CodeText,
			Position: block.Position,
		})
	}
	return mapped
}
