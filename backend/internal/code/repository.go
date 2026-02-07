package code

import (
	"context"
	"database/sql"
	"fmt"
	"root-learning-backend/internal/database"
	"strings"
)

type Repository struct {
	db *sql.DB
}

func NewRepository() *Repository {
	return &Repository{db: database.DB}
}

func (r *Repository) CreateEntry(ctx context.Context, entry *CodeEntry) error {
	query := `INSERT INTO code_entries (owner_user_id, type, title, summary, body_html)
			  VALUES (?, ?, ?, ?, ?)`
	result, err := r.db.ExecContext(ctx, query, entry.OwnerUserID, entry.Type, entry.Title, entry.Summary, entry.BodyHTML)
	if err != nil {
		return err
	}
	id, err := result.LastInsertId()
	if err != nil {
		return err
	}
	entry.ID = int(id)
	return nil
}

func (r *Repository) UpdateEntry(ctx context.Context, entryID int, entry *CodeEntry) error {
	query := `UPDATE code_entries
			  SET type = ?, title = ?, summary = ?, body_html = ?
			  WHERE id = ?`
	_, err := r.db.ExecContext(ctx, query, entry.Type, entry.Title, entry.Summary, entry.BodyHTML, entryID)
	return err
}

func (r *Repository) DeleteEntry(ctx context.Context, entryID int) error {
	_, err := r.db.ExecContext(ctx, "DELETE FROM code_entries WHERE id = ?", entryID)
	return err
}

func (r *Repository) EntryExists(ctx context.Context, entryID int) (bool, error) {
	var id int
	err := r.db.QueryRowContext(ctx, "SELECT id FROM code_entries WHERE id = ?", entryID).Scan(&id)
	if err == sql.ErrNoRows {
		return false, nil
	}
	return err == nil, err
}

func (r *Repository) IsEntryOwner(ctx context.Context, entryID, userID int) (bool, error) {
	var count int
	err := r.db.QueryRowContext(ctx, "SELECT COUNT(*) FROM code_entries WHERE id = ? AND owner_user_id = ?", entryID, userID).Scan(&count)
	return count > 0, err
}

func (r *Repository) GetEntryByID(ctx context.Context, entryID, userID int) (*CodeEntry, error) {
	query := `SELECT e.id, e.owner_user_id, u.name, u.avatar_url, e.type, e.title, COALESCE(e.summary, ''), e.body_html,
			  EXISTS(SELECT 1 FROM code_entry_saves ces WHERE ces.entry_id = e.id AND ces.user_id = ?) AS saved,
			  (SELECT COUNT(*) FROM code_entry_reactions cer WHERE cer.entry_id = e.id AND cer.reaction_type = 'helpful') AS helpful_count,
			  (SELECT COUNT(*) FROM code_entry_reactions cer WHERE cer.entry_id = e.id AND cer.reaction_type = 'inspiring') AS inspiring_count,
			  (SELECT COUNT(*) FROM code_entry_reactions cer WHERE cer.entry_id = e.id AND cer.reaction_type = 'tried_it') AS tried_it_count,
			  (SELECT cer.reaction_type FROM code_entry_reactions cer WHERE cer.entry_id = e.id AND cer.user_id = ? LIMIT 1) AS user_reaction,
			  e.created_at, e.updated_at
		  FROM code_entries e
		  JOIN users u ON u.id = e.owner_user_id
		  WHERE e.id = ?`
	row := r.db.QueryRowContext(ctx, query, userID, userID, entryID)

	var entry CodeEntry
	var userReaction sql.NullString
	err := row.Scan(&entry.ID, &entry.OwnerUserID, &entry.OwnerName, &entry.OwnerAvatarURL, &entry.Type, &entry.Title, &entry.Summary, &entry.BodyHTML, &entry.Saved, &entry.Reactions.Helpful, &entry.Reactions.Inspiring, &entry.Reactions.TriedIt, &userReaction, &entry.CreatedAt, &entry.UpdatedAt)
	if err != nil {
		return nil, err
	}
	entry.UserReaction = userReaction.String
	return &entry, nil
}

func (r *Repository) ListEntries(ctx context.Context, entryType EntryType, tag string, ownerID, limit, offset, userID int) ([]CodeEntrySummary, error) {
	baseQuery := `SELECT DISTINCT e.id, e.owner_user_id, u.name, u.avatar_url, e.type, e.title, COALESCE(e.summary, ''),
			  SUBSTRING(e.body_html, 1, 220) AS excerpt,
			  EXISTS(SELECT 1 FROM code_entry_saves ces WHERE ces.entry_id = e.id AND ces.user_id = ?) AS saved,
			  (SELECT COUNT(*) FROM code_entry_reactions cer WHERE cer.entry_id = e.id AND cer.reaction_type = 'helpful') AS helpful_count,
			  (SELECT COUNT(*) FROM code_entry_reactions cer WHERE cer.entry_id = e.id AND cer.reaction_type = 'inspiring') AS inspiring_count,
			  (SELECT COUNT(*) FROM code_entry_reactions cer WHERE cer.entry_id = e.id AND cer.reaction_type = 'tried_it') AS tried_it_count,
			  (SELECT cer.reaction_type FROM code_entry_reactions cer WHERE cer.entry_id = e.id AND cer.user_id = ? LIMIT 1) AS user_reaction,
			  e.created_at, e.updated_at
		  FROM code_entries e
		  JOIN users u ON u.id = e.owner_user_id`

	conditions := []string{}
	args := []interface{}{userID, userID}

	if strings.TrimSpace(string(entryType)) != "" {
		conditions = append(conditions, "e.type = ?")
		args = append(args, entryType)
	}

	normalizedTag := strings.TrimSpace(tag)
	if normalizedTag != "" {
		baseQuery += " JOIN code_entry_tags et ON et.entry_id = e.id JOIN code_tags t ON t.id = et.tag_id"
		conditions = append(conditions, "t.label = ?")
		args = append(args, normalizedTag)
	}

	if ownerID > 0 {
		conditions = append(conditions, "e.owner_user_id = ?")
		args = append(args, ownerID)
	}

	if len(conditions) > 0 {
		baseQuery += " WHERE " + strings.Join(conditions, " AND ")
	}

	baseQuery += " ORDER BY e.created_at DESC LIMIT ? OFFSET ?"
	args = append(args, limit, offset)

	rows, err := r.db.QueryContext(ctx, baseQuery, args...)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var entries []CodeEntrySummary
	for rows.Next() {
		var entry CodeEntrySummary
		var userReaction sql.NullString
		err := rows.Scan(&entry.ID, &entry.OwnerUserID, &entry.OwnerName, &entry.OwnerAvatarURL, &entry.Type, &entry.Title, &entry.Summary, &entry.Excerpt, &entry.Saved, &entry.Reactions.Helpful, &entry.Reactions.Inspiring, &entry.Reactions.TriedIt, &userReaction, &entry.CreatedAt, &entry.UpdatedAt)
		if err != nil {
			return nil, err
		}
		entry.UserReaction = userReaction.String
		entries = append(entries, entry)
	}
	return entries, nil
}

func (r *Repository) ListSavedEntries(ctx context.Context, userID, limit, offset int) ([]CodeEntrySummary, error) {
	query := `SELECT e.id, e.owner_user_id, u.name, u.avatar_url, e.type, e.title, COALESCE(e.summary, ''),
			  SUBSTRING(e.body_html, 1, 220) AS excerpt,
			  TRUE AS saved,
			  (SELECT COUNT(*) FROM code_entry_reactions cer WHERE cer.entry_id = e.id AND cer.reaction_type = 'helpful') AS helpful_count,
			  (SELECT COUNT(*) FROM code_entry_reactions cer WHERE cer.entry_id = e.id AND cer.reaction_type = 'inspiring') AS inspiring_count,
			  (SELECT COUNT(*) FROM code_entry_reactions cer WHERE cer.entry_id = e.id AND cer.reaction_type = 'tried_it') AS tried_it_count,
			  (SELECT cer.reaction_type FROM code_entry_reactions cer WHERE cer.entry_id = e.id AND cer.user_id = ? LIMIT 1) AS user_reaction,
			  e.created_at, e.updated_at
		  FROM code_entry_saves ces
		  JOIN code_entries e ON e.id = ces.entry_id
		  JOIN users u ON u.id = e.owner_user_id
		  WHERE ces.user_id = ?
		  ORDER BY ces.created_at DESC
		  LIMIT ? OFFSET ?`

	rows, err := r.db.QueryContext(ctx, query, userID, userID, limit, offset)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var entries []CodeEntrySummary
	for rows.Next() {
		var entry CodeEntrySummary
		var userReaction sql.NullString
		err := rows.Scan(&entry.ID, &entry.OwnerUserID, &entry.OwnerName, &entry.OwnerAvatarURL, &entry.Type, &entry.Title, &entry.Summary, &entry.Excerpt, &entry.Saved, &entry.Reactions.Helpful, &entry.Reactions.Inspiring, &entry.Reactions.TriedIt, &userReaction, &entry.CreatedAt, &entry.UpdatedAt)
		if err != nil {
			return nil, err
		}
		entry.UserReaction = userReaction.String
		entries = append(entries, entry)
	}
	return entries, nil
}

func (r *Repository) GetReaction(ctx context.Context, entryID, userID int) (string, error) {
	var reaction sql.NullString
	err := r.db.QueryRowContext(ctx, "SELECT reaction_type FROM code_entry_reactions WHERE entry_id = ? AND user_id = ?", entryID, userID).Scan(&reaction)
	if err == sql.ErrNoRows {
		return "", nil
	}
	if err != nil {
		return "", err
	}
	return reaction.String, nil
}

func (r *Repository) UpsertReaction(ctx context.Context, entryID, userID int, reactionType string) error {
	query := `INSERT INTO code_entry_reactions (entry_id, user_id, reaction_type)
			  VALUES (?, ?, ?)
			  ON DUPLICATE KEY UPDATE reaction_type = VALUES(reaction_type), updated_at = CURRENT_TIMESTAMP`
	_, err := r.db.ExecContext(ctx, query, entryID, userID, reactionType)
	return err
}

func (r *Repository) DeleteReaction(ctx context.Context, entryID, userID int) error {
	_, err := r.db.ExecContext(ctx, "DELETE FROM code_entry_reactions WHERE entry_id = ? AND user_id = ?", entryID, userID)
	return err
}

func (r *Repository) GetReactionCounts(ctx context.Context, entryID int) (Reactions, error) {
	query := `SELECT
			  COALESCE(SUM(CASE WHEN reaction_type = 'helpful' THEN 1 ELSE 0 END), 0) AS helpful_count,
			  COALESCE(SUM(CASE WHEN reaction_type = 'inspiring' THEN 1 ELSE 0 END), 0) AS inspiring_count,
			  COALESCE(SUM(CASE WHEN reaction_type = 'tried_it' THEN 1 ELSE 0 END), 0) AS tried_it_count
			  FROM code_entry_reactions
			  WHERE entry_id = ?`

	var counts Reactions
	err := r.db.QueryRowContext(ctx, query, entryID).Scan(&counts.Helpful, &counts.Inspiring, &counts.TriedIt)
	if err != nil {
		return Reactions{}, err
	}
	return counts, nil
}

func (r *Repository) HasSave(ctx context.Context, entryID, userID int) (bool, error) {
	var count int
	err := r.db.QueryRowContext(ctx, "SELECT COUNT(*) FROM code_entry_saves WHERE entry_id = ? AND user_id = ?", entryID, userID).Scan(&count)
	return count > 0, err
}

func (r *Repository) AddSave(ctx context.Context, entryID, userID int) error {
	query := `INSERT INTO code_entry_saves (entry_id, user_id) VALUES (?, ?)
			  ON DUPLICATE KEY UPDATE created_at = created_at`
	_, err := r.db.ExecContext(ctx, query, entryID, userID)
	return err
}

func (r *Repository) RemoveSave(ctx context.Context, entryID, userID int) error {
	_, err := r.db.ExecContext(ctx, "DELETE FROM code_entry_saves WHERE entry_id = ? AND user_id = ?", entryID, userID)
	return err
}

func (r *Repository) ReplaceEntryBlocks(ctx context.Context, entryID int, blocks []CodeBlockInput) error {
	tx, err := r.db.BeginTx(ctx, nil)
	if err != nil {
		return err
	}
	defer tx.Rollback()

	if _, err := tx.ExecContext(ctx, "DELETE FROM code_blocks WHERE entry_id = ?", entryID); err != nil {
		return err
	}

	if len(blocks) == 0 {
		return tx.Commit()
	}

	stmt, err := tx.PrepareContext(ctx, `INSERT INTO code_blocks (entry_id, language, code_text, position) VALUES (?, ?, ?, ?)`)
	if err != nil {
		return err
	}
	defer stmt.Close()

	for _, block := range blocks {
		if _, err := stmt.ExecContext(ctx, entryID, block.Language, block.CodeText, block.Position); err != nil {
			return err
		}
	}

	return tx.Commit()
}

func (r *Repository) ListEntryBlocks(ctx context.Context, entryID int) ([]CodeBlock, error) {
	query := `SELECT id, entry_id, language, code_text, position
			  FROM code_blocks
			  WHERE entry_id = ?
			  ORDER BY position ASC, id ASC`
	rows, err := r.db.QueryContext(ctx, query, entryID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var blocks []CodeBlock
	for rows.Next() {
		var block CodeBlock
		if err := rows.Scan(&block.ID, &block.EntryID, &block.Language, &block.CodeText, &block.Position); err != nil {
			return nil, err
		}
		blocks = append(blocks, block)
	}
	return blocks, nil
}

func (r *Repository) UpsertTags(ctx context.Context, labels []string) ([]int, error) {
	if len(labels) == 0 {
		return nil, nil
	}
	ids := make([]int, 0, len(labels))
	for _, label := range labels {
		var id int
		err := r.db.QueryRowContext(ctx, "SELECT id FROM code_tags WHERE label = ?", label).Scan(&id)
		if err == sql.ErrNoRows {
			res, err := r.db.ExecContext(ctx, "INSERT INTO code_tags (label) VALUES (?)", label)
			if err != nil {
				return nil, err
			}
			newID, err := res.LastInsertId()
			if err != nil {
				return nil, err
			}
			id = int(newID)
		} else if err != nil {
			return nil, err
		}
		ids = append(ids, id)
	}
	return ids, nil
}

func (r *Repository) ReplaceEntryTags(ctx context.Context, entryID int, tagIDs []int) error {
	tx, err := r.db.BeginTx(ctx, nil)
	if err != nil {
		return err
	}
	defer tx.Rollback()

	if _, err := tx.ExecContext(ctx, "DELETE FROM code_entry_tags WHERE entry_id = ?", entryID); err != nil {
		return err
	}

	if len(tagIDs) == 0 {
		return tx.Commit()
	}

	stmt, err := tx.PrepareContext(ctx, `INSERT INTO code_entry_tags (entry_id, tag_id) VALUES (?, ?)`)
	if err != nil {
		return err
	}
	defer stmt.Close()

	for _, tagID := range tagIDs {
		if _, err := stmt.ExecContext(ctx, entryID, tagID); err != nil {
			return err
		}
	}

	return tx.Commit()
}

func (r *Repository) ListEntryTags(ctx context.Context, entryID int) ([]string, error) {
	query := `SELECT t.label
			  FROM code_entry_tags et
			  JOIN code_tags t ON t.id = et.tag_id
			  WHERE et.entry_id = ?
			  ORDER BY t.label ASC`
	rows, err := r.db.QueryContext(ctx, query, entryID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var tags []string
	for rows.Next() {
		var label string
		if err := rows.Scan(&label); err != nil {
			return nil, err
		}
		tags = append(tags, label)
	}
	return tags, nil
}

func (r *Repository) ListEntryTagsByIDs(ctx context.Context, entryIDs []int) (map[int][]string, error) {
	result := make(map[int][]string)
	if len(entryIDs) == 0 {
		return result, nil
	}

	placeholders, args := buildInClause(entryIDs)
	query := fmt.Sprintf(`SELECT et.entry_id, t.label
			 FROM code_entry_tags et
			 JOIN code_tags t ON t.id = et.tag_id
			 WHERE et.entry_id IN (%s)
			 ORDER BY t.label ASC`, placeholders)

	rows, err := r.db.QueryContext(ctx, query, args...)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	for rows.Next() {
		var entryID int
		var label string
		if err := rows.Scan(&entryID, &label); err != nil {
			return nil, err
		}
		result[entryID] = append(result[entryID], label)
	}
	return result, nil
}

func (r *Repository) CreateQuestion(ctx context.Context, question *CodeQuestion) error {
	query := `INSERT INTO code_questions (owner_user_id, title, body_html)
			  VALUES (?, ?, ?)`
	result, err := r.db.ExecContext(ctx, query, question.OwnerUserID, question.Title, question.BodyHTML)
	if err != nil {
		return err
	}
	id, err := result.LastInsertId()
	if err != nil {
		return err
	}
	question.ID = int(id)
	return nil
}

func (r *Repository) UpdateQuestion(ctx context.Context, questionID int, question *CodeQuestion) error {
	query := `UPDATE code_questions SET title = ?, body_html = ? WHERE id = ?`
	_, err := r.db.ExecContext(ctx, query, question.Title, question.BodyHTML, questionID)
	return err
}

func (r *Repository) DeleteQuestion(ctx context.Context, questionID int) error {
	_, err := r.db.ExecContext(ctx, "DELETE FROM code_questions WHERE id = ?", questionID)
	return err
}

func (r *Repository) QuestionExists(ctx context.Context, questionID int) (bool, error) {
	var id int
	err := r.db.QueryRowContext(ctx, "SELECT id FROM code_questions WHERE id = ?", questionID).Scan(&id)
	if err == sql.ErrNoRows {
		return false, nil
	}
	return err == nil, err
}

func (r *Repository) IsQuestionOwner(ctx context.Context, questionID, userID int) (bool, error) {
	var count int
	err := r.db.QueryRowContext(ctx, "SELECT COUNT(*) FROM code_questions WHERE id = ? AND owner_user_id = ?", questionID, userID).Scan(&count)
	return count > 0, err
}

func (r *Repository) GetQuestionByID(ctx context.Context, questionID int) (*CodeQuestion, error) {
	query := `SELECT q.id, q.owner_user_id, u.name, u.avatar_url, q.title, q.body_html,
			  (SELECT COUNT(*) FROM code_answers a WHERE a.question_id = q.id) AS answer_count,
			  q.created_at, q.updated_at
		  FROM code_questions q
		  JOIN users u ON u.id = q.owner_user_id
		  WHERE q.id = ?`
	row := r.db.QueryRowContext(ctx, query, questionID)

	var question CodeQuestion
	err := row.Scan(&question.ID, &question.OwnerUserID, &question.OwnerName, &question.OwnerAvatarURL, &question.Title, &question.BodyHTML, &question.AnswerCount, &question.CreatedAt, &question.UpdatedAt)
	if err != nil {
		return nil, err
	}
	return &question, nil
}

func (r *Repository) ListQuestions(ctx context.Context, tag string, ownerID, limit, offset int) ([]CodeQuestion, error) {
	baseQuery := `SELECT DISTINCT q.id, q.owner_user_id, u.name, u.avatar_url, q.title, q.body_html,
			  (SELECT COUNT(*) FROM code_answers a WHERE a.question_id = q.id) AS answer_count,
			  q.created_at, q.updated_at
		  FROM code_questions q
		  JOIN users u ON u.id = q.owner_user_id`

	conditions := []string{}
	args := []interface{}{}

	normalizedTag := strings.TrimSpace(tag)
	if normalizedTag != "" {
		baseQuery += " JOIN code_question_tags qt ON qt.question_id = q.id JOIN code_tags t ON t.id = qt.tag_id"
		conditions = append(conditions, "t.label = ?")
		args = append(args, normalizedTag)
	}

	if ownerID > 0 {
		conditions = append(conditions, "q.owner_user_id = ?")
		args = append(args, ownerID)
	}

	if len(conditions) > 0 {
		baseQuery += " WHERE " + strings.Join(conditions, " AND ")
	}

	baseQuery += " ORDER BY q.created_at DESC LIMIT ? OFFSET ?"
	args = append(args, limit, offset)

	rows, err := r.db.QueryContext(ctx, baseQuery, args...)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var questions []CodeQuestion
	for rows.Next() {
		var question CodeQuestion
		err := rows.Scan(&question.ID, &question.OwnerUserID, &question.OwnerName, &question.OwnerAvatarURL, &question.Title, &question.BodyHTML, &question.AnswerCount, &question.CreatedAt, &question.UpdatedAt)
		if err != nil {
			return nil, err
		}
		questions = append(questions, question)
	}
	return questions, nil
}

func (r *Repository) ReplaceQuestionTags(ctx context.Context, questionID int, tagIDs []int) error {
	tx, err := r.db.BeginTx(ctx, nil)
	if err != nil {
		return err
	}
	defer tx.Rollback()

	if _, err := tx.ExecContext(ctx, "DELETE FROM code_question_tags WHERE question_id = ?", questionID); err != nil {
		return err
	}

	if len(tagIDs) == 0 {
		return tx.Commit()
	}

	stmt, err := tx.PrepareContext(ctx, `INSERT INTO code_question_tags (question_id, tag_id) VALUES (?, ?)`)
	if err != nil {
		return err
	}
	defer stmt.Close()

	for _, tagID := range tagIDs {
		if _, err := stmt.ExecContext(ctx, questionID, tagID); err != nil {
			return err
		}
	}

	return tx.Commit()
}

func (r *Repository) ListQuestionTags(ctx context.Context, questionID int) ([]string, error) {
	query := `SELECT t.label
			  FROM code_question_tags qt
			  JOIN code_tags t ON t.id = qt.tag_id
			  WHERE qt.question_id = ?
			  ORDER BY t.label ASC`
	rows, err := r.db.QueryContext(ctx, query, questionID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var tags []string
	for rows.Next() {
		var label string
		if err := rows.Scan(&label); err != nil {
			return nil, err
		}
		tags = append(tags, label)
	}
	return tags, nil
}

func (r *Repository) ListQuestionTagsByIDs(ctx context.Context, questionIDs []int) (map[int][]string, error) {
	result := make(map[int][]string)
	if len(questionIDs) == 0 {
		return result, nil
	}

	placeholders, args := buildInClause(questionIDs)
	query := fmt.Sprintf(`SELECT qt.question_id, t.label
			 FROM code_question_tags qt
			 JOIN code_tags t ON t.id = qt.tag_id
			 WHERE qt.question_id IN (%s)
			 ORDER BY t.label ASC`, placeholders)

	rows, err := r.db.QueryContext(ctx, query, args...)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	for rows.Next() {
		var questionID int
		var label string
		if err := rows.Scan(&questionID, &label); err != nil {
			return nil, err
		}
		result[questionID] = append(result[questionID], label)
	}
	return result, nil
}

func (r *Repository) CreateAnswer(ctx context.Context, answer *CodeAnswer) error {
	query := `INSERT INTO code_answers (question_id, owner_user_id, body_html)
			  VALUES (?, ?, ?)`
	result, err := r.db.ExecContext(ctx, query, answer.QuestionID, answer.OwnerUserID, answer.BodyHTML)
	if err != nil {
		return err
	}
	id, err := result.LastInsertId()
	if err != nil {
		return err
	}
	answer.ID = int(id)
	return nil
}

func (r *Repository) ListAnswers(ctx context.Context, questionID int) ([]CodeAnswer, error) {
	query := `SELECT a.id, a.question_id, a.owner_user_id, u.name, u.avatar_url, a.body_html, a.created_at
			  FROM code_answers a
			  JOIN users u ON u.id = a.owner_user_id
			  WHERE a.question_id = ?
			  ORDER BY a.created_at ASC`
	rows, err := r.db.QueryContext(ctx, query, questionID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var answers []CodeAnswer
	for rows.Next() {
		var answer CodeAnswer
		if err := rows.Scan(&answer.ID, &answer.QuestionID, &answer.OwnerUserID, &answer.OwnerName, &answer.OwnerAvatarURL, &answer.BodyHTML, &answer.CreatedAt); err != nil {
			return nil, err
		}
		answers = append(answers, answer)
	}
	return answers, nil
}

func buildInClause(ids []int) (string, []interface{}) {
	placeholders := make([]string, 0, len(ids))
	args := make([]interface{}, 0, len(ids))
	for _, id := range ids {
		placeholders = append(placeholders, "?")
		args = append(args, id)
	}
	return strings.Join(placeholders, ","), args
}
