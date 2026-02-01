package uploads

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

func (h *Handler) Upload(c *gin.Context) {
	fileHeader, err := c.FormFile("file")
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "File is required"})
		return
	}

	subDir := c.DefaultQuery("dir", "")
	saved, err := h.service.Save(c.Request, fileHeader, subDir, AllowedImagesAndDocs())
	if err != nil {
		status := http.StatusInternalServerError
		switch err {
		case ErrFileTooLarge:
			status = http.StatusRequestEntityTooLarge
		case ErrUnsupportedType, ErrEmptyFile, ErrInvalidTargetPath:
			status = http.StatusBadRequest
		}
		c.JSON(status, gin.H{"error": err.Error()})
		return
	}

	c.JSON(http.StatusCreated, saved)
}
