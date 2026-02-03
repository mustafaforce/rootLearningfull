package progress

import (
	"net/http"
	"strconv"

	"github.com/gin-gonic/gin"
)

type Handler struct {
	service Service
}

func NewHandler(service Service) *Handler {
	return &Handler{service: service}
}

func (h *Handler) JoinPost(c *gin.Context) {
	postID, ok := parseID(c, "id")
	if !ok {
		return
	}
	userID := c.GetInt("user_id")

	res, err := h.service.JoinPost(postID, userID)
	if err != nil {
		handleError(c, err)
		return
	}
	c.JSON(http.StatusOK, res)
}

func (h *Handler) LeavePost(c *gin.Context) {
	postID, ok := parseID(c, "id")
	if !ok {
		return
	}
	userID := c.GetInt("user_id")

	if err := h.service.LeavePost(postID, userID); err != nil {
		handleError(c, err)
		return
	}
	c.Status(http.StatusNoContent)
}

func (h *Handler) GetPostProgress(c *gin.Context) {
	postID, ok := parseID(c, "id")
	if !ok {
		return
	}
	userID := c.GetInt("user_id")

	res, err := h.service.GetPostProgress(postID, userID)
	if err != nil {
		handleError(c, err)
		return
	}
	c.JSON(http.StatusOK, res)
}

func (h *Handler) UpdateEpisodeProgress(c *gin.Context) {
	postID, ok := parseID(c, "id")
	if !ok {
		return
	}
	episodeID, ok := parseID(c, "episodeId")
	if !ok {
		return
	}
	userID := c.GetInt("user_id")

	var req UpdateProgressRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	if err := h.service.UpdateEpisodeProgress(postID, episodeID, userID, req.Status); err != nil {
		handleError(c, err)
		return
	}
	c.Status(http.StatusNoContent)
}

func (h *Handler) GetResume(c *gin.Context) {
	userID := c.GetInt("user_id")
	res, err := h.service.GetResume(userID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch resume"})
		return
	}
	if res == nil {
		c.Status(http.StatusNoContent)
		return
	}
	c.JSON(http.StatusOK, res)
}

func parseID(c *gin.Context, param string) (int, bool) {
	raw := c.Param(param)
	id, err := strconv.Atoi(raw)
	if err != nil || id <= 0 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid id"})
		return 0, false
	}
	return id, true
}

func handleError(c *gin.Context, err error) {
	switch err {
	case ErrPostNotFound, ErrEpisodeNotFound:
		c.JSON(http.StatusNotFound, gin.H{"error": err.Error()})
	case ErrNotParticipant:
		c.JSON(http.StatusForbidden, gin.H{"error": err.Error()})
	case ErrInvalidStatus:
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
	default:
		c.JSON(http.StatusInternalServerError, gin.H{"error": "internal server error"})
	}
}
