package comments

import (
	"context"
	"net/http"
	"strconv"

	"github.com/gin-gonic/gin"
)

type Handler struct {
	service  *Service
	notifier NotificationSender
}

type NotificationSender interface {
	NotifyComment(ctx context.Context, actorID, postID, episodeID, commentID int, parentCommentID *int) error
	NotifyMention(ctx context.Context, actorID, postID, episodeID, commentID int, rawBody string) error
}

func NewHandler(service *Service, notifier NotificationSender) *Handler {
	return &Handler{service: service, notifier: notifier}
}

func (h *Handler) List(c *gin.Context) {
	postID, _ := strconv.Atoi(c.Param("id"))
	episodeID, _ := strconv.Atoi(c.Param("episodeId"))

	userIDVal, exists := c.Get("user_id")
	var userID int
	if exists {
		userID = userIDVal.(int)
	}
	limit, _ := strconv.Atoi(c.DefaultQuery("limit", "100"))
	offset, _ := strconv.Atoi(c.DefaultQuery("offset", "0"))

	tree, err := h.service.GetCommentsTree(c.Request.Context(), postID, episodeID, userID, limit, offset)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}

	c.JSON(http.StatusOK, tree)
}

func (h *Handler) Create(c *gin.Context) {
	postID, _ := strconv.Atoi(c.Param("id"))
	episodeID, _ := strconv.Atoi(c.Param("episodeId"))
	userID := c.MustGet("user_id").(int)

	var req CreateCommentRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	comment := &Comment{
		PostID:    postID,
		EpisodeID: episodeID,
		UserID:    userID,
		Body:      req.Body,
	}

	if err := h.service.CreateComment(c.Request.Context(), comment); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	if h.notifier != nil {
		_ = h.notifier.NotifyComment(c.Request.Context(), comment.UserID, comment.PostID, comment.EpisodeID, comment.ID, comment.ParentCommentID)
		_ = h.notifier.NotifyMention(c.Request.Context(), comment.UserID, comment.PostID, comment.EpisodeID, comment.ID, comment.Body)
	}

	c.JSON(http.StatusCreated, comment)
}

func (h *Handler) CreateReply(c *gin.Context) {
	parentID, _ := strconv.Atoi(c.Param("commentId"))
	userID := c.MustGet("user_id").(int)

	var req CreateCommentRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	comment := &Comment{
		UserID:          userID,
		ParentCommentID: &parentID,
		Body:            req.Body,
	}

	if err := h.service.CreateComment(c.Request.Context(), comment); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	if h.notifier != nil {
		_ = h.notifier.NotifyComment(c.Request.Context(), comment.UserID, comment.PostID, comment.EpisodeID, comment.ID, comment.ParentCommentID)
		_ = h.notifier.NotifyMention(c.Request.Context(), comment.UserID, comment.PostID, comment.EpisodeID, comment.ID, comment.Body)
	}

	c.JSON(http.StatusCreated, comment)
}

func (h *Handler) Vote(c *gin.Context) {
	commentID, _ := strconv.Atoi(c.Param("commentId"))
	userID := c.MustGet("user_id").(int)

	if err := h.service.ToggleVote(c.Request.Context(), commentID, userID); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{"status": "success"})
}

func (h *Handler) Delete(c *gin.Context) {
	commentID, _ := strconv.Atoi(c.Param("commentId"))
	userID := c.MustGet("user_id").(int)

	if err := h.service.DeleteComment(c.Request.Context(), commentID, userID); err != nil {
		c.JSON(http.StatusForbidden, gin.H{"error": err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{"status": "deleted"})
}
