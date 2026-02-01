package main

import (
	"log"
	"os"

	"root-learning-backend/internal/auth"
	"root-learning-backend/internal/comments"
	"root-learning-backend/internal/database"
	"root-learning-backend/internal/episodes"
	"root-learning-backend/internal/middleware"
	"root-learning-backend/internal/posts"
	"root-learning-backend/internal/progress"
	"root-learning-backend/internal/users"
	"root-learning-backend/internal/uploads"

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
	uploadService := uploads.NewService()
	uploadHandler := uploads.NewHandler(uploadService)
	postHandler := posts.NewHandler(postService, uploadService)
	if uploadService.MaxBytes > 0 {
		r.MaxMultipartMemory = uploadService.MaxBytes
	}

	episodeRepo := episodes.NewRepository()
	episodeService := episodes.NewService(episodeRepo)
	episodeHandler := episodes.NewHandler(episodeService)

	progressRepo := progress.NewRepository()
	progressService := progress.NewService(progressRepo)
	progressHandler := progress.NewHandler(progressService)

	commentRepo := comments.NewRepository()
	commentService := comments.NewService(commentRepo)
	commentHandler := comments.NewHandler(commentService)

	if err := os.MkdirAll(uploadService.BaseDir, 0o755); err != nil {
		log.Fatalf("Failed to create upload directory: %v", err)
	}
	r.Static("/uploads", uploadService.BaseDir)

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
			userGroup.POST("/links", userHandler.CreateLink)
			userGroup.DELETE("/links/:linkId", userHandler.DeleteLink)
		}

		// Public user profile (authenticated)
		api.GET("/users/:id", middleware.AuthMiddleware(), userHandler.GetUserByID)
		api.GET("/users/:id/followers", middleware.AuthMiddleware(), userHandler.ListFollowers)
		api.GET("/users/:id/following", middleware.AuthMiddleware(), userHandler.ListFollowing)

		// Posts routes
		postsGroup := api.Group("/posts")
		{
			postsGroup.GET("", postHandler.List)
			postsGroup.GET("/:id", postHandler.GetByID)
			postsGroup.GET("/:id/assets", postHandler.ListAssets)
			postsGroup.POST("", middleware.AuthMiddleware(), postHandler.Create)
			postsGroup.PUT("/:id", middleware.AuthMiddleware(), postHandler.Update)
			postsGroup.POST("/:id/star", middleware.AuthMiddleware(), postHandler.ToggleStar)
			postsGroup.POST("/:id/assets", middleware.AuthMiddleware(), postHandler.UploadAsset)

			// Episodes nested under posts
			episodesGroup := postsGroup.Group("/:id/episodes")
			{
				episodesGroup.GET("", episodeHandler.List)
				episodesGroup.POST("", middleware.AuthMiddleware(), episodeHandler.BulkCreate)

				// Episode specific routes
				episodeDetailGroup := episodesGroup.Group("/:episodeId")
				{
					episodeDetailGroup.PUT("/progress", middleware.AuthMiddleware(), progressHandler.UpdateEpisodeProgress)
					episodeDetailGroup.GET("/comments", commentHandler.List)
					episodeDetailGroup.POST("/comments", middleware.AuthMiddleware(), commentHandler.Create)
				}
			}

			// Participation
			postsGroup.POST("/:id/join", middleware.AuthMiddleware(), progressHandler.JoinPost)
			postsGroup.POST("/:id/leave", middleware.AuthMiddleware(), progressHandler.LeavePost)
			postsGroup.GET("/:id/progress", middleware.AuthMiddleware(), progressHandler.GetPostProgress)
		}

		// Comment specific routes
		api.POST("/comments/:commentId/replies", middleware.AuthMiddleware(), commentHandler.CreateReply)
		api.POST("/comments/:commentId/vote", middleware.AuthMiddleware(), commentHandler.Vote)
		api.DELETE("/comments/:commentId", middleware.AuthMiddleware(), commentHandler.Delete)

		// Follow routes
		api.POST("/users/:id/follow", middleware.AuthMiddleware(), userHandler.FollowUser)
		api.DELETE("/users/:id/follow", middleware.AuthMiddleware(), userHandler.UnfollowUser)

		// Uploads
		api.POST("/uploads", middleware.AuthMiddleware(), uploadHandler.Upload)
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
