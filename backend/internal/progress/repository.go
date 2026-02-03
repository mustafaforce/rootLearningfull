package progress

import (
	"database/sql"
	"time"

	"root-learning-backend/internal/database"
)

type Repository interface {
	PostExists(postID int) (bool, error)
	EpisodeBelongsToPost(postID, episodeID int) (bool, error)
	GetParticipantJoinedAt(postID, userID int) (time.Time, bool, error)
	JoinPost(postID, userID int) (time.Time, error)
	LeavePost(postID, userID int) error
	IsParticipant(postID, userID int) (bool, error)
	UpsertProgress(postID, episodeID, userID int, status ProgressStatus) error
	GetTotalEpisodes(postID int) (int, error)
	GetParticipantsProgress(postID int) ([]Participant, error)
	GetMyProgress(postID, userID int) (MyProgress, error)
	GetEpisodeStatuses(postID, userID int) (map[int]ProgressStatus, error)
	GetResumePost(userID int) (ResumePost, time.Time, bool, error)
	GetResumeEpisode(postID, userID int) (ResumeEpisode, bool, error)
}

type mysqlRepository struct {
	db *sql.DB
}

func NewRepository() Repository {
	return &mysqlRepository{db: database.DB}
}

func (r *mysqlRepository) PostExists(postID int) (bool, error) {
	var id int
	err := r.db.QueryRow("SELECT id FROM learning_posts WHERE id = ?", postID).Scan(&id)
	if err == sql.ErrNoRows {
		return false, nil
	}
	return err == nil, err
}

func (r *mysqlRepository) EpisodeBelongsToPost(postID, episodeID int) (bool, error) {
	var id int
	err := r.db.QueryRow("SELECT id FROM episodes WHERE id = ? AND post_id = ?", episodeID, postID).Scan(&id)
	if err == sql.ErrNoRows {
		return false, nil
	}
	return err == nil, err
}

func (r *mysqlRepository) GetParticipantJoinedAt(postID, userID int) (time.Time, bool, error) {
	var joinedAt time.Time
	err := r.db.QueryRow("SELECT joined_at FROM post_participants WHERE post_id = ? AND user_id = ?", postID, userID).Scan(&joinedAt)
	if err == sql.ErrNoRows {
		return time.Time{}, false, nil
	}
	if err != nil {
		return time.Time{}, false, err
	}
	return joinedAt, true, nil
}

func (r *mysqlRepository) JoinPost(postID, userID int) (time.Time, error) {
	_, err := r.db.Exec(
		"INSERT INTO post_participants (post_id, user_id, joined_at) VALUES (?, ?, NOW()) ON DUPLICATE KEY UPDATE joined_at = joined_at",
		postID,
		userID,
	)
	if err != nil {
		return time.Time{}, err
	}
	var joinedAt time.Time
	if err := r.db.QueryRow("SELECT joined_at FROM post_participants WHERE post_id = ? AND user_id = ?", postID, userID).Scan(&joinedAt); err != nil {
		return time.Time{}, err
	}
	return joinedAt, nil
}

func (r *mysqlRepository) LeavePost(postID, userID int) error {
	tx, err := r.db.Begin()
	if err != nil {
		return err
	}
	defer tx.Rollback()

	if _, err := tx.Exec("DELETE FROM episode_progress WHERE post_id = ? AND user_id = ?", postID, userID); err != nil {
		return err
	}
	if _, err := tx.Exec("DELETE FROM post_participants WHERE post_id = ? AND user_id = ?", postID, userID); err != nil {
		return err
	}
	return tx.Commit()
}

func (r *mysqlRepository) IsParticipant(postID, userID int) (bool, error) {
	var id int
	err := r.db.QueryRow("SELECT id FROM post_participants WHERE post_id = ? AND user_id = ?", postID, userID).Scan(&id)
	if err == sql.ErrNoRows {
		return false, nil
	}
	return err == nil, err
}

func (r *mysqlRepository) UpsertProgress(postID, episodeID, userID int, status ProgressStatus) error {
	var completedAt interface{}
	if status == StatusDone {
		completedAt = time.Now()
	} else {
		completedAt = nil
	}

	query := `
		INSERT INTO episode_progress (post_id, episode_id, user_id, status, completed_at, updated_at)
		VALUES (?, ?, ?, ?, ?, NOW())
		ON DUPLICATE KEY UPDATE
			status = VALUES(status),
			completed_at = VALUES(completed_at),
			updated_at = NOW()
	`
	_, err := r.db.Exec(query, postID, episodeID, userID, status, completedAt)
	return err
}

func (r *mysqlRepository) GetTotalEpisodes(postID int) (int, error) {
	var total int
	err := r.db.QueryRow("SELECT COUNT(*) FROM episodes WHERE post_id = ?", postID).Scan(&total)
	return total, err
}

func (r *mysqlRepository) GetParticipantsProgress(postID int) ([]Participant, error) {
	query := `
		SELECT u.id, u.name, u.avatar_url, pp.joined_at,
			COALESCE(SUM(CASE WHEN ep.status = 'done' THEN 1 ELSE 0 END), 0) AS completed
		FROM post_participants pp
		JOIN users u ON u.id = pp.user_id
		LEFT JOIN episode_progress ep
			ON ep.post_id = pp.post_id AND ep.user_id = pp.user_id
		WHERE pp.post_id = ?
		GROUP BY u.id, u.name, u.avatar_url, pp.joined_at
		ORDER BY completed DESC, pp.joined_at ASC
	`
	rows, err := r.db.Query(query, postID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var participants []Participant
	for rows.Next() {
		var p Participant
		if err := rows.Scan(&p.UserID, &p.Name, &p.AvatarURL, &p.JoinedAt, &p.Completed); err != nil {
			return nil, err
		}
		participants = append(participants, p)
	}
	return participants, nil
}

func (r *mysqlRepository) GetMyProgress(postID, userID int) (MyProgress, error) {
	query := `
		SELECT
			COALESCE(SUM(CASE WHEN status = 'done' THEN 1 ELSE 0 END), 0) AS completed,
			COALESCE(SUM(CASE WHEN status = 'in_progress' THEN 1 ELSE 0 END), 0) AS in_progress
		FROM episode_progress
		WHERE post_id = ? AND user_id = ?
	`
	var progress MyProgress
	if err := r.db.QueryRow(query, postID, userID).Scan(&progress.Completed, &progress.InProgress); err != nil {
		return MyProgress{}, err
	}
	return progress, nil
}
func (r *mysqlRepository) GetEpisodeStatuses(postID, userID int) (map[int]ProgressStatus, error) {
	query := `SELECT episode_id, status FROM episode_progress WHERE post_id = ? AND user_id = ?`
	rows, err := r.db.Query(query, postID, userID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	statuses := make(map[int]ProgressStatus)
	for rows.Next() {
		var epID int
		var status ProgressStatus
		if err := rows.Scan(&epID, &status); err != nil {
			return nil, err
		}
		statuses[epID] = status
	}
	return statuses, nil
}

func (r *mysqlRepository) GetResumePost(userID int) (ResumePost, time.Time, bool, error) {
	var post ResumePost
	var lastUpdated time.Time
	var coverURL sql.NullString
	var avatarURL sql.NullString

	query := `
		SELECT lp.id, lp.owner_user_id, u.name, u.avatar_url, lp.title, lp.cover_url,
			COALESCE(lp.category, '') AS category, ep.updated_at
		FROM episode_progress ep
		JOIN learning_posts lp ON lp.id = ep.post_id
		JOIN users u ON u.id = lp.owner_user_id
		WHERE ep.user_id = ?
		ORDER BY ep.updated_at DESC
		LIMIT 1
	`

	err := r.db.QueryRow(query, userID).Scan(&post.ID, &post.OwnerUserID, &post.OwnerName, &avatarURL, &post.Title, &coverURL, &post.Category, &lastUpdated)
	if err == nil {
		if avatarURL.Valid {
			post.OwnerAvatarURL = &avatarURL.String
		}
		if coverURL.Valid {
			post.CoverURL = &coverURL.String
		}
		return post, lastUpdated, true, nil
	}
	if err != sql.ErrNoRows {
		return ResumePost{}, time.Time{}, false, err
	}

	query = `
		SELECT lp.id, lp.owner_user_id, u.name, u.avatar_url, lp.title, lp.cover_url,
			COALESCE(lp.category, '') AS category, pp.joined_at
		FROM post_participants pp
		JOIN learning_posts lp ON lp.id = pp.post_id
		JOIN users u ON u.id = lp.owner_user_id
		WHERE pp.user_id = ?
		ORDER BY pp.joined_at DESC
		LIMIT 1
	`

	err = r.db.QueryRow(query, userID).Scan(&post.ID, &post.OwnerUserID, &post.OwnerName, &avatarURL, &post.Title, &coverURL, &post.Category, &lastUpdated)
	if err == sql.ErrNoRows {
		return ResumePost{}, time.Time{}, false, nil
	}
	if err != nil {
		return ResumePost{}, time.Time{}, false, err
	}
	if avatarURL.Valid {
		post.OwnerAvatarURL = &avatarURL.String
	}
	if coverURL.Valid {
		post.CoverURL = &coverURL.String
	}
	return post, lastUpdated, true, nil
}

func (r *mysqlRepository) GetResumeEpisode(postID, userID int) (ResumeEpisode, bool, error) {
	var episode ResumeEpisode
	var episodeURL sql.NullString
	var status ProgressStatus

	query := `
		SELECT e.id, e.idx, e.title, e.episode_url, COALESCE(ep.status, 'not_started') AS status
		FROM episodes e
		LEFT JOIN episode_progress ep
			ON ep.episode_id = e.id AND ep.user_id = ?
		WHERE e.post_id = ? AND COALESCE(ep.status, 'not_started') != 'done'
		ORDER BY e.idx ASC
		LIMIT 1
	`

	err := r.db.QueryRow(query, userID, postID).Scan(&episode.ID, &episode.Idx, &episode.Title, &episodeURL, &status)
	if err != nil && err != sql.ErrNoRows {
		return ResumeEpisode{}, false, err
	}
	if err == sql.ErrNoRows {
		query = `
			SELECT e.id, e.idx, e.title, e.episode_url, COALESCE(ep.status, 'done') AS status
			FROM episodes e
			LEFT JOIN episode_progress ep
				ON ep.episode_id = e.id AND ep.user_id = ?
			WHERE e.post_id = ?
			ORDER BY e.idx DESC
			LIMIT 1
		`
		err = r.db.QueryRow(query, userID, postID).Scan(&episode.ID, &episode.Idx, &episode.Title, &episodeURL, &status)
		if err == sql.ErrNoRows {
			return ResumeEpisode{}, false, nil
		}
		if err != nil {
			return ResumeEpisode{}, false, err
		}
	}

	episode.Status = status
	if episodeURL.Valid {
		episode.EpisodeURL = &episodeURL.String
	}
	return episode, true, nil
}
