package blogs

import (
	"context"
	"errors"
	"log"
	"net/http"
	"strconv"
	"strings"

	"root-learning-backend/internal/middleware"

	"github.com/gin-gonic/gin"
)

type Handler struct {
	service  *Service
	notifier NotificationSender
}

type NotificationSender interface {
	NotifyMentionInBlog(ctx context.Context, actorID, blogID int, rawBody string) error
}

func NewHandler(service *Service, notifier NotificationSender) *Handler {
	return &Handler{service: service, notifier: notifier}
}

func (h *Handler) Create(c *gin.Context) {
	userID := c.MustGet("user_id").(int)
	var req CreateBlogRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	blog, err := h.service.CreateBlog(c.Request.Context(), userID, req)
	if err != nil {
		if errors.Is(err, ErrInvalidInput) {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to create blog"})
		return
	}
	if h.notifier != nil {
		_ = h.notifier.NotifyMentionInBlog(c.Request.Context(), userID, blog.ID, blog.Content)
	}

	c.JSON(http.StatusCreated, blog)
}

func (h *Handler) List(c *gin.Context) {
	limit, _ := strconv.Atoi(c.DefaultQuery("limit", "20"))
	offset, _ := strconv.Atoi(c.DefaultQuery("offset", "0"))
	query := strings.TrimSpace(c.Query("q"))
	ownerID, _ := strconv.Atoi(c.DefaultQuery("owner_id", "0"))

	userID, _ := middleware.OptionalUserID(c)

	blogs, err := h.service.GetBlogs(c.Request.Context(), limit, offset, query, ownerID, userID)
	if err != nil {
		log.Printf("blogs list error: %v", err)
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch blogs"})
		return
	}

	c.JSON(http.StatusOK, blogs)
}

func (h *Handler) ListFollowing(c *gin.Context) {
	limit, _ := strconv.Atoi(c.DefaultQuery("limit", "20"))
	offset, _ := strconv.Atoi(c.DefaultQuery("offset", "0"))

	userID := c.MustGet("user_id").(int)
	blogs, err := h.service.GetFollowingBlogs(c.Request.Context(), userID, limit, offset)
	if err != nil {
		log.Printf("blogs following list error: %v", err)
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch following blogs"})
		return
	}

	c.JSON(http.StatusOK, blogs)
}

func (h *Handler) GetByID(c *gin.Context) {
	id, err := strconv.Atoi(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid blog ID"})
		return
	}

	userID, _ := middleware.OptionalUserID(c)

	blog, err := h.service.GetBlogDetail(c.Request.Context(), id, userID)
	if err != nil {
		if err == ErrBlogNotFound {
			c.JSON(http.StatusNotFound, gin.H{"error": "Blog not found"})
			return
		}
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch blog"})
		return
	}

	c.JSON(http.StatusOK, blog)
}

type reactionRequest struct {
	Type string `json:"type" binding:"required"`
}

func (h *Handler) React(c *gin.Context) {
	blogID, err := strconv.Atoi(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid blog ID"})
		return
	}

	userID := c.MustGet("user_id").(int)
	var req reactionRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	reactions, userReaction, err := h.service.ToggleReaction(c.Request.Context(), blogID, userID, req.Type)
	if err != nil {
		switch {
		case err == ErrBlogNotFound:
			c.JSON(http.StatusNotFound, gin.H{"error": "Blog not found"})
		case errors.Is(err, ErrInvalidInput):
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid reaction"})
		default:
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to update reaction"})
		}
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"reactions":     reactions,
		"user_reaction": userReaction,
	})
}

func (h *Handler) Update(c *gin.Context) {
	userID := c.MustGet("user_id").(int)
	id, err := strconv.Atoi(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid blog ID"})
		return
	}

	var req UpdateBlogRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	blog, err := h.service.UpdateBlog(c.Request.Context(), userID, id, req)
	if err != nil {
		switch {
		case err == ErrBlogNotFound:
			c.JSON(http.StatusNotFound, gin.H{"error": "Blog not found"})
			return
		case err == ErrUnauthorized:
			c.JSON(http.StatusForbidden, gin.H{"error": "Not allowed to edit this blog"})
			return
		case errors.Is(err, ErrInvalidInput):
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		default:
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to update blog"})
			return
		}
	}

	c.JSON(http.StatusOK, blog)
}

func (h *Handler) Delete(c *gin.Context) {
	userID := c.MustGet("user_id").(int)
	id, err := strconv.Atoi(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid blog ID"})
		return
	}

	if err := h.service.DeleteBlog(c.Request.Context(), userID, id); err != nil {
		switch err {
		case ErrBlogNotFound:
			c.JSON(http.StatusNotFound, gin.H{"error": "Blog not found"})
		case ErrUnauthorized:
			c.JSON(http.StatusForbidden, gin.H{"error": "Not allowed to delete this blog"})
		default:
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to delete blog"})
		}
		return
	}

	c.Status(http.StatusNoContent)
}
