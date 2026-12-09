package nativeapi

import (
	"encoding/json"
	"fmt"
	"net/http"
	"strconv"
	"sync"
	"time"

	"github.com/go-chi/chi/v5"
	"github.com/navidrome/navidrome/log"
	"github.com/navidrome/navidrome/model"
	"github.com/navidrome/navidrome/model/request"
)

type wrappedCacheEntry struct {
	summary   *model.WrappedSummary
	expiresAt time.Time
}

func (api *Router) addWrappedRoute(r chi.Router) {
	var cache sync.Map

	r.Route("/wrapped", func(r chi.Router) {
		r.Get("/years", func(w http.ResponseWriter, r *http.Request) {
			ctx := r.Context()
			years, err := api.ds.Wrapped().GetYears(ctx)
			if err != nil {
				log.Error(ctx, "Error loading wrapped years", err)
				http.Error(w, err.Error(), http.StatusInternalServerError)
				return
			}
			writeJSON(w, map[string]any{"years": years})
		})

		r.Get("/{year}", func(w http.ResponseWriter, r *http.Request) {
			ctx := r.Context()
			yearStr := chi.URLParam(r, "year")
			year, err := strconv.Atoi(yearStr)
			if err != nil || year < 1970 || year > 2100 {
				http.Error(w, "invalid year", http.StatusBadRequest)
				return
			}

			tzOffset := 0
			if rawTZ := r.URL.Query().Get("tzOffset"); rawTZ != "" {
				if parsed, err := strconv.Atoi(rawTZ); err == nil && parsed >= -43200 && parsed <= 50400 {
					tzOffset = parsed
				}
			}

			localNow := time.Now().In(time.FixedZone("client", tzOffset))
			if localNow.Month() != time.December || localNow.Day() < 1 || localNow.Day() > 15 {
				http.Error(w, "Wrapped is only available from December 1 to December 15", http.StatusNotFound)
				return
			}

			user, _ := request.UserFrom(ctx)
			cacheKey := fmt.Sprintf("%s:%d:%d", user.ID, year, tzOffset)
			now := time.Now()
			if val, ok := cache.Load(cacheKey); ok {
				entry := val.(wrappedCacheEntry)
				if entry.expiresAt.IsZero() || now.Before(entry.expiresAt) {
					writeJSON(w, entry.summary)
					return
				}
			}

			summary, err := api.ds.Wrapped().GetSummary(ctx, year, tzOffset)
			if err != nil {
				log.Error(ctx, "Error computing wrapped summary", "year", year, err)
				http.Error(w, err.Error(), http.StatusInternalServerError)
				return
			}

			var expiresAt time.Time
			if year >= now.UTC().Year() {
				expiresAt = now.Add(60 * time.Second)
			}
			cache.Store(cacheKey, wrappedCacheEntry{summary: summary, expiresAt: expiresAt})
			writeJSON(w, summary)
		})
	})
}

func writeJSON(w http.ResponseWriter, v any) {
	w.Header().Set("Content-Type", "application/json")
	if err := json.NewEncoder(w).Encode(v); err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
	}
}
