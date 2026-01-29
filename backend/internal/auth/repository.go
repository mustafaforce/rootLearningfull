package auth

import (
	"database/sql"
	"root-learning-backend/internal/database"
)

type Repository interface {
	CreateUser(user *User) error
	GetUserByEmail(email string) (*User, error)
}

type mysqlRepository struct {
	db *sql.DB
}

func NewRepository() Repository {
	return &mysqlRepository{db: database.DB}
}

func (r *mysqlRepository) CreateUser(user *User) error {
	query := "INSERT INTO users (name, email, password) VALUES (?, ?, ?)"
	result, err := r.db.Exec(query, user.Name, user.Email, user.Password)
	if err != nil {
		return err
	}
	id, err := result.LastInsertId()
	if err != nil {
		return err
	}
	user.ID = int(id)
	return nil
}

func (r *mysqlRepository) GetUserByEmail(email string) (*User, error) {
	query := "SELECT id, name, email, password, created_at, updated_at FROM users WHERE email = ?"
	user := &User{}
	err := r.db.QueryRow(query, email).Scan(
		&user.ID, &user.Name, &user.Email, &user.Password, &user.CreatedAt, &user.UpdatedAt,
	)
	if err != nil {
		return nil, err
	}
	return user, nil
}
