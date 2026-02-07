package notifications

import (
	"context"
	"regexp"
	"strings"
)

type Service struct {
	repo *Repository
}

var mentionPattern = regexp.MustCompile(`@([a-zA-Z0-9_]+)`)

func NewService(repo *Repository) *Service {
	return &Service{repo: repo}
}

func (s *Service) List(ctx context.Context, recipientID, limit, offset int) ([]NotificationItem, error) {
	if limit <= 0 {
		limit = 20
	}
	if offset < 0 {
		offset = 0
	}
	return s.repo.List(ctx, recipientID, limit, offset)
}

func (s *Service) CountUnread(ctx context.Context, recipientID int) (int, error) {
	return s.repo.CountUnread(ctx, recipientID)
}

func (s *Service) MarkRead(ctx context.Context, recipientID, notificationID int) error {
	return s.repo.MarkRead(ctx, recipientID, notificationID)
}

func (s *Service) MarkAllRead(ctx context.Context, recipientID int) error {
	return s.repo.MarkAllRead(ctx, recipientID)
}

func (s *Service) NotifyFollow(ctx context.Context, actorID, recipientID int) error {
	if actorID == 0 || recipientID == 0 || actorID == recipientID {
		return nil
	}
	notification := Notification{
		RecipientUserID: recipientID,
		ActorUserID:     actorID,
		Type:            TypeFollowed,
	}
	return s.repo.Create(ctx, &notification)
}

func (s *Service) NotifyPostStar(ctx context.Context, actorID, postID int) error {
	if actorID == 0 || postID == 0 {
		return nil
	}
	ownerID, err := s.repo.GetPostOwnerID(ctx, postID)
	if err != nil || ownerID == 0 || ownerID == actorID {
		return err
	}
	notification := Notification{
		RecipientUserID: ownerID,
		ActorUserID:     actorID,
		Type:            TypePostStarred,
		PostID:          &postID,
	}
	return s.repo.Create(ctx, &notification)
}

func (s *Service) NotifyComment(ctx context.Context, actorID, postID, episodeID, commentID int, parentCommentID *int) error {
	if actorID == 0 || postID == 0 || commentID == 0 {
		return nil
	}

	recipients := make(map[int]struct{})
	ownerID, err := s.repo.GetPostOwnerID(ctx, postID)
	if err != nil {
		return err
	}
	if ownerID != 0 {
		recipients[ownerID] = struct{}{}
	}

	participantIDs, err := s.repo.GetPostParticipantIDs(ctx, postID)
	if err != nil {
		return err
	}
	for _, id := range participantIDs {
		if id != 0 {
			recipients[id] = struct{}{}
		}
	}

	if parentCommentID != nil {
		parentAuthorID, err := s.repo.GetCommentAuthorID(ctx, *parentCommentID)
		if err != nil {
			return err
		}
		if parentAuthorID != 0 {
			recipients[parentAuthorID] = struct{}{}
		}
	}

	if len(recipients) == 0 {
		return nil
	}

	notifications := make([]Notification, 0, len(recipients))
	for id := range recipients {
		if id == actorID {
			continue
		}
		notifications = append(notifications, Notification{
			RecipientUserID: id,
			ActorUserID:     actorID,
			Type:            TypeCommented,
			PostID:          &postID,
			EpisodeID:       &episodeID,
			CommentID:       &commentID,
		})
	}

	return s.repo.CreateMany(ctx, notifications)
}

func (s *Service) NotifyMention(ctx context.Context, actorID, postID, episodeID, commentID int, rawBody string) error {
	if actorID == 0 || postID == 0 || commentID == 0 {
		return nil
	}

	recipients, err := s.resolveMentionRecipients(ctx, rawBody, actorID)
	if err != nil || len(recipients) == 0 {
		return err
	}

	notifications := make([]Notification, 0, len(recipients))
	for _, recipientID := range recipients {
		notifications = append(notifications, Notification{
			RecipientUserID: recipientID,
			ActorUserID:     actorID,
			Type:            TypeMentioned,
			PostID:          &postID,
			EpisodeID:       &episodeID,
			CommentID:       &commentID,
		})
	}
	return s.repo.CreateMany(ctx, notifications)
}

func (s *Service) NotifyMentionInBlog(ctx context.Context, actorID, blogID int, rawBody string) error {
	if actorID == 0 || blogID == 0 {
		return nil
	}
	recipients, err := s.resolveMentionRecipients(ctx, rawBody, actorID)
	if err != nil || len(recipients) == 0 {
		return err
	}
	notifications := make([]Notification, 0, len(recipients))
	for _, recipientID := range recipients {
		notifications = append(notifications, Notification{
			RecipientUserID: recipientID,
			ActorUserID:     actorID,
			Type:            TypeMentioned,
			BlogID:          &blogID,
		})
	}
	return s.repo.CreateMany(ctx, notifications)
}

func (s *Service) NotifyMentionInCodeEntry(ctx context.Context, actorID, entryID int, rawBody string) error {
	if actorID == 0 || entryID == 0 {
		return nil
	}
	recipients, err := s.resolveMentionRecipients(ctx, rawBody, actorID)
	if err != nil || len(recipients) == 0 {
		return err
	}
	notifications := make([]Notification, 0, len(recipients))
	for _, recipientID := range recipients {
		notifications = append(notifications, Notification{
			RecipientUserID: recipientID,
			ActorUserID:     actorID,
			Type:            TypeMentioned,
			CodeEntryID:     &entryID,
		})
	}
	return s.repo.CreateMany(ctx, notifications)
}

func (s *Service) NotifyMentionInCodeQuestion(ctx context.Context, actorID, questionID int, rawBody string) error {
	if actorID == 0 || questionID == 0 {
		return nil
	}
	recipients, err := s.resolveMentionRecipients(ctx, rawBody, actorID)
	if err != nil || len(recipients) == 0 {
		return err
	}
	notifications := make([]Notification, 0, len(recipients))
	for _, recipientID := range recipients {
		notifications = append(notifications, Notification{
			RecipientUserID: recipientID,
			ActorUserID:     actorID,
			Type:            TypeMentioned,
			QuestionID:      &questionID,
		})
	}
	return s.repo.CreateMany(ctx, notifications)
}

func (s *Service) resolveMentionRecipients(ctx context.Context, rawBody string, actorID int) ([]int, error) {
	matches := mentionPattern.FindAllStringSubmatch(rawBody, -1)
	if len(matches) == 0 {
		return []int{}, nil
	}

	seen := make(map[string]struct{})
	names := make([]string, 0, len(matches))
	for _, match := range matches {
		if len(match) < 2 {
			continue
		}
		name := strings.ToLower(strings.TrimSpace(match[1]))
		if name == "" {
			continue
		}
		if _, exists := seen[name]; exists {
			continue
		}
		seen[name] = struct{}{}
		names = append(names, name)
	}
	if len(names) == 0 {
		return []int{}, nil
	}

	userIDs, err := s.repo.GetUserIDsByNames(ctx, names)
	if err != nil {
		return nil, err
	}
	if len(userIDs) == 0 {
		return []int{}, nil
	}

	recipients := make([]int, 0, len(userIDs))
	for _, recipientID := range userIDs {
		if recipientID == actorID {
			continue
		}
		recipients = append(recipients, recipientID)
	}
	return recipients, nil
}
