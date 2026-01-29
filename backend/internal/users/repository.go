package users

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

func (r *Repository) GetByID(ctx context.Context, id int) (*UserProfile, error) {
	query := `SELECT id, name, email, avatar_url, bio, created_at FROM users WHERE id = ?`
	row := r.db.QueryRowContext(ctx, query, id)

	var user UserProfile
	err := row.Scan(&user.ID, &user.Name, &user.Email, &user.AvatarURL, &user.Bio, &user.CreatedAt)
	if err != nil {
		return nil, err
	}
	return &user, nil
}

func (r *Repository) Update(ctx context.Context, id int, req *UpdateProfileRequest) error {
	query := `UPDATE users SET name = ?, avatar_url = ?, bio = ? WHERE id = ?`
	_, err := r.db.ExecContext(ctx, query, req.Name, req.AvatarURL, req.Bio, id)
	return err
}
