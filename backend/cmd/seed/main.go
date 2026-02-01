package main

import (
	"database/sql"
	"fmt"
	"log"
	"math/rand"
	"time"

	"os"

	_ "github.com/go-sql-driver/mysql"
	"github.com/joho/godotenv"
)

const (
	NumUsers             = 200
	NumPosts             = 50
	EpisodesPerPostStart = 5
	EpisodesPerPostEnd   = 10
	ParticipantsPerPost  = 5
)

func main() {
	// 1. Connect to Database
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

	if err := db.Ping(); err != nil {
		log.Fatalf("Error connecting to database: %v", err)
	}
	fmt.Println("Connected to database...")

	// Seed RNG
	rand.Seed(time.Now().UnixNano())

	// 2. Insert Users
	fmt.Printf("Seeding %d users...\n", NumUsers)
	var userIDs []int
	stmtUsers, err := db.Prepare("INSERT INTO users (name, email, password, bio, avatar_url) VALUES (?, ?, ?, ?, ?)")
	if err != nil {
		log.Fatal(err)
	}
	defer stmtUsers.Close()

	for i := 0; i < NumUsers; i++ {
		name := fmt.Sprintf("User%d", i+1)
		email := fmt.Sprintf("user%d_%d@example.com", i+1, rand.Intn(10000))
		// Use a simple hash placeholder or raw string since we don't need real login for dummies strictly,
		// but better if we can use a known hash?
		// For simplicity, using "password123" (not hashed) - IF the backend requires bcryt, these won't be loggable via API,
		// but they will exist in DB.
		// If backend uses bcrypt, we'd need that lib. Assuming raw string is fine for "dummy data display".
		password := "$2a$10$NotARealHashJustPlaceholder"
		bio := fmt.Sprintf("This is the bio for user %d. Loves learning!", i+1)
		avatar := fmt.Sprintf("https://api.dicebear.com/7.x/avataaars/svg?seed=user%d", i+1)

		res, err := stmtUsers.Exec(name, email, password, bio, avatar)
		if err != nil {
			log.Printf("Failed to insert user %d: %v", i, err)
			continue
		}
		id, _ := res.LastInsertId()
		userIDs = append(userIDs, int(id))
	}

	// 3. Insert Posts
	fmt.Printf("Seeding %d posts...\n", NumPosts)
	var postIDs []int
	stmtPosts, err := db.Prepare("INSERT INTO learning_posts (owner_user_id, title, description, category, episode_count, cover_url, source_type) VALUES (?, ?, ?, ?, ?, ?, ?)")
	if err != nil {
		log.Fatal(err)
	}
	defer stmtPosts.Close()

	categories := []string{"Tech", "Cooking", "Science", "Art", "Math", "History"}
	sourceTypes := []string{"youtube", "udemy", "other"}

	for i := 0; i < NumPosts; i++ {
		if len(userIDs) == 0 {
			break
		}
		ownerID := userIDs[rand.Intn(len(userIDs))]
		title := fmt.Sprintf("Learning Course %d", i+1)
		desc := fmt.Sprintf("A comprehensive guide to topic %d. Learn everything you need to know.", i+1)
		cat := categories[rand.Intn(len(categories))]
		stype := sourceTypes[rand.Intn(len(sourceTypes))]
		cover := fmt.Sprintf("https://picsum.photos/seed/post%d/800/400", i+1)

		// Will update episode count later or set it now
		epCount := rand.Intn(EpisodesPerPostEnd-EpisodesPerPostStart) + EpisodesPerPostStart

		res, err := stmtPosts.Exec(ownerID, title, desc, cat, epCount, cover, stype)
		if err != nil {
			log.Printf("Failed to insert post %d: %v", i, err)
			continue
		}
		pid, _ := res.LastInsertId()
		postIDs = append(postIDs, int(pid))

		// 4. Insert Episodes for this post
		for epIdx := 1; epIdx <= epCount; epIdx++ {
			epTitle := fmt.Sprintf("Episode %d: Introduction to details", epIdx)
			epUrl := "https://www.youtube.com/watch?v=dQw4w9WgXcQ" // Dummy URL
			duration := rand.Intn(3600) + 60                       // 1 min to 1 hour

			_, err := db.Exec("INSERT INTO episodes (post_id, idx, title, episode_url, duration_seconds) VALUES (?, ?, ?, ?, ?)",
				pid, epIdx, epTitle, epUrl, duration)
			if err != nil {
				log.Printf("Failed to insert episode %d for post %d: %v", epIdx, pid, err)
			}
		}
	}

	// 5. Insert Participants & Progress
	fmt.Println("Seeding participants and progress...")
	if len(postIDs) > 0 && len(userIDs) > 0 {
		for _, pid := range postIDs {
			// Randomly select some users to participate
			numParticipants := rand.Intn(ParticipantsPerPost) + 1
			for j := 0; j < numParticipants; j++ {
				uid := userIDs[rand.Intn(len(userIDs))]

				// Join
				_, err := db.Exec("INSERT IGNORE INTO post_participants (post_id, user_id) VALUES (?, ?)", pid, uid)
				if err != nil {
					continue
				}

				// Progress (find episodes for this post)
				rows, _ := db.Query("SELECT id FROM episodes WHERE post_id = ?", pid)
				var epIDs []int
				if rows != nil {
					for rows.Next() {
						var eid int
						rows.Scan(&eid)
						epIDs = append(epIDs, eid)
					}
					rows.Close()
				}

				for _, eid := range epIDs {
					// Random status
					status := "not_started"
					r := rand.Float32()
					if r > 0.7 {
						status = "done"
					} else if r > 0.4 {
						status = "in_progress"
					}

					_, err := db.Exec("INSERT IGNORE INTO episode_progress (post_id, episode_id, user_id, status) VALUES (?, ?, ?, ?)",
						pid, eid, uid, status)
					if err != nil {
						// ignore duplicates
					}
				}
			}
		}
	}

	// 6. Insert Comments
	fmt.Println("Seeding comments...")
	// Just pick random post/episode/user triplets
	for i := 0; i < 100; i++ {
		if len(postIDs) == 0 || len(userIDs) == 0 {
			break
		}
		pid := postIDs[rand.Intn(len(postIDs))]
		uid := userIDs[rand.Intn(len(userIDs))]

		// get an episode
		var eid int
		err := db.QueryRow("SELECT id FROM episodes WHERE post_id = ? LIMIT 1", pid).Scan(&eid)
		if err != nil {
			continue
		}

		body := fmt.Sprintf("This is a random comment number %d. Very informative!", i)
		_, err = db.Exec("INSERT INTO comments (post_id, episode_id, user_id, body) VALUES (?, ?, ?, ?)", pid, eid, uid, body)
		if err != nil {
			log.Printf("Error inserting comment: %v", err)
		}
	}

	fmt.Println("Seeding complete!")
}
