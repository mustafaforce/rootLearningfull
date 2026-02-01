package uploads

import "errors"

var (
	ErrFileTooLarge      = errors.New("file too large")
	ErrUnsupportedType   = errors.New("unsupported file type")
	ErrEmptyFile         = errors.New("empty file")
	ErrInvalidTargetPath = errors.New("invalid upload path")
)

type SavedFile struct {
	URL       string `json:"url"`
	FileName  string `json:"file_name"`
	MimeType  string `json:"mime_type"`
	SizeBytes int64  `json:"size_bytes"`
	Path      string `json:"-"`
}

type AllowedTypes map[string]struct{}

func (a AllowedTypes) Has(mime string) bool {
	_, ok := a[mime]
	return ok
}

func AllowedImagesAndDocs() AllowedTypes {
	return AllowedTypes{
		"image/jpeg":         {},
		"image/png":          {},
		"image/gif":          {},
		"image/webp":         {},
		"application/pdf":    {},
		"text/plain":         {},
		"application/msword": {},
		"application/vnd.openxmlformats-officedocument.wordprocessingml.document":   {},
		"application/vnd.ms-powerpoint":                                             {},
		"application/vnd.openxmlformats-officedocument.presentationml.presentation": {},
		"application/vnd.ms-excel":                                                  {},
		"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet":         {},
	}
}
