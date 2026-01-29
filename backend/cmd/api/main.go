package main

import (
	"log"
	"os"

	"root-learning-backend/internal/auth"
	"root-learning-backend/internal/database"
	"root-learning-backend/internal/episodes"
	"root-learning-backend/internal/middleware"
	"root-learning-backend/internal/posts"
	"root-learning-backend/internal/users"

	"github.com/gin-gonic/gin"
	"github.com/joho/godotenv"
	cors "github.com/rs/cors/wrapper/gin"
)

func main() {
	// Load environment variables
	if err := godotenv.Load(); err != nil {
		log.Println("Warning: .env file not found")
	}

	// Initialize database
	database.InitDB()

	// Initialize router
	r := gin.Default()

	// CORS middleware
	r.Use(cors.AllowAll())

	// Initialize features
	authRepo := auth.NewRepository()
	authService := auth.NewService(authRepo)
	authHandler := auth.NewHandler(authService)

	userRepo := users.NewRepository()
	userService := users.NewService(userRepo)
	userHandler := users.NewHandler(userService)

	postRepo := posts.NewRepository()
	postService := posts.NewService(postRepo)
	postHandler := posts.NewHandler(postService)

	episodeRepo := episodes.NewRepository()
	episodeService := episodes.NewService(episodeRepo)
	episodeHandler := episodes.NewHandler(episodeService)

	// Routes
	api := r.Group("/api")
	{
		// Auth routes
		authGroup := api.Group("/auth")
		{
			authGroup.POST("/signup", authHandler.Signup)
			authGroup.POST("/login", authHandler.Login)
		}

		// Current user routes
		userGroup := api.Group("/me")
		userGroup.Use(middleware.AuthMiddleware())
		{
			userGroup.GET("", userHandler.GetMe)
			userGroup.PATCH("", userHandler.UpdateMe)
		}

		// Posts routes
		postsGroup := api.Group("/posts")
		{
			postsGroup.GET("", postHandler.List)
			postsGroup.GET("/:id", postHandler.GetByID)
			postsGroup.POST("", middleware.AuthMiddleware(), postHandler.Create)

			// Episodes nested under posts
			episodesGroup := postsGroup.Group("/:id/episodes")
			{
				episodesGroup.GET("", episodeHandler.List)
				episodesGroup.POST("", middleware.AuthMiddleware(), episodeHandler.BulkCreate)
			}
		}
	}

	// Health check
	r.GET("/health", func(c *gin.Context) {
		c.JSON(200, gin.H{"status": "ok"})
	})

	// Start server
	port := os.Getenv("PORT")
	if port == "" {
		port = "8080"
	}

	log.Printf("Server starting on port %s", port)
	if err := r.Run(":" + port); err != nil {
		log.Fatal("Failed to start server:", err)
	}
}
