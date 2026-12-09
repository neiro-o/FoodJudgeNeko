package handlers

import (
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"strings"
	"sync/atomic"
	"testing"

	"mtv2/backend/config"
	"mtv2/backend/database"
	"mtv2/backend/utils"

	"github.com/elastic/go-elasticsearch/v8"
	"github.com/gin-gonic/gin"
)

func TestSearchBillingRequiresCompleteResults(t *testing.T) {
	const empty = `{"hits":{"total":{"value":0},"hits":[]}}`
	const hit = `{"_id":"1","_source":{"user_review":"配送太慢","answer":1,"comments":[{"choice":1,"timestamp":10},{"choice":2,"timestamp":20}]}}`
	responseWithHit := func(metadata string) string {
		return `{` + metadata + `"hits":{"total":{"value":1},"hits":[` + hit + `]}}`
	}

	tests := []struct {
		name    string
		handler gin.HandlerFunc
		query   string
		status  int
		bodies  []string
		code    int
		message string
	}{
		{
			name: "keyword misses", handler: Search, query: "keyword=配送太慢&limit=5",
			bodies: []string{empty},
		},
		{
			name: "122 filters out a candidate", handler: Search, query: "keyword=122&limit=5",
			bodies: []string{responseWithHit("")},
		},
		{
			name: "2026 special search filters out a candidate", handler: Search, query: "keyword=2026歪题&limit=5",
			bodies: []string{responseWithHit("")},
		},
		{
			name: "bot misses on both day and month", handler: BotSearch, query: "keyword=配送太慢&date=2026-12-09",
			bodies: []string{empty, empty},
		},
		{
			name: "bot month fallback fails", handler: BotSearch, query: "keyword=配送太慢&date=2026-12-09",
			bodies: []string{empty, responseWithHit(`"_shards":{"failed":1},`)},
			code:   500, message: "shard failures",
		},
		{
			name: "quick search times out with a partial hit", handler: QuickSearch, query: "keyword=配送太慢",
			bodies: []string{responseWithHit(`"timed_out":true,`)},
			code:   500, message: "timed out",
		},
		{
			name: "ratio search returns an ES error", handler: Search, query: "keyword=5149&limit=5",
			status: http.StatusServiceUnavailable, bodies: []string{`{"error":"unavailable"}`},
			code: 500, message: "Elasticsearch error",
		},
		{
			name: "successful hit reaches billing", handler: QuickSearch, query: "keyword=配送太慢",
			bodies: []string{responseWithHit("")},
			code:   500, message: "Search account context missing",
		},
	}

	originalES, originalConfig := database.ESClient, config.AppConfig
	t.Cleanup(func() {
		database.ESClient, config.AppConfig = originalES, originalConfig
	})
	config.AppConfig = &config.Config{}
	config.AppConfig.Elasticsearch.IndexName = "problems"

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			var requests atomic.Int32
			server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
				requestIndex := int(requests.Add(1) - 1)
				if requestIndex >= len(tt.bodies) {
					t.Error("unexpected extra search request")
					w.WriteHeader(http.StatusInternalServerError)
					return
				}
				w.Header().Set("X-Elastic-Product", "Elasticsearch")
				w.Header().Set("Content-Type", "application/json")
				if tt.status != 0 {
					w.WriteHeader(tt.status)
				}
				fmt.Fprint(w, tt.bodies[requestIndex])
			}))
			defer server.Close()

			client, err := elasticsearch.NewClient(elasticsearch.Config{Addresses: []string{server.URL}, DisableRetry: true})
			if err != nil {
				t.Fatal(err)
			}
			database.ESClient = client

			recorder := httptest.NewRecorder()
			ctx, _ := gin.CreateTestContext(recorder)
			ctx.Request = httptest.NewRequest(http.MethodGet, "/?"+tt.query, nil)
			// Deliberately omit the quota context. Any attempt to bill produces
			// a distinct error before the quota store is touched.
			tt.handler(ctx)

			var response utils.Response
			if err := json.Unmarshal(recorder.Body.Bytes(), &response); err != nil {
				t.Fatalf("decode handler response: %v", err)
			}
			if response.Code != tt.code || !strings.Contains(response.Message, tt.message) {
				t.Fatalf("unexpected handler response: %s", recorder.Body.String())
			}
			if count := int(requests.Load()); count != len(tt.bodies) {
				t.Fatalf("sent %d Elasticsearch requests, want %d", count, len(tt.bodies))
			}
		})
	}
}
