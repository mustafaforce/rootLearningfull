package comments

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

func (s *Service) CreateComment(ctx context.Context, comment *Comment) error {
	if comment.ParentCommentID != nil {
		parent, err := s.repo.GetByID(ctx, *comment.ParentCommentID)
		if err != nil {
			return errors.New("parent comment not found")
		}
		comment.PostID = parent.PostID
		comment.EpisodeID = parent.EpisodeID
	}
	return s.repo.Create(ctx, comment)
}

func (s *Service) GetCommentsTree(ctx context.Context, postID, episodeID int, currentUserID int, limit, offset int) ([]*CommentWithUser, error) {
	comments, err := s.repo.GetByEpisode(ctx, postID, episodeID, currentUserID, limit, offset)
	if err != nil {
		return nil, err
	}

	commentMap := make(map[int]*CommentWithUser)
	var rootComments []*CommentWithUser

	for _, c := range comments {
		commentMap[c.ID] = c
	}

	for _, c := range comments {
		if c.ParentCommentID == nil {
			rootComments = append(rootComments, c)
		} else {
			if parent, ok := commentMap[*c.ParentCommentID]; ok {
				parent.Replies = append(parent.Replies, c)
			} else {
				rootComments = append(rootComments, c)
			}
		}
	}

	return rootComments, nil
}

func (s *Service) ToggleVote(ctx context.Context, commentID, userID int) error {
	voted, err := s.repo.HasVoted(ctx, commentID, userID)
	if err != nil {
		return err
	}

	if voted {
		return s.repo.RemoveVote(ctx, commentID, userID)
	}
	return s.repo.AddVote(ctx, commentID, userID)
}

func (s *Service) DeleteComment(ctx context.Context, commentID, userID int) error {
	comment, err := s.repo.GetByID(ctx, commentID)
	if err != nil {
		return err
	}

	if comment.UserID != userID {
		return errors.New("unauthorized")
	}

	return s.repo.Delete(ctx, commentID)
}

func (s *Service) GetCommentByID(ctx context.Context, id int) (*Comment, error) {
	return s.repo.GetByID(ctx, id)
}
