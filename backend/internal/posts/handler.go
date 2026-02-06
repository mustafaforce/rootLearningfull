package posts

import (
	"context"
	"fmt"
	"log"
	"net/http"
	"strconv"
	"strings"

	"root-learning-backend/internal/middleware"
	"root-learning-backend/internal/uploads"

	"github.com/gin-gonic/gin"
)

type Handler struct {
	service       *Service
	uploadService *uploads.Service
	notifier      NotificationSender
}

type NotificationSender interface {
	NotifyPostStar(ctx context.Context, actorID, postID int) error
}

func NewHandler(service *Service, uploadService *uploads.Service, notifier NotificationSender) *Handler {
	return &Handler{service: service, uploadService: uploadService, notifier: notifier}
}

func (h *Handler) Create(c *gin.Context) {
	userID := c.MustGet("user_id").(int)
	var req CreatePostRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	post, err := h.service.CreatePost(c.Request.Context(), userID, req)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to create post"})
		return
	}

	c.JSON(http.StatusCreated, post)
}

func (h *Handler) List(c *gin.Context) {
	limit, _ := strconv.Atoi(c.DefaultQuery("limit", "20"))
	offset, _ := strconv.Atoi(c.DefaultQuery("offset", "0"))
	query := strings.TrimSpace(c.Query("q"))
	category := strings.TrimSpace(c.Query("category"))
	ownerID, _ := strconv.Atoi(c.DefaultQuery("owner_id", "0"))
	if strings.EqualFold(category, "all") {
		category = ""
	}

	userID, _ := middleware.OptionalUserID(c)
	posts, err := h.service.GetPosts(c.Request.Context(), limit, offset, query, category, ownerID, userID)
	if err != nil {
		log.Printf("posts list error: %v", err)
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch posts"})
		return
	}

	c.JSON(http.StatusOK, posts)
}

func (h *Handler) ListFollowing(c *gin.Context) {
	limit, _ := strconv.Atoi(c.DefaultQuery("limit", "20"))
	offset, _ := strconv.Atoi(c.DefaultQuery("offset", "0"))
	category := strings.TrimSpace(c.Query("category"))
	if strings.EqualFold(category, "all") {
		category = ""
	}

	userID := c.MustGet("user_id").(int)
	posts, err := h.service.GetFollowingPosts(c.Request.Context(), userID, limit, offset, category)
	if err != nil {
		log.Printf("posts following list error: %v", err)
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch following feed"})
		return
	}

	c.JSON(http.StatusOK, posts)
}

func (h *Handler) GetByID(c *gin.Context) {
	id, err := strconv.Atoi(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid post ID"})
		return
	}

	userID, _ := middleware.OptionalUserID(c)
	post, err := h.service.GetPostDetail(c.Request.Context(), id, userID)
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Post not found"})
		return
	}

	assets, err := h.service.ListAssets(c.Request.Context(), id)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch assets"})
		return
	}
	post.Assets = assets

	c.JSON(http.StatusOK, post)
}

func (h *Handler) Update(c *gin.Context) {
	userID := c.MustGet("user_id").(int)
	id, err := strconv.Atoi(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid post ID"})
		return
	}

	var req UpdatePostRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	post, err := h.service.UpdatePost(c.Request.Context(), userID, id, &req)
	if err != nil {
		if err == ErrPostNotFound {
			c.JSON(http.StatusNotFound, gin.H{"error": "Post not found"})
			return
		}
		if err == ErrUnauthorized {
			c.JSON(http.StatusForbidden, gin.H{"error": "Not allowed to edit this post"})
			return
		}
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to update post"})
		return
	}

	c.JSON(http.StatusOK, post)
}

func (h *Handler) ToggleStar(c *gin.Context) {
	postID, err := strconv.Atoi(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid post ID"})
		return
	}

	userID := c.MustGet("user_id").(int)
	starred, starCount, err := h.service.ToggleStar(c.Request.Context(), postID, userID)
	if err != nil {
		if err == ErrPostNotFound {
			c.JSON(http.StatusNotFound, gin.H{"error": "Post not found"})
			return
		}
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to update star"})
		return
	}

	if starred && h.notifier != nil {
		_ = h.notifier.NotifyPostStar(c.Request.Context(), userID, postID)
	}

	c.JSON(http.StatusOK, gin.H{"starred": starred, "star_count": starCount})
}

func (h *Handler) ToggleSave(c *gin.Context) {
	postID, err := strconv.Atoi(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid post ID"})
		return
	}

	userID := c.MustGet("user_id").(int)
	saved, err := h.service.ToggleSave(c.Request.Context(), postID, userID)
	if err != nil {
		if err == ErrPostNotFound {
			c.JSON(http.StatusNotFound, gin.H{"error": "Post not found"})
			return
		}
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to update save"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"saved": saved})
}

func (h *Handler) ListSaved(c *gin.Context) {
	limit, _ := strconv.Atoi(c.DefaultQuery("limit", "20"))
	offset, _ := strconv.Atoi(c.DefaultQuery("offset", "0"))
	query := strings.TrimSpace(c.Query("q"))
	category := strings.TrimSpace(c.Query("category"))
	sort := strings.TrimSpace(c.Query("sort"))
	if strings.EqualFold(category, "all") {
		category = ""
	}

	userID := c.MustGet("user_id").(int)
	posts, err := h.service.GetSavedPosts(c.Request.Context(), userID, limit, offset, query, category, sort)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch saved posts"})
		return
	}

	c.JSON(http.StatusOK, posts)
}

func (h *Handler) UploadAsset(c *gin.Context) {
	postID, err := strconv.Atoi(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid post ID"})
		return
	}

	userID := c.MustGet("user_id").(int)
	fileHeader, err := c.FormFile("file")
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "File is required"})
		return
	}

	subDir := fmt.Sprintf("posts/%d", postID)
	saved, err := h.uploadService.Save(c.Request, fileHeader, subDir, uploads.AllowedImagesAndDocs())
	if err != nil {
		status := http.StatusInternalServerError
		if err == uploads.ErrFileTooLarge {
			status = http.StatusRequestEntityTooLarge
		} else if err == uploads.ErrUnsupportedType || err == uploads.ErrEmptyFile {
			status = http.StatusBadRequest
		}
		c.JSON(status, gin.H{"error": err.Error()})
		return
	}

	asset := &PostAsset{
		FileURL:   saved.URL,
		FileName:  saved.FileName,
		MimeType:  saved.MimeType,
		SizeBytes: saved.SizeBytes,
	}
	created, err := h.service.AddAsset(c.Request.Context(), userID, postID, asset)
	if err != nil {
		if err == ErrPostNotFound {
			c.JSON(http.StatusNotFound, gin.H{"error": "Post not found"})
			return
		}
		if err == ErrUnauthorized {
			c.JSON(http.StatusForbidden, gin.H{"error": "Not allowed to upload to this post"})
			return
		}
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to upload asset"})
		return
	}

	c.JSON(http.StatusCreated, created)
}

func (h *Handler) ListAssets(c *gin.Context) {
	postID, err := strconv.Atoi(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid post ID"})
		return
	}

	assets, err := h.service.ListAssets(c.Request.Context(), postID)
	if err != nil {
		if err == ErrPostNotFound {
			c.JSON(http.StatusNotFound, gin.H{"error": "Post not found"})
			return
		}
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch assets"})
		return
	}

	c.JSON(http.StatusOK, assets)
}

func (h *Handler) DeleteAsset(c *gin.Context) {
	postID, err := strconv.Atoi(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid post ID"})
		return
	}
	assetID, err := strconv.Atoi(c.Param("assetId"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid asset ID"})
		return
	}

	userID := c.MustGet("user_id").(int)
	if err := h.service.RemoveAsset(c.Request.Context(), userID, postID, assetID); err != nil {
		switch err {
		case ErrPostNotFound, ErrAssetNotFound:
			c.JSON(http.StatusNotFound, gin.H{"error": err.Error()})
		case ErrUnauthorized:
			c.JSON(http.StatusForbidden, gin.H{"error": "Not allowed to remove this asset"})
		default:
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to remove asset"})
		}
		return
	}

	c.Status(http.StatusNoContent)
}
