package middleware

import (
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/golang-jwt/jwt/v5"
)

const testSecret = "0123456789abcdef0123456789abcdef"

func sign(t *testing.T, method jwt.SigningMethod, secret string, expires time.Time) string {
	t.Helper()
	claims := jwt.MapClaims{"user_id": 7, "exp": expires.Unix()}
	token, err := jwt.NewWithClaims(method, claims).SignedString([]byte(secret))
	if err != nil {
		t.Fatal(err)
	}
	return token
}

func TestValidateSecret(t *testing.T) {
	for secret, ok := range map[string]bool{"": false, "short": false, testSecret: true} {
		t.Setenv("JWT_SECRET", secret)
		if err := ValidateSecret(); (err == nil) != ok {
			t.Errorf("secret of length %d: got error %v", len(secret), err)
		}
	}
}

func TestAuthMiddleware(t *testing.T) {
	gin.SetMode(gin.TestMode)
	t.Setenv("JWT_SECRET", testSecret)
	later, earlier := time.Now().Add(time.Hour), time.Now().Add(-time.Hour)

	tests := map[string]struct {
		header string
		want   int
	}{
		"valid":           {"Bearer " + sign(t, jwt.SigningMethodHS256, testSecret, later), http.StatusOK},
		"missing":         {"", http.StatusUnauthorized},
		"not bearer":      {"Basic abc", http.StatusUnauthorized},
		"expired":         {"Bearer " + sign(t, jwt.SigningMethodHS256, testSecret, earlier), http.StatusUnauthorized},
		"wrong secret":    {"Bearer " + sign(t, jwt.SigningMethodHS256, strings.Repeat("x", 32), later), http.StatusUnauthorized},
		"wrong algorithm": {"Bearer " + sign(t, jwt.SigningMethodHS512, testSecret, later), http.StatusUnauthorized},
	}
	for name, tt := range tests {
		t.Run(name, func(t *testing.T) {
			r := gin.New()
			r.GET("/", AuthMiddleware(), func(c *gin.Context) { c.Status(http.StatusOK) })
			req := httptest.NewRequest(http.MethodGet, "/", nil)
			req.Header.Set("Authorization", tt.header)
			w := httptest.NewRecorder()
			r.ServeHTTP(w, req)
			if w.Code != tt.want {
				t.Errorf("got %d, want %d", w.Code, tt.want)
			}
		})
	}
}
