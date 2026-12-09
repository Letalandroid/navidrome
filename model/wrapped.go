package model

import "context"

type WrappedTrack struct {
	ID               string  `json:"id" db:"id"`
	Title            string  `json:"title" db:"title"`
	Artist           string  `json:"artist" db:"artist"`
	Album            string  `json:"album" db:"album"`
	AlbumID          string  `json:"albumId" db:"album_id"`
	Duration         float32 `json:"duration" db:"duration"`
	PlayCount        int64   `json:"playCount" db:"play_count"`
	FirstPlayedMonth int     `json:"firstPlayedMonth" db:"first_played_month"`
	MaxPlaysInOneDay int64   `json:"maxPlaysInOneDay"`
}

type WrappedFirstTrack struct {
	ID       string  `json:"id" db:"id"`
	Title    string  `json:"title" db:"title"`
	Artist   string  `json:"artist" db:"artist"`
	Album    string  `json:"album" db:"album"`
	AlbumID  string  `json:"albumId" db:"album_id"`
	Duration float32 `json:"duration" db:"duration"`
	PlayedAt int64   `json:"playedAt" db:"played_at"`
}

type WrappedArtist struct {
	ID           string `json:"id" db:"id"`
	Name         string `json:"name" db:"name"`
	PlayCount    int64  `json:"playCount" db:"play_count"`
	TotalMinutes int64  `json:"totalMinutes" db:"total_minutes"`
	Score        int64  `json:"score" db:"score"`
}

type WrappedAlbum struct {
	ID           string `json:"id" db:"id"`
	Name         string `json:"name" db:"name"`
	Artist       string `json:"artist" db:"artist"`
	Year         int    `json:"year" db:"year"`
	PlayCount    int64  `json:"playCount" db:"play_count"`
	UniqueTracks int64  `json:"uniqueTracks" db:"unique_tracks"`
	SongCount    int64  `json:"songCount" db:"song_count"`
}

type WrappedGenre struct {
	Name        string        `json:"name" db:"name"`
	PlayCount   int64         `json:"playCount" db:"play_count"`
	Percentage  float64       `json:"percentage"`
	SampleTrack *WrappedTrack `json:"sampleTrack,omitempty"`
}

type WrappedMonth struct {
	Month     int   `json:"month" db:"month"`
	PlayCount int64 `json:"playCount" db:"play_count"`
	Minutes   int64 `json:"minutes" db:"minutes"`
}

type WrappedHour struct {
	Hour      int   `json:"hour" db:"hour"`
	PlayCount int64 `json:"playCount" db:"play_count"`
}

type WrappedDay struct {
	Date      string `json:"date" db:"play_day"`
	PlayCount int64  `json:"playCount" db:"play_count"`
	Minutes   int64  `json:"minutes" db:"minutes"`
}

type WrappedEra struct {
	Decade     int     `json:"decade" db:"decade"`
	PlayCount  int64   `json:"playCount" db:"play_count"`
	Percentage float64 `json:"percentage"`
}

type WrappedSummary struct {
	Year                int                `json:"year"`
	UserName            string             `json:"userName"`
	AvailableYears      []int              `json:"availableYears"`
	TotalPlays          int64              `json:"totalPlays"`
	TotalMinutes        int64              `json:"totalMinutes"`
	UniqueTracks        int64              `json:"uniqueTracks"`
	UniqueArtists       int64              `json:"uniqueArtists"`
	UniqueAlbums        int64              `json:"uniqueAlbums"`
	UniqueGenres        int64              `json:"uniqueGenres"`
	FirstTrack          *WrappedFirstTrack `json:"firstTrack,omitempty"`
	MusicalAge          int                `json:"musicalAge"`
	PreviousMusicalAge  int                `json:"previousMusicalAge"`
	TopTracks           []WrappedTrack     `json:"topTracks"`
	TopArtists          []WrappedArtist    `json:"topArtists"`
	TopAlbums           []WrappedAlbum     `json:"topAlbums"`
	TopGenres           []WrappedGenre     `json:"topGenres"`
	MonthlyPlays        []WrappedMonth     `json:"monthlyPlays"`
	HourlyPlays         []WrappedHour      `json:"hourlyPlays"`
	LongestStreakDays   int                `json:"longestStreakDays"`
	MostActiveDay       *WrappedDay        `json:"mostActiveDay,omitempty"`
	BiggestDiscoveryDay *WrappedDay        `json:"biggestDiscoveryDay,omitempty"`
	TopEra              *WrappedEra        `json:"topEra,omitempty"`
	ListeningPersona    string             `json:"listeningPersona"`
}

type WrappedRepository interface {
	GetYears(ctx context.Context) ([]int, error)
	GetSummary(ctx context.Context, year int, tzOffsetSeconds int) (*WrappedSummary, error)
}
