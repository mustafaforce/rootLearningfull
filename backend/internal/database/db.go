package database

import (
	"database/sql"
	"fmt"
	"log"
	"net/url"
	"os"
	"strconv"
	"strings"
	"time"

	_ "github.com/go-sql-driver/mysql"
)

var DB *sql.DB

func InitDB() {
	var err error
	dsn, err := resolveDSN()
	if err != nil {
		log.Fatalf("Error building database DSN: %v", err)
	}
	if dsn == "" {
		log.Fatal("Database configuration missing: set DATABASE_URL/MYSQL_URL or DB_* variables")
	}

	DB, err = sql.Open("mysql", dsn)
	if err != nil {
		log.Fatalf("Error opening database: %v", err)
	}

	applyPoolSettings(DB)

	err = DB.Ping()
	if err != nil {
		if fallback := tcpDSNFromEnv(); fallback != "" && fallback != dsn {
			log.Println("Warning: initial DB connection failed, trying TCP fallback...")
			DB, err = sql.Open("mysql", fallback)
			if err == nil {
				applyPoolSettings(DB)
				err = DB.Ping()
			}
			if err == nil {
				dsn = fallback
			}
		}
		if err != nil {
			log.Fatalf("Error connecting to the database: %v. DSN used: %s", err, dsn)
		}
	}

	fmt.Println("Successfully connected to the database")
}

func resolveDSN() (string, error) {
	if rawURL := os.Getenv("DATABASE_URL"); rawURL != "" {
		return dsnFromURL(rawURL)
	}
	if rawURL := os.Getenv("MYSQL_URL"); rawURL != "" {
		return dsnFromURL(rawURL)
	}

	user := os.Getenv("DB_USER")
	password := os.Getenv("DB_PASSWORD")
	host := os.Getenv("DB_HOST")
	port := os.Getenv("DB_PORT")
	dbname := os.Getenv("DB_NAME")
	socket := os.Getenv("DB_SOCKET")

	if port == "" {
		port = "3306"
	}

	if socket != "" {
		if _, err := os.Stat(socket); err == nil {
			return fmt.Sprintf("%s:%s@unix(%s)/%s?parseTime=true", user, password, socket, dbname), nil
		}
	}

	if user == "" || host == "" || dbname == "" {
		return "", nil
	}

	return fmt.Sprintf("%s:%s@tcp(%s:%s)/%s?parseTime=true", user, password, host, port, dbname), nil
}

func tcpDSNFromEnv() string {
	user := os.Getenv("DB_USER")
	password := os.Getenv("DB_PASSWORD")
	host := os.Getenv("DB_HOST")
	port := os.Getenv("DB_PORT")
	dbname := os.Getenv("DB_NAME")

	if user == "" || host == "" || dbname == "" {
		return ""
	}
	if port == "" {
		port = "3306"
	}

	return fmt.Sprintf("%s:%s@tcp(%s:%s)/%s?parseTime=true", user, password, host, port, dbname)
}

func dsnFromURL(rawURL string) (string, error) {
	parsed, err := url.Parse(rawURL)
	if err != nil {
		return "", err
	}
	if parsed.Scheme != "" && parsed.Scheme != "mysql" && parsed.Scheme != "mariadb" {
		return "", fmt.Errorf("unsupported DB scheme: %s", parsed.Scheme)
	}

	user := parsed.User.Username()
	password, _ := parsed.User.Password()
	host := parsed.Hostname()
	port := parsed.Port()
	if port == "" {
		port = "3306"
	}

	dbname := strings.TrimPrefix(parsed.Path, "/")
	if dbname == "" {
		return "", fmt.Errorf("missing database name in URL")
	}

	query := parsed.Query()
	if _, ok := query["parseTime"]; !ok {
		query.Set("parseTime", "true")
	}

	dsn := fmt.Sprintf("%s:%s@tcp(%s:%s)/%s", user, password, host, port, dbname)
	if encoded := query.Encode(); encoded != "" {
		dsn = dsn + "?" + encoded
	}
	return dsn, nil
}

func applyPoolSettings(db *sql.DB) {
	if db == nil {
		return
	}

	if maxOpen, ok := envInt("DB_MAX_OPEN_CONNS"); ok {
		db.SetMaxOpenConns(maxOpen)
	}
	if maxIdle, ok := envInt("DB_MAX_IDLE_CONNS"); ok {
		db.SetMaxIdleConns(maxIdle)
	}
	if maxLifetimeMin, ok := envInt("DB_CONN_MAX_LIFETIME_MINUTES"); ok {
		db.SetConnMaxLifetime(time.Duration(maxLifetimeMin) * time.Minute)
	}
}

func envInt(key string) (int, bool) {
	raw := strings.TrimSpace(os.Getenv(key))
	if raw == "" {
		return 0, false
	}
	value, err := strconv.Atoi(raw)
	if err != nil {
		return 0, false
	}
	return value, true
}
