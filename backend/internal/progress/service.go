package progress

import "errors"

var (
	ErrPostNotFound    = errors.New("post not found")
	ErrEpisodeNotFound = errors.New("episode not found for post")
	ErrNotParticipant  = errors.New("user is not a participant")
	ErrInvalidStatus   = errors.New("invalid status")
)

type Service interface {
	JoinPost(postID, userID int) (JoinResponse, error)
	LeavePost(postID, userID int) error
	GetPostProgress(postID, userID int) (ProgressResponse, error)
	UpdateEpisodeProgress(postID, episodeID, userID int, status ProgressStatus) error
	GetResume(userID int) (*ResumeResponse, error)
}

type progressService struct {
	repo Repository
}

func NewService(repo Repository) Service {
	return &progressService{repo: repo}
}

func (s *progressService) JoinPost(postID, userID int) (JoinResponse, error) {
	exists, err := s.repo.PostExists(postID)
	if err != nil {
		return JoinResponse{}, err
	}
	if !exists {
		return JoinResponse{}, ErrPostNotFound
	}

	if joinedAt, ok, err := s.repo.GetParticipantJoinedAt(postID, userID); err != nil {
		return JoinResponse{}, err
	} else if ok {
		return JoinResponse{PostID: postID, UserID: userID, JoinedAt: joinedAt}, nil
	}

	joinedAt, err := s.repo.JoinPost(postID, userID)
	if err != nil {
		return JoinResponse{}, err
	}
	return JoinResponse{PostID: postID, UserID: userID, JoinedAt: joinedAt}, nil
}

func (s *progressService) LeavePost(postID, userID int) error {
	exists, err := s.repo.PostExists(postID)
	if err != nil {
		return err
	}
	if !exists {
		return ErrPostNotFound
	}
	return s.repo.LeavePost(postID, userID)
}

func (s *progressService) GetPostProgress(postID, userID int) (ProgressResponse, error) {
	exists, err := s.repo.PostExists(postID)
	if err != nil {
		return ProgressResponse{}, err
	}
	if !exists {
		return ProgressResponse{}, ErrPostNotFound
	}

	totalEpisodes, err := s.repo.GetTotalEpisodes(postID)
	if err != nil {
		return ProgressResponse{}, err
	}

	participants, err := s.repo.GetParticipantsProgress(postID)
	if err != nil {
		return ProgressResponse{}, err
	}

	for i := range participants {
		participants[i].TotalEpisodes = totalEpisodes
		participants[i].Percent = percent(participants[i].Completed, totalEpisodes)
	}

	myProgress := MyProgress{Joined: false, TotalEpisodes: totalEpisodes}
	isParticipant, err := s.repo.IsParticipant(postID, userID)
	if err != nil {
		return ProgressResponse{}, err
	}
	if isParticipant {
		myProgress.Joined = true
		myProgressCounts, err := s.repo.GetMyProgress(postID, userID)
		if err != nil {
			return ProgressResponse{}, err
		}
		myProgress.Completed = myProgressCounts.Completed
		myProgress.InProgress = myProgressCounts.InProgress
		myProgress.NotStarted = totalEpisodes - myProgress.Completed - myProgress.InProgress
		if myProgress.NotStarted < 0 {
			myProgress.NotStarted = 0
		}
		myProgress.Percent = percent(myProgress.Completed, totalEpisodes)

		statuses, err := s.repo.GetEpisodeStatuses(postID, userID)
		if err != nil {
			return ProgressResponse{}, err
		}
		myProgress.EpisodeStatuses = statuses
	}

	return ProgressResponse{
		PostID:        postID,
		TotalEpisodes: totalEpisodes,
		Participants:  participants,
		Me:            myProgress,
	}, nil
}

func (s *progressService) UpdateEpisodeProgress(postID, episodeID, userID int, status ProgressStatus) error {
	if !isValidStatus(status) {
		return ErrInvalidStatus
	}
	exists, err := s.repo.PostExists(postID)
	if err != nil {
		return err
	}
	if !exists {
		return ErrPostNotFound
	}
	episodeExists, err := s.repo.EpisodeBelongsToPost(postID, episodeID)
	if err != nil {
		return err
	}
	if !episodeExists {
		return ErrEpisodeNotFound
	}
	isParticipant, err := s.repo.IsParticipant(postID, userID)
	if err != nil {
		return err
	}
	if !isParticipant {
		return ErrNotParticipant
	}
	return s.repo.UpsertProgress(postID, episodeID, userID, status)
}

func (s *progressService) GetResume(userID int) (*ResumeResponse, error) {
	post, lastUpdated, ok, err := s.repo.GetResumePost(userID)
	if err != nil {
		return nil, err
	}
	if !ok {
		return nil, nil
	}

	episode, ok, err := s.repo.GetResumeEpisode(post.ID, userID)
	if err != nil {
		return nil, err
	}
	if !ok {
		return nil, nil
	}

	totalEpisodes, err := s.repo.GetTotalEpisodes(post.ID)
	if err != nil {
		return nil, err
	}
	myProgress, err := s.repo.GetMyProgress(post.ID, userID)
	if err != nil {
		return nil, err
	}
	if totalEpisodes > 0 && myProgress.Completed >= totalEpisodes {
		return nil, nil
	}

	progress := ResumeProgress{
		Completed:     myProgress.Completed,
		TotalEpisodes: totalEpisodes,
		Percent:       percent(myProgress.Completed, totalEpisodes),
	}

	return &ResumeResponse{
		Post:        post,
		Episode:     episode,
		Progress:    progress,
		LastUpdated: lastUpdated,
	}, nil
}

func isValidStatus(status ProgressStatus) bool {
	switch status {
	case StatusNotStarted, StatusInProgress, StatusDone:
		return true
	default:
		return false
	}
}

func percent(done, total int) float64 {
	if total == 0 {
		return 0
	}
	return float64(done) / float64(total) * 100
}
