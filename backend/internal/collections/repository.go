package collections

import (
	"context"
	"database/sql"

	"root-learning-backend/internal/database"
)

type Repository struct {
	db *sql.DB
}

func NewRepository() *Repository {
	return &Repository{db: database.DB}
}

func (r *Repository) List(ctx context.Context, ownerID, limit, offset int) ([]CollectionSummary, error) {
	baseQuery := `SELECT c.id, c.owner_user_id, u.name, u.avatar_url, c.title, c.description, c.cover_url,
			  (SELECT COUNT(*) FROM collection_items ci WHERE ci.collection_id = c.id) AS item_count,
			  c.created_at, c.updated_at
		  FROM collections c
		  JOIN users u ON u.id = c.owner_user_id`

	args := []interface{}{}
	if ownerID > 0 {
		baseQuery += " WHERE c.owner_user_id = ?"
		args = append(args, ownerID)
	}
	baseQuery += " ORDER BY c.created_at DESC LIMIT ? OFFSET ?"
	args = append(args, limit, offset)

	rows, err := r.db.QueryContext(ctx, baseQuery, args...)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var collections []CollectionSummary
	for rows.Next() {
		var item CollectionSummary
		if err := rows.Scan(&item.ID, &item.OwnerUserID, &item.OwnerName, &item.OwnerAvatarURL, &item.Title, &item.Description, &item.CoverURL, &item.ItemCount, &item.CreatedAt, &item.UpdatedAt); err != nil {
			return nil, err
		}
		collections = append(collections, item)
	}
	return collections, nil
}

func (r *Repository) GetByID(ctx context.Context, collectionID int) (*CollectionSummary, error) {
	query := `SELECT c.id, c.owner_user_id, u.name, u.avatar_url, c.title, c.description, c.cover_url,
			  (SELECT COUNT(*) FROM collection_items ci WHERE ci.collection_id = c.id) AS item_count,
			  c.created_at, c.updated_at
		  FROM collections c
		  JOIN users u ON u.id = c.owner_user_id
		  WHERE c.id = ?`

	row := r.db.QueryRowContext(ctx, query, collectionID)
	var item CollectionSummary
	if err := row.Scan(&item.ID, &item.OwnerUserID, &item.OwnerName, &item.OwnerAvatarURL, &item.Title, &item.Description, &item.CoverURL, &item.ItemCount, &item.CreatedAt, &item.UpdatedAt); err != nil {
		return nil, err
	}
	return &item, nil
}

func (r *Repository) Create(ctx context.Context, ownerID int, req *CreateCollectionRequest) (int, error) {
	query := `INSERT INTO collections (owner_user_id, title, description, cover_url, is_public)
			  VALUES (?, ?, ?, ?, TRUE)`
	result, err := r.db.ExecContext(ctx, query, ownerID, req.Title, req.Description, req.CoverURL)
	if err != nil {
		return 0, err
	}
	id, err := result.LastInsertId()
	if err != nil {
		return 0, err
	}
	return int(id), nil
}

func (r *Repository) Update(ctx context.Context, collectionID int, req *UpdateCollectionRequest) error {
	query := `UPDATE collections SET title = ?, description = ?, cover_url = ? WHERE id = ?`
	_, err := r.db.ExecContext(ctx, query, req.Title, req.Description, req.CoverURL, collectionID)
	return err
}

func (r *Repository) Delete(ctx context.Context, collectionID int) error {
	_, err := r.db.ExecContext(ctx, "DELETE FROM collections WHERE id = ?", collectionID)
	return err
}

func (r *Repository) IsOwner(ctx context.Context, collectionID, userID int) (bool, error) {
	var count int
	if err := r.db.QueryRowContext(ctx, "SELECT COUNT(*) FROM collections WHERE id = ? AND owner_user_id = ?", collectionID, userID).Scan(&count); err != nil {
		return false, err
	}
	return count > 0, nil
}

func (r *Repository) ReplaceItems(ctx context.Context, collectionID int, items []CollectionItemInput) error {
	tx, err := r.db.BeginTx(ctx, nil)
	if err != nil {
		return err
	}
	defer tx.Rollback()

	if _, err := tx.ExecContext(ctx, "DELETE FROM collection_items WHERE collection_id = ?", collectionID); err != nil {
		return err
	}

	if len(items) == 0 {
		return tx.Commit()
	}

	stmt, err := tx.PrepareContext(ctx, `INSERT INTO collection_items (collection_id, content_type, content_id, position)
			  VALUES (?, ?, ?, ?)`)
	if err != nil {
		return err
	}
	defer stmt.Close()

	for _, item := range items {
		if _, err := stmt.ExecContext(ctx, collectionID, item.ContentType, item.ContentID, item.Position); err != nil {
			return err
		}
	}

	return tx.Commit()
}

func (r *Repository) ListItems(ctx context.Context, collectionID int) ([]CollectionItem, error) {
	query := `SELECT ci.id, ci.content_type, ci.content_id, ci.position,
			  COALESCE(lp.title, b.title, ce.title) AS title,
			  COALESCE(lp.description, SUBSTRING(b.content, 1, 220), SUBSTRING(ce.body_html, 1, 220)) AS excerpt,
			  COALESCE(lp.cover_url, b.cover_url, NULL) AS cover_url,
			  COALESCE(lp.owner_user_id, b.owner_user_id, ce.owner_user_id) AS owner_user_id,
			  COALESCE(ur.name, ub.name, uc.name) AS owner_name,
			  COALESCE(ur.avatar_url, ub.avatar_url, uc.avatar_url) AS owner_avatar_url,
			  COALESCE(lp.created_at, b.created_at, ce.created_at) AS created_at
		  FROM collection_items ci
		  LEFT JOIN learning_posts lp ON ci.content_type = 'race' AND ci.content_id = lp.id
		  LEFT JOIN blogs b ON ci.content_type = 'blog' AND ci.content_id = b.id
		  LEFT JOIN code_entries ce ON ci.content_type = 'code' AND ci.content_id = ce.id
		  LEFT JOIN users ur ON ur.id = lp.owner_user_id
		  LEFT JOIN users ub ON ub.id = b.owner_user_id
		  LEFT JOIN users uc ON uc.id = ce.owner_user_id
		  WHERE ci.collection_id = ?
		  ORDER BY ci.position ASC, ci.id ASC`

	rows, err := r.db.QueryContext(ctx, query, collectionID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var items []CollectionItem
	for rows.Next() {
		var item CollectionItem
		if err := rows.Scan(&item.ID, &item.ContentType, &item.ContentID, &item.Position, &item.Title, &item.Excerpt, &item.CoverURL, &item.OwnerUserID, &item.OwnerName, &item.OwnerAvatarURL, &item.CreatedAt); err != nil {
			return nil, err
		}
		items = append(items, item)
	}
	return items, nil
}

func (r *Repository) RaceExists(ctx context.Context, id int) (bool, error) {
	var count int
	if err := r.db.QueryRowContext(ctx, "SELECT COUNT(*) FROM learning_posts WHERE id = ?", id).Scan(&count); err != nil {
		return false, err
	}
	return count > 0, nil
}

func (r *Repository) BlogExists(ctx context.Context, id int) (bool, error) {
	var count int
	if err := r.db.QueryRowContext(ctx, "SELECT COUNT(*) FROM blogs WHERE id = ?", id).Scan(&count); err != nil {
		return false, err
	}
	return count > 0, nil
}

func (r *Repository) CodeEntryExists(ctx context.Context, id int) (bool, error) {
	var count int
	if err := r.db.QueryRowContext(ctx, "SELECT COUNT(*) FROM code_entries WHERE id = ?", id).Scan(&count); err != nil {
		return false, err
	}
	return count > 0, nil
}
