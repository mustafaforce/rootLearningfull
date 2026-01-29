package database

import (
	"database/sql"
	"fmt"
	"log"
	"os"

	_ "github.com/go-sql-driver/mysql"
)

var DB *sql.DB

func InitDB() {
	var err error
	user := os.Getenv("DB_USER")
	password := os.Getenv("DB_PASSWORD")
	host := os.Getenv("DB_HOST")
	port := os.Getenv("DB_PORT")
	dbname := os.Getenv("DB_NAME")
	socket := os.Getenv("DB_SOCKET")

	var dsn string
	if socket != "" {
		if _, err := os.Stat(socket); err == nil {
			dsn = fmt.Sprintf("%s:%s@unix(%s)/%s?parseTime=true", user, password, socket, dbname)
		} else {
			dsn = fmt.Sprintf("%s:%s@tcp(%s:%s)/%s?parseTime=true", user, password, host, port, dbname)
		}
	} else {
		dsn = fmt.Sprintf("%s:%s@tcp(%s:%s)/%s?parseTime=true", user, password, host, port, dbname)
	}

	DB, err = sql.Open("mysql", dsn)
	if err != nil {
		log.Fatalf("Error opening database: %v", err)
	}

	err = DB.Ping()
	if err != nil {
		// If socket failed, try TCP as fallback
		if socket != "" {
			fmt.Println("Warning: Socket connection failed, trying TCP fallback...")
			dsn = fmt.Sprintf("%s:%s@tcp(%s:%s)/%s?parseTime=true", user, password, host, port, dbname)
			DB, err = sql.Open("mysql", dsn)
			if err == nil {
				err = DB.Ping()
			}
		}

		if err != nil {
			log.Fatalf("Error connecting to the database: %v. DSN used: %s", err, dsn)
		}
	}

	fmt.Println("Successfully connected to the database")
}
