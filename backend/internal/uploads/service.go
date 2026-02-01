package uploads

import (
	"bytes"
	"crypto/rand"
	"encoding/hex"
	"fmt"
	"io"
	"mime/multipart"
	"net/http"
	"os"
	"path/filepath"
	"strconv"
	"strings"
)

type Service struct {
	BaseDir       string
	PublicBaseURL string
	MaxBytes      int64
}

func NewService() *Service {
	baseDir := strings.TrimSpace(os.Getenv("UPLOAD_DIR"))
	if baseDir == "" {
		baseDir = "uploads"
	}
	publicBaseURL := strings.TrimRight(strings.TrimSpace(os.Getenv("UPLOAD_PUBLIC_URL")), "/")
	if publicBaseURL == "" {
		publicBaseURL = strings.TrimRight(strings.TrimSpace(os.Getenv("PUBLIC_BASE_URL")), "/")
	}

	maxBytes := int64(0)
	if raw := strings.TrimSpace(os.Getenv("UPLOAD_MAX_BYTES")); raw != "" {
		if parsed, err := strconv.ParseInt(raw, 10, 64); err == nil && parsed > 0 {
			maxBytes = parsed
		}
	} else if raw := strings.TrimSpace(os.Getenv("UPLOAD_MAX_MB")); raw != "" {
		if parsed, err := strconv.ParseInt(raw, 10, 64); err == nil && parsed > 0 {
			maxBytes = parsed * 1024 * 1024
		}
	} else {
		maxBytes = 10 * 1024 * 1024
	}

	return &Service{
		BaseDir:       baseDir,
		PublicBaseURL: publicBaseURL,
		MaxBytes:      maxBytes,
	}
}

func (s *Service) Save(r *http.Request, fileHeader *multipart.FileHeader, subDir string, allowed AllowedTypes) (*SavedFile, error) {
	if fileHeader == nil {
		return nil, ErrEmptyFile
	}
	if fileHeader.Size == 0 {
		return nil, ErrEmptyFile
	}
	if s.MaxBytes > 0 && fileHeader.Size > s.MaxBytes {
		return nil, ErrFileTooLarge
	}

	cleanSubDir, err := sanitizeSubDir(subDir)
	if err != nil {
		return nil, err
	}
	fullDir := filepath.Join(s.BaseDir, cleanSubDir)
	if err := os.MkdirAll(fullDir, 0o755); err != nil {
		return nil, fmt.Errorf("create upload dir: %w", err)
	}

	fileName := sanitizeFilename(fileHeader.Filename)
	if fileName == "" {
		fileName = "file"
	}
	prefix, err := randomHex(8)
	if err != nil {
		return nil, fmt.Errorf("generate file name: %w", err)
	}
	finalName := fmt.Sprintf("%s_%s", prefix, fileName)
	fullPath := filepath.Join(fullDir, finalName)

	src, err := fileHeader.Open()
	if err != nil {
		return nil, fmt.Errorf("open upload: %w", err)
	}
	defer src.Close()

	head := make([]byte, 512)
	readBytes, readErr := io.ReadFull(src, head)
	if readErr != nil && readErr != io.ErrUnexpectedEOF && readErr != io.EOF {
		return nil, fmt.Errorf("read upload header: %w", readErr)
	}
	if readBytes == 0 {
		return nil, ErrEmptyFile
	}

	mimeType := http.DetectContentType(head[:readBytes])
	if len(allowed) > 0 && !allowed.Has(mimeType) {
		return nil, ErrUnsupportedType
	}

	dst, err := os.Create(fullPath)
	if err != nil {
		return nil, fmt.Errorf("create upload: %w", err)
	}
	defer dst.Close()

	written, err := io.Copy(dst, io.MultiReader(bytes.NewReader(head[:readBytes]), src))
	if err != nil {
		return nil, fmt.Errorf("save upload: %w", err)
	}

	relPath := filepath.ToSlash(filepath.Join(cleanSubDir, finalName))
	url := s.buildPublicURL(r, relPath)

	return &SavedFile{
		URL:       url,
		FileName:  fileName,
		MimeType:  mimeType,
		SizeBytes: written,
		Path:      fullPath,
	}, nil
}

func (s *Service) buildPublicURL(r *http.Request, relPath string) string {
	relPath = strings.TrimPrefix(relPath, "/")
	if s.PublicBaseURL != "" {
		return fmt.Sprintf("%s/uploads/%s", s.PublicBaseURL, relPath)
	}

	if r == nil {
		return "/uploads/" + relPath
	}

	proto := r.Header.Get("X-Forwarded-Proto")
	if proto == "" {
		if r.TLS != nil {
			proto = "https"
		} else {
			proto = "http"
		}
	}

	host := r.Header.Get("X-Forwarded-Host")
	if host == "" {
		host = r.Host
	}
	if host == "" {
		return "/uploads/" + relPath
	}

	return fmt.Sprintf("%s://%s/uploads/%s", proto, host, relPath)
}

func sanitizeSubDir(subDir string) (string, error) {
	trimmed := strings.TrimSpace(subDir)
	cleaned := filepath.Clean(trimmed)
	cleaned = strings.TrimPrefix(cleaned, string(filepath.Separator))
	if cleaned == "." || cleaned == "" {
		return "", nil
	}
	if strings.HasPrefix(cleaned, "..") {
		return "", ErrInvalidTargetPath
	}
	return cleaned, nil
}

func sanitizeFilename(name string) string {
	name = filepath.Base(strings.TrimSpace(name))
	if name == "." || name == string(filepath.Separator) {
		return ""
	}

	var b strings.Builder
	for _, r := range name {
		if r >= 'a' && r <= 'z' || r >= 'A' && r <= 'Z' || r >= '0' && r <= '9' || r == '.' || r == '-' || r == '_' {
			b.WriteRune(r)
		} else {
			b.WriteRune('_')
		}
	}
	return strings.Trim(b.String(), "_")
}

func randomHex(n int) (string, error) {
	buf := make([]byte, n)
	if _, err := rand.Read(buf); err != nil {
		return "", err
	}
	return hex.EncodeToString(buf), nil
}
