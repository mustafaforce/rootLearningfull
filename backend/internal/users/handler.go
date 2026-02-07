package users

import (
	"context"
	"net/http"
	"strconv"

	"github.com/gin-gonic/gin"
)

type Handler struct {
	service *Service
	notifier NotificationSender
}

type NotificationSender interface {
	NotifyFollow(ctx context.Context, actorID, recipientID int) error
}

func NewHandler(service *Service, notifier NotificationSender) *Handler {
	return &Handler{service: service, notifier: notifier}
}

func (h *Handler) GetMe(c *gin.Context) {
	userID := c.MustGet("user_id").(int)
	user, err := h.service.GetProfileForViewer(c.Request.Context(), userID, userID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch user profile"})
		return
	}
	c.JSON(http.StatusOK, user)
}

func (h *Handler) GetUserByID(c *gin.Context) {
	viewerID := c.MustGet("user_id").(int)
	userID, err := strconv.Atoi(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid user ID"})
		return
	}
	user, err := h.service.GetProfileForViewer(c.Request.Context(), userID, viewerID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch user profile"})
		return
	}
	c.JSON(http.StatusOK, user)
}

func (h *Handler) UpdateMe(c *gin.Context) {
	userID := c.MustGet("user_id").(int)
	var req UpdateProfileRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	if err := h.service.UpdateProfile(c.Request.Context(), userID, &req); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to update profile"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "Profile updated successfully"})
}

func (h *Handler) CreateLink(c *gin.Context) {
	userID := c.MustGet("user_id").(int)
	var req CreateLinkRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}
	id, err := h.service.CreateLink(c.Request.Context(), userID, &req)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to create link"})
		return
	}
	c.JSON(http.StatusCreated, gin.H{"id": id})
}

func (h *Handler) DeleteLink(c *gin.Context) {
	userID := c.MustGet("user_id").(int)
	linkID, err := strconv.Atoi(c.Param("linkId"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid link ID"})
		return
	}
	if err := h.service.DeleteLink(c.Request.Context(), userID, linkID); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to delete link"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"message": "Link deleted"})
}

func (h *Handler) FollowUser(c *gin.Context) {
	followerID := c.MustGet("user_id").(int)
	followingID, err := strconv.Atoi(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid user ID"})
		return
	}
	if err := h.service.Follow(c.Request.Context(), followerID, followingID); err != nil {
		if err == ErrSelfFollow {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Cannot follow yourself"})
			return
		}
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to follow user"})
		return
	}
	if h.notifier != nil {
		_ = h.notifier.NotifyFollow(c.Request.Context(), followerID, followingID)
	}
	c.JSON(http.StatusOK, gin.H{"message": "Followed"})
}

func (h *Handler) UnfollowUser(c *gin.Context) {
	followerID := c.MustGet("user_id").(int)
	followingID, err := strconv.Atoi(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid user ID"})
		return
	}
	if err := h.service.Unfollow(c.Request.Context(), followerID, followingID); err != nil {
		if err == ErrSelfFollow {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Cannot unfollow yourself"})
			return
		}
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to unfollow user"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"message": "Unfollowed"})
}

func (h *Handler) ListFollowers(c *gin.Context) {
	viewerID := c.MustGet("user_id").(int)
	userID, err := strconv.Atoi(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid user ID"})
		return
	}
	limit, _ := strconv.Atoi(c.DefaultQuery("limit", "20"))
	offset, _ := strconv.Atoi(c.DefaultQuery("offset", "0"))

	users, err := h.service.GetFollowers(c.Request.Context(), userID, viewerID, limit, offset)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch followers"})
		return
	}
	c.JSON(http.StatusOK, users)
}

func (h *Handler) ListFollowing(c *gin.Context) {
	viewerID := c.MustGet("user_id").(int)
	userID, err := strconv.Atoi(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid user ID"})
		return
	}
	limit, _ := strconv.Atoi(c.DefaultQuery("limit", "20"))
	offset, _ := strconv.Atoi(c.DefaultQuery("offset", "0"))

	users, err := h.service.GetFollowing(c.Request.Context(), userID, viewerID, limit, offset)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch following"})
		return
	}
	c.JSON(http.StatusOK, users)
}

func (h *Handler) SearchUsers(c *gin.Context) {
	query := c.Query("q")
	limit, _ := strconv.Atoi(c.DefaultQuery("limit", "20"))
	offset, _ := strconv.Atoi(c.DefaultQuery("offset", "0"))

	users, err := h.service.SearchUsers(c.Request.Context(), query, limit, offset)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to search users"})
		return
	}
	c.JSON(http.StatusOK, users)
}

func (h *Handler) ListSuggestions(c *gin.Context) {
	userID := c.MustGet("user_id").(int)
	limit, _ := strconv.Atoi(c.DefaultQuery("limit", "5"))

	suggestions, err := h.service.GetFollowSuggestions(c.Request.Context(), userID, limit)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch suggestions"})
		return
	}
	c.JSON(http.StatusOK, suggestions)
}
