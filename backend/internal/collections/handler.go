package collections

import (
	"errors"
	"net/http"
	"strconv"

	"github.com/gin-gonic/gin"
)

type Handler struct {
	service *Service
}

func NewHandler(service *Service) *Handler {
	return &Handler{service: service}
}

func (h *Handler) List(c *gin.Context) {
	limit, _ := strconv.Atoi(c.DefaultQuery("limit", "20"))
	offset, _ := strconv.Atoi(c.DefaultQuery("offset", "0"))
	ownerID, _ := strconv.Atoi(c.DefaultQuery("owner_id", "0"))

	collections, err := h.service.ListCollections(c.Request.Context(), ownerID, limit, offset)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch collections"})
		return
	}
	c.JSON(http.StatusOK, collections)
}

func (h *Handler) GetByID(c *gin.Context) {
	collectionID, err := strconv.Atoi(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid collection ID"})
		return
	}

	collection, err := h.service.GetCollection(c.Request.Context(), collectionID)
	if err != nil {
		switch {
		case errors.Is(err, ErrCollectionNotFound):
			c.JSON(http.StatusNotFound, gin.H{"error": "Collection not found"})
		default:
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch collection"})
		}
		return
	}

	c.JSON(http.StatusOK, collection)
}

func (h *Handler) Create(c *gin.Context) {
	userID := c.MustGet("user_id").(int)
	var req CreateCollectionRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	collection, err := h.service.CreateCollection(c.Request.Context(), userID, req)
	if err != nil {
		if errors.Is(err, ErrInvalidInput) || errors.Is(err, ErrInvalidItem) {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to create collection"})
		return
	}

	c.JSON(http.StatusCreated, collection)
}

func (h *Handler) Update(c *gin.Context) {
	userID := c.MustGet("user_id").(int)
	collectionID, err := strconv.Atoi(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid collection ID"})
		return
	}

	var req UpdateCollectionRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	collection, err := h.service.UpdateCollection(c.Request.Context(), collectionID, userID, req)
	if err != nil {
		switch {
		case errors.Is(err, ErrUnauthorized):
			c.JSON(http.StatusForbidden, gin.H{"error": "Not allowed to update this collection"})
		case errors.Is(err, ErrInvalidInput) || errors.Is(err, ErrInvalidItem):
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		case errors.Is(err, ErrCollectionNotFound):
			c.JSON(http.StatusNotFound, gin.H{"error": "Collection not found"})
		default:
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to update collection"})
		}
		return
	}

	c.JSON(http.StatusOK, collection)
}

func (h *Handler) Delete(c *gin.Context) {
	userID := c.MustGet("user_id").(int)
	collectionID, err := strconv.Atoi(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid collection ID"})
		return
	}

	if err := h.service.DeleteCollection(c.Request.Context(), collectionID, userID); err != nil {
		switch {
		case errors.Is(err, ErrUnauthorized):
			c.JSON(http.StatusForbidden, gin.H{"error": "Not allowed to delete this collection"})
		case errors.Is(err, ErrCollectionNotFound):
			c.JSON(http.StatusNotFound, gin.H{"error": "Collection not found"})
		default:
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to delete collection"})
		}
		return
	}

	c.Status(http.StatusNoContent)
}
