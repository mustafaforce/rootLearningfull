package code

import (
	"context"
	"errors"
	"net/http"
	"strconv"
	"strings"

	"github.com/gin-gonic/gin"
)

type Handler struct {
	service  *Service
	notifier NotificationSender
}

type NotificationSender interface {
	NotifyMentionInCodeEntry(ctx context.Context, actorID, entryID int, rawBody string) error
	NotifyMentionInCodeQuestion(ctx context.Context, actorID, questionID int, rawBody string) error
}

type reactionRequest struct {
	Type string `json:"type" binding:"required"`
}

func NewHandler(service *Service, notifier NotificationSender) *Handler {
	return &Handler{service: service, notifier: notifier}
}

func (h *Handler) ListEntries(c *gin.Context) {
    limit, _ := strconv.Atoi(c.DefaultQuery("limit", "20"))
    offset, _ := strconv.Atoi(c.DefaultQuery("offset", "0"))
    typeValue := EntryType(strings.TrimSpace(c.Query("type")))
    tag := strings.TrimSpace(c.Query("tag"))
    ownerID, _ := strconv.Atoi(c.DefaultQuery("owner_id", "0"))
    userID := c.MustGet("user_id").(int)

    entries, err := h.service.GetEntryList(c.Request.Context(), typeValue, tag, ownerID, limit, offset, userID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch entries"})
		return
	}
	c.JSON(http.StatusOK, entries)
}

func (h *Handler) CreateEntry(c *gin.Context) {
	userID := c.MustGet("user_id").(int)
	var req CodeEntryRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	entry, err := h.service.CreateEntry(c.Request.Context(), userID, req)
	if err != nil {
		if errors.Is(err, ErrInvalidInput) {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid entry input"})
			return
		}
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to create entry"})
		return
	}
	if h.notifier != nil {
		_ = h.notifier.NotifyMentionInCodeEntry(c.Request.Context(), userID, entry.ID, entry.BodyHTML)
	}
	c.JSON(http.StatusCreated, entry)
}

func (h *Handler) GetEntry(c *gin.Context) {
	entryID, err := strconv.Atoi(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid entry ID"})
		return
	}
	userID := c.MustGet("user_id").(int)

	entry, err := h.service.GetEntryDetail(c.Request.Context(), entryID, userID)
	if err != nil {
		if err == ErrEntryNotFound {
			c.JSON(http.StatusNotFound, gin.H{"error": "Entry not found"})
			return
		}
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch entry"})
		return
	}
	c.JSON(http.StatusOK, entry)
}

func (h *Handler) ToggleSave(c *gin.Context) {
	entryID, err := strconv.Atoi(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid entry ID"})
		return
	}
	userID := c.MustGet("user_id").(int)

	saved, err := h.service.ToggleSave(c.Request.Context(), entryID, userID)
	if err != nil {
		if err == ErrEntryNotFound {
			c.JSON(http.StatusNotFound, gin.H{"error": "Entry not found"})
			return
		}
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to update save"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"saved": saved})
}

func (h *Handler) React(c *gin.Context) {
	entryID, err := strconv.Atoi(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid entry ID"})
		return
	}

	userID := c.MustGet("user_id").(int)
	var req reactionRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	reactions, userReaction, err := h.service.ToggleReaction(c.Request.Context(), entryID, userID, req.Type)
	if err != nil {
		switch {
		case err == ErrEntryNotFound:
			c.JSON(http.StatusNotFound, gin.H{"error": "Entry not found"})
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

func (h *Handler) ListSavedEntries(c *gin.Context) {
	limit, _ := strconv.Atoi(c.DefaultQuery("limit", "20"))
	offset, _ := strconv.Atoi(c.DefaultQuery("offset", "0"))
	userID := c.MustGet("user_id").(int)

	entries, err := h.service.GetSavedEntries(c.Request.Context(), userID, limit, offset)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch saved entries"})
		return
	}
	c.JSON(http.StatusOK, entries)
}

func (h *Handler) UpdateEntry(c *gin.Context) {
	userID := c.MustGet("user_id").(int)
	entryID, err := strconv.Atoi(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid entry ID"})
		return
	}

	var req CodeEntryUpdateRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	entry, err := h.service.UpdateEntry(c.Request.Context(), userID, entryID, req)
	if err != nil {
		switch {
		case err == ErrEntryNotFound:
			c.JSON(http.StatusNotFound, gin.H{"error": "Entry not found"})
		case err == ErrUnauthorized:
			c.JSON(http.StatusForbidden, gin.H{"error": "Not allowed to edit this entry"})
		case errors.Is(err, ErrInvalidInput):
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid entry input"})
		default:
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to update entry"})
		}
		return
	}

	c.JSON(http.StatusOK, entry)
}

func (h *Handler) DeleteEntry(c *gin.Context) {
	userID := c.MustGet("user_id").(int)
	entryID, err := strconv.Atoi(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid entry ID"})
		return
	}

	if err := h.service.DeleteEntry(c.Request.Context(), userID, entryID); err != nil {
		switch err {
		case ErrEntryNotFound:
			c.JSON(http.StatusNotFound, gin.H{"error": "Entry not found"})
		case ErrUnauthorized:
			c.JSON(http.StatusForbidden, gin.H{"error": "Not allowed to delete this entry"})
		default:
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to delete entry"})
		}
		return
	}

	c.Status(http.StatusNoContent)
}

func (h *Handler) ListQuestions(c *gin.Context) {
    limit, _ := strconv.Atoi(c.DefaultQuery("limit", "20"))
    offset, _ := strconv.Atoi(c.DefaultQuery("offset", "0"))
    tag := strings.TrimSpace(c.Query("tag"))
    ownerID, _ := strconv.Atoi(c.DefaultQuery("owner_id", "0"))

    questions, err := h.service.ListQuestions(c.Request.Context(), tag, ownerID, limit, offset)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch questions"})
		return
	}

	c.JSON(http.StatusOK, questions)
}

func (h *Handler) CreateQuestion(c *gin.Context) {
	userID := c.MustGet("user_id").(int)
	var req CodeQuestionRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	question, err := h.service.CreateQuestion(c.Request.Context(), userID, req)
	if err != nil {
		if errors.Is(err, ErrInvalidInput) {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid question input"})
			return
		}
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to create question"})
		return
	}
	if h.notifier != nil {
		_ = h.notifier.NotifyMentionInCodeQuestion(c.Request.Context(), userID, question.ID, question.BodyHTML)
	}

	c.JSON(http.StatusCreated, question)
}

func (h *Handler) GetQuestion(c *gin.Context) {
	questionID, err := strconv.Atoi(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid question ID"})
		return
	}

	question, answers, err := h.service.GetQuestionDetail(c.Request.Context(), questionID)
	if err != nil {
		if err == ErrQuestionNotFound {
			c.JSON(http.StatusNotFound, gin.H{"error": "Question not found"})
			return
		}
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch question"})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"question": question,
		"answers":  answers,
	})
}

func (h *Handler) UpdateQuestion(c *gin.Context) {
	userID := c.MustGet("user_id").(int)
	questionID, err := strconv.Atoi(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid question ID"})
		return
	}

	var req CodeQuestionUpdateRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	question, err := h.service.UpdateQuestion(c.Request.Context(), userID, questionID, req)
	if err != nil {
		switch {
		case err == ErrQuestionNotFound:
			c.JSON(http.StatusNotFound, gin.H{"error": "Question not found"})
		case err == ErrUnauthorized:
			c.JSON(http.StatusForbidden, gin.H{"error": "Not allowed to edit this question"})
		case errors.Is(err, ErrInvalidInput):
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid question input"})
		default:
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to update question"})
		}
		return
	}

	c.JSON(http.StatusOK, question)
}

func (h *Handler) DeleteQuestion(c *gin.Context) {
	userID := c.MustGet("user_id").(int)
	questionID, err := strconv.Atoi(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid question ID"})
		return
	}

	if err := h.service.DeleteQuestion(c.Request.Context(), userID, questionID); err != nil {
		switch err {
		case ErrQuestionNotFound:
			c.JSON(http.StatusNotFound, gin.H{"error": "Question not found"})
		case ErrUnauthorized:
			c.JSON(http.StatusForbidden, gin.H{"error": "Not allowed to delete this question"})
		default:
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to delete question"})
		}
		return
	}

	c.Status(http.StatusNoContent)
}

func (h *Handler) CreateAnswer(c *gin.Context) {
	userID := c.MustGet("user_id").(int)
	questionID, err := strconv.Atoi(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid question ID"})
		return
	}

	var req CodeAnswerRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	answer, err := h.service.CreateAnswer(c.Request.Context(), userID, questionID, req)
	if err != nil {
		if err == ErrQuestionNotFound {
			c.JSON(http.StatusNotFound, gin.H{"error": "Question not found"})
			return
		}
		if errors.Is(err, ErrInvalidInput) {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid answer input"})
			return
		}
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to create answer"})
		return
	}
	if h.notifier != nil {
		_ = h.notifier.NotifyMentionInCodeQuestion(c.Request.Context(), userID, questionID, answer.BodyHTML)
	}

	c.JSON(http.StatusCreated, answer)
}
