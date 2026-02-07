package main

import (
	"log"
	"os"
	"strconv"
	"strings"

	"root-learning-backend/internal/auth"
	"root-learning-backend/internal/blogs"
	"root-learning-backend/internal/code"
	"root-learning-backend/internal/collections"
	"root-learning-backend/internal/comments"
	"root-learning-backend/internal/database"
	"root-learning-backend/internal/episodes"
	"root-learning-backend/internal/highlights"
	"root-learning-backend/internal/middleware"
	"root-learning-backend/internal/notifications"
	"root-learning-backend/internal/posts"
	"root-learning-backend/internal/progress"
	"root-learning-backend/internal/uploads"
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

	applyGinMode()

	// Initialize database
	database.InitDB()

	// Initialize router
	r := gin.Default()

	// CORS middleware
	r.Use(buildCORSMiddleware())
	configureTrustedProxies(r)

	// Initialize features
	authRepo := auth.NewRepository()
	authService := auth.NewService(authRepo)
	authHandler := auth.NewHandler(authService)

	userRepo := users.NewRepository()
	userService := users.NewService(userRepo)
	notificationRepo := notifications.NewRepository()
	notificationService := notifications.NewService(notificationRepo)
	notificationHandler := notifications.NewHandler(notificationService)
	userHandler := users.NewHandler(userService, notificationService)

	postRepo := posts.NewRepository()
	postService := posts.NewService(postRepo)
	uploadService := uploads.NewService()
	uploadHandler := uploads.NewHandler(uploadService)
	postHandler := posts.NewHandler(postService, uploadService, notificationService)
	if uploadService.MaxBytes > 0 {
		r.MaxMultipartMemory = uploadService.MaxBytes
	}

	blogRepo := blogs.NewRepository()
	blogService := blogs.NewService(blogRepo)
	blogHandler := blogs.NewHandler(blogService, notificationService)

	codeRepo := code.NewRepository()
	codeService := code.NewService(codeRepo)
	codeHandler := code.NewHandler(codeService, notificationService)
	collectionRepo := collections.NewRepository()
	collectionService := collections.NewService(collectionRepo)
	collectionHandler := collections.NewHandler(collectionService)

	episodeRepo := episodes.NewRepository()
	episodeService := episodes.NewService(episodeRepo)
	episodeHandler := episodes.NewHandler(episodeService)

	highlightsRepo := highlights.NewRepository()
	highlightsService := highlights.NewService(highlightsRepo)
	highlightsHandler := highlights.NewHandler(highlightsService)

	progressRepo := progress.NewRepository()
	progressService := progress.NewService(progressRepo)
	progressHandler := progress.NewHandler(progressService)

	commentRepo := comments.NewRepository()
	commentService := comments.NewService(commentRepo)
	commentHandler := comments.NewHandler(commentService, notificationService)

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
			userGroup.GET("/resume", progressHandler.GetResume)
			userGroup.PATCH("", userHandler.UpdateMe)
			userGroup.POST("/links", userHandler.CreateLink)
			userGroup.DELETE("/links/:linkId", userHandler.DeleteLink)
		}

		// Notifications
		notificationsGroup := api.Group("/notifications")
		notificationsGroup.Use(middleware.AuthMiddleware())
		{
			notificationsGroup.GET("", notificationHandler.List)
			notificationsGroup.GET("/unread-count", notificationHandler.UnreadCount)
			notificationsGroup.PATCH("/:id/read", notificationHandler.MarkRead)
			notificationsGroup.POST("/read-all", notificationHandler.MarkAllRead)
		}

		// Public user profile (authenticated)
		api.GET("/users/search", middleware.AuthMiddleware(), userHandler.SearchUsers)
		api.GET("/users/suggestions", middleware.AuthMiddleware(), userHandler.ListSuggestions)
		api.GET("/users/:id", middleware.AuthMiddleware(), userHandler.GetUserByID)
		api.GET("/users/:id/followers", middleware.AuthMiddleware(), userHandler.ListFollowers)
		api.GET("/users/:id/following", middleware.AuthMiddleware(), userHandler.ListFollowing)

		// Posts routes
		postsGroup := api.Group("/posts")
		{
			postsGroup.GET("", postHandler.List)
			postsGroup.GET("/saved", middleware.AuthMiddleware(), postHandler.ListSaved)
			postsGroup.GET("/following", middleware.AuthMiddleware(), postHandler.ListFollowing)
			postsGroup.GET("/:id", postHandler.GetByID)
			postsGroup.GET("/:id/assets", postHandler.ListAssets)
			postsGroup.POST("", middleware.AuthMiddleware(), postHandler.Create)
			postsGroup.PUT("/:id", middleware.AuthMiddleware(), postHandler.Update)
			postsGroup.POST("/:id/star", middleware.AuthMiddleware(), postHandler.ToggleStar)
			postsGroup.POST("/:id/save", middleware.AuthMiddleware(), postHandler.ToggleSave)
			postsGroup.POST("/:id/assets", middleware.AuthMiddleware(), postHandler.UploadAsset)
			postsGroup.DELETE("/:id/assets/:assetId", middleware.AuthMiddleware(), postHandler.DeleteAsset)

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

		// Blogs routes
		blogsGroup := api.Group("/blogs")
		{
			blogsGroup.GET("", blogHandler.List)
			blogsGroup.GET("/following", middleware.AuthMiddleware(), blogHandler.ListFollowing)
			blogsGroup.GET("/:id", blogHandler.GetByID)
			blogsGroup.POST("", middleware.AuthMiddleware(), blogHandler.Create)
			blogsGroup.PUT("/:id", middleware.AuthMiddleware(), blogHandler.Update)
			blogsGroup.POST("/:id/reactions", middleware.AuthMiddleware(), blogHandler.React)
			blogsGroup.DELETE("/:id", middleware.AuthMiddleware(), blogHandler.Delete)
		}

		collectionsGroup := api.Group("/collections")
		collectionsGroup.Use(middleware.AuthMiddleware())
		{
			collectionsGroup.GET("", collectionHandler.List)
			collectionsGroup.GET("/:id", collectionHandler.GetByID)
			collectionsGroup.POST("", collectionHandler.Create)
			collectionsGroup.PUT("/:id", collectionHandler.Update)
			collectionsGroup.DELETE("/:id", collectionHandler.Delete)
		}

		// Code routes
		codeGroup := api.Group("/code")
		codeGroup.Use(middleware.AuthMiddleware())
		{
			entriesGroup := codeGroup.Group("/entries")
			{
				entriesGroup.GET("", codeHandler.ListEntries)
				entriesGroup.GET("/saved", codeHandler.ListSavedEntries)
				entriesGroup.POST("", codeHandler.CreateEntry)
				entriesGroup.GET("/:id", codeHandler.GetEntry)
				entriesGroup.PUT("/:id", codeHandler.UpdateEntry)
				entriesGroup.POST("/:id/save", codeHandler.ToggleSave)
				entriesGroup.POST("/:id/reactions", codeHandler.React)
				entriesGroup.DELETE("/:id", codeHandler.DeleteEntry)
			}

			questionsGroup := codeGroup.Group("/questions")
			{
				questionsGroup.GET("", codeHandler.ListQuestions)
				questionsGroup.POST("", codeHandler.CreateQuestion)
				questionsGroup.GET("/:id", codeHandler.GetQuestion)
				questionsGroup.PUT("/:id", codeHandler.UpdateQuestion)
				questionsGroup.DELETE("/:id", codeHandler.DeleteQuestion)
				questionsGroup.POST("/:id/answers", codeHandler.CreateAnswer)
			}
		}

		// Highlights
		highlightsGroup := api.Group("/highlights")
		highlightsGroup.Use(middleware.AuthMiddleware())
		{
			highlightsGroup.GET("/weekly", highlightsHandler.Weekly)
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

func applyGinMode() {
	if mode := strings.TrimSpace(os.Getenv("GIN_MODE")); mode != "" {
		gin.SetMode(mode)
		return
	}
	env := strings.ToLower(strings.TrimSpace(os.Getenv("APP_ENV")))
	if env == "" {
		env = strings.ToLower(strings.TrimSpace(os.Getenv("ENV")))
	}
	if env == "production" || env == "prod" {
		gin.SetMode(gin.ReleaseMode)
	}
}

func buildCORSMiddleware() gin.HandlerFunc {
	allowedOrigins := splitEnvList("CORS_ALLOWED_ORIGINS")
	if len(allowedOrigins) == 0 {
		return cors.AllowAll()
	}

	options := cors.Options{
		AllowedOrigins:   allowedOrigins,
		AllowedMethods:   []string{"GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"},
		AllowedHeaders:   []string{"Authorization", "Content-Type", "Accept", "Origin"},
		ExposedHeaders:   []string{"Content-Length"},
		AllowCredentials: envBool("CORS_ALLOW_CREDENTIALS", false),
		MaxAge:           envInt("CORS_MAX_AGE", 43200),
	}

	return cors.New(options)
}

func configureTrustedProxies(r *gin.Engine) {
	proxies := splitEnvList("TRUSTED_PROXIES")
	var err error
	if len(proxies) == 0 {
		err = r.SetTrustedProxies(nil)
	} else {
		err = r.SetTrustedProxies(proxies)
	}
	if err != nil {
		log.Printf("Failed to set trusted proxies: %v", err)
	}
}

func splitEnvList(key string) []string {
	raw := strings.TrimSpace(os.Getenv(key))
	if raw == "" {
		return nil
	}
	parts := strings.Split(raw, ",")
	out := make([]string, 0, len(parts))
	for _, part := range parts {
		value := strings.TrimSpace(part)
		if value != "" {
			out = append(out, value)
		}
	}
	return out
}

func envBool(key string, fallback bool) bool {
	raw := strings.TrimSpace(os.Getenv(key))
	if raw == "" {
		return fallback
	}
	parsed, err := strconv.ParseBool(raw)
	if err != nil {
		return fallback
	}
	return parsed
}

func envInt(key string, fallback int) int {
	raw := strings.TrimSpace(os.Getenv(key))
	if raw == "" {
		return fallback
	}
	parsed, err := strconv.Atoi(raw)
	if err != nil {
		return fallback
	}
	return parsed
}
