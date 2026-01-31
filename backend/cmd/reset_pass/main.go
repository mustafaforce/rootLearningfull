package main

import (
	"database/sql"
	"fmt"
	"log"

	"os"

	_ "github.com/go-sql-driver/mysql"
	"github.com/joho/godotenv"
	"golang.org/x/crypto/bcrypt"
)

func main() {
	// Connect to DB
	if err := godotenv.Load(); err != nil {
		log.Println("Warning: .env file not found")
	}

	user := os.Getenv("DB_USER")
	password := os.Getenv("DB_PASSWORD")
	host := os.Getenv("DB_HOST")
	port := os.Getenv("DB_PORT")
	dbname := os.Getenv("DB_NAME")
	socket := os.Getenv("DB_SOCKET")

	var dsn string
	if socket != "" {
		dsn = fmt.Sprintf("%s:%s@unix(%s)/%s?parseTime=true", user, password, socket, dbname)
	} else {
		dsn = fmt.Sprintf("%s:%s@tcp(%s:%s)/%s?parseTime=true", user, password, host, port, dbname)
	}
	db, err := sql.Open("mysql", dsn)
	if err != nil {
		log.Fatalf("Error opening database: %v", err)
	}
	defer db.Close()

	// Generate valid hash for "password123"
	plainPassword := "password123"
	hashedBytes, err := bcrypt.GenerateFromPassword([]byte(plainPassword), bcrypt.DefaultCost)
	if err != nil {
		log.Fatal(err)
	}
	hashedPassword := string(hashedBytes)

	// Update first 10 users
	_, err = db.Exec("UPDATE users SET password = ? WHERE id <= 10", hashedPassword)
	if err != nil {
		log.Fatalf("Error updating passwords: %v", err)
	}

	// Fetch emails
	rows, err := db.Query("SELECT email FROM users WHERE id <= 10")
	if err != nil {
		log.Fatal(err)
	}
	defer rows.Close()

	fmt.Println("Updated passwords for the following users to: 'password123'")
	for rows.Next() {
		var email string
		if err := rows.Scan(&email); err != nil {
			log.Fatal(err)
		}
		fmt.Println(" - " + email)
	}
}
