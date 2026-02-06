package highlights

import (
	"net/http"

	"github.com/gin-gonic/gin"
)

type Handler struct {
	service *Service
}

func NewHandler(service *Service) *Handler {
	return &Handler{service: service}
}

func (h *Handler) Weekly(c *gin.Context) {
	data, err := h.service.GetWeeklyHighlights(c.Request.Context())
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch weekly highlights"})
		return
	}
	c.JSON(http.StatusOK, data)
}
