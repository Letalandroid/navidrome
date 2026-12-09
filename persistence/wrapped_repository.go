package persistence

import (
	"context"
	"fmt"
	"math"
	"time"

	. "github.com/navidrome/navidrome/db/sqlb"
	"github.com/navidrome/navidrome/model"
)

type wrappedRepository struct {
	sqlRepository
}

func newWrappedRepository(db DBTX) model.WrappedRepository {
	return &wrappedRepository{newRepository[model.Scrobble](db, "scrobbles", tableConfig{})}
}

func (r *wrappedRepository) GetYears(ctx context.Context) ([]int, error) {
	userID := loggedUser(ctx).ID
	type yearRow struct {
		Year int `db:"year"`
	}
	sel := Select("DISTINCT CAST(strftime('%Y', submission_time, 'unixepoch') AS INTEGER) AS year").
		From("scrobbles").
		Where(Eq{"user_id": userID}).
		OrderBy("year DESC")
	rows, err := r.queryAll[[]yearRow](ctx, sel)
	if err != nil {
		return nil, fmt.Errorf("querying wrapped years: %w", err)
	}
	years := make([]int, 0, len(rows))
	for _, row := range rows {
		if row.Year > 0 {
			years = append(years, row.Year)
		}
	}
	return years, nil
}

func (r *wrappedRepository) GetSummary(ctx context.Context, year int, tzOffsetSeconds int) (*model.WrappedSummary, error) {
	user := loggedUser(ctx)
	userID := user.ID
	displayName := user.Name
	if displayName == "" {
		displayName = user.UserName
	}
	loc := time.FixedZone("client", tzOffsetSeconds)
	startUnix := time.Date(year, 1, 1, 0, 0, 0, 0, loc).Unix()
	// Wrapped covers Jan 1 through Nov 30 (before Dec 1)
	endUnix := time.Date(year, 12, 1, 0, 0, 0, 0, loc).Unix()

	availableYears, err := r.GetYears(ctx)
	if err != nil {
		return nil, err
	}

	summary := newEmptyWrappedSummary(year, displayName, availableYears)
	yearFilter := And{
		Eq{"s.user_id": userID},
		GtOrEq{"s.submission_time": startUnix},
		Lt{"s.submission_time": endUnix},
	}

	if err := r.populateTotals(ctx, summary, yearFilter); err != nil {
		return nil, err
	}
	if summary.TotalPlays == 0 {
		summary.ListeningPersona = "New Listener"
		return summary, nil
	}

	r.populateFirstAndAges(ctx, summary, userID, year, loc, yearFilter)
	if err := r.populateTopEntities(ctx, summary, yearFilter, tzOffsetSeconds); err != nil {
		return nil, err
	}
	if err := r.populateTimeStats(ctx, summary, userID, startUnix, endUnix, yearFilter, tzOffsetSeconds); err != nil {
		return nil, err
	}

	summary.ListeningPersona = deriveListeningPersona(summary)
	return summary, nil
}

func newEmptyWrappedSummary(year int, displayName string, availableYears []int) *model.WrappedSummary {
	summary := &model.WrappedSummary{
		Year:           year,
		UserName:       displayName,
		AvailableYears: availableYears,
		TopTracks:      []model.WrappedTrack{},
		TopArtists:     []model.WrappedArtist{},
		TopAlbums:      []model.WrappedAlbum{},
		TopGenres:      []model.WrappedGenre{},
		MonthlyPlays:   make([]model.WrappedMonth, 12),
		HourlyPlays:    make([]model.WrappedHour, 24),
	}
	for i := range 12 {
		summary.MonthlyPlays[i].Month = i + 1
	}
	for i := range 24 {
		summary.HourlyPlays[i].Hour = i
	}
	return summary
}

func (r *wrappedRepository) populateTotals(ctx context.Context, summary *model.WrappedSummary, yearFilter Sqlizer) error {
	type totalsRow struct {
		TotalPlays    int64 `db:"total_plays"`
		TotalMinutes  int64 `db:"total_minutes"`
		UniqueTracks  int64 `db:"unique_tracks"`
		UniqueArtists int64 `db:"unique_artists"`
		UniqueAlbums  int64 `db:"unique_albums"`
		UniqueGenres  int64 `db:"unique_genres"`
	}
	sel := Select(
		"COUNT(*) AS total_plays",
		"CAST(COALESCE(ROUND(SUM(mf.duration) / 60.0), 0) AS INTEGER) AS total_minutes",
		"COUNT(DISTINCT s.media_file_id) AS unique_tracks",
		"COUNT(DISTINCT NULLIF(mf.artist_id, '')) AS unique_artists",
		"COUNT(DISTINCT NULLIF(mf.album_id, '')) AS unique_albums",
		"COUNT(DISTINCT NULLIF(mf.genre, '')) AS unique_genres",
	).From("scrobbles s").
		Join("media_file mf ON mf.id = s.media_file_id").
		Where(yearFilter)

	totals, err := r.queryOne[totalsRow](ctx, sel)
	if err != nil {
		return fmt.Errorf("querying wrapped totals: %w", err)
	}
	summary.TotalPlays = totals.TotalPlays
	summary.TotalMinutes = totals.TotalMinutes
	summary.UniqueTracks = totals.UniqueTracks
	summary.UniqueArtists = totals.UniqueArtists
	summary.UniqueAlbums = totals.UniqueAlbums
	summary.UniqueGenres = totals.UniqueGenres
	return nil
}

func (r *wrappedRepository) populateFirstAndAges(ctx context.Context, summary *model.WrappedSummary, userID string, year int, loc *time.Location, yearFilter Sqlizer) {
	firstTrackSel := Select(
		"mf.id", "mf.title", "mf.artist", "mf.album", "mf.album_id", "mf.duration",
		"s.submission_time AS played_at",
	).From("scrobbles s").
		Join("media_file mf ON mf.id = s.media_file_id").
		Where(yearFilter).
		OrderBy("s.submission_time ASC").
		Limit(1)
	if firstTracks, err := r.queryAll[[]model.WrappedFirstTrack](ctx, firstTrackSel); err == nil && len(firstTracks) > 0 {
		ft := firstTracks[0]
		summary.FirstTrack = &ft
	}

	startUnix := time.Date(year, 1, 1, 0, 0, 0, 0, loc).Unix()
	endUnix := time.Date(year, 12, 1, 0, 0, 0, 0, loc).Unix()
	summary.MusicalAge = r.computeMusicalAge(ctx, userID, year, startUnix, endUnix)

	prevStart := time.Date(year-1, 1, 1, 0, 0, 0, 0, loc).Unix()
	prevEnd := time.Date(year-1, 12, 1, 0, 0, 0, 0, loc).Unix()
	summary.PreviousMusicalAge = r.computeMusicalAge(ctx, userID, year-1, prevStart, prevEnd)
}

func (r *wrappedRepository) populateTopEntities(ctx context.Context, summary *model.WrappedSummary, yearFilter Sqlizer, tzOffsetSeconds int) error {
	topTracksSel := Select(
		"mf.id", "mf.title", "mf.artist", "mf.album", "mf.album_id", "mf.duration",
		"COUNT(*) AS play_count",
	).ColumnExpr("MIN(CAST(strftime('%m', s.submission_time + ?, 'unixepoch') AS INTEGER)) AS first_played_month", tzOffsetSeconds).
		From("scrobbles s").
		Join("media_file mf ON mf.id = s.media_file_id").
		Where(yearFilter).
		GroupBy("mf.id, mf.title, mf.artist, mf.album, mf.album_id, mf.duration").
		OrderBy("play_count DESC, SUM(mf.duration) DESC, mf.title ASC").
		Limit(20)
	tracks, err := r.queryAll[[]model.WrappedTrack](ctx, topTracksSel)
	if err != nil {
		return fmt.Errorf("querying top tracks: %w", err)
	}
	for i := 0; i < len(tracks) && i < 3; i++ {
		type maxDayRow struct {
			PlayDay  string `db:"play_day"`
			MaxPlays int64  `db:"max_plays"`
		}
		maxDaySel := Select("COUNT(*) AS max_plays").
			ColumnExpr("date(s.submission_time + ?, 'unixepoch') AS play_day", tzOffsetSeconds).
			From("scrobbles s").
			Where(And{yearFilter, Eq{"s.media_file_id": tracks[i].ID}}).
			GroupBy("play_day").
			OrderBy("max_plays DESC").
			Limit(1)
		if rows, err := r.queryAll[[]maxDayRow](ctx, maxDaySel); err == nil && len(rows) > 0 {
			tracks[i].MaxPlaysInOneDay = rows[0].MaxPlays
		}
	}
	if len(tracks) > 0 {
		summary.TopTracks = tracks
	}

	topArtistsSel := Select(
		"a.id", "a.name",
		"COUNT(*) AS play_count",
		"CAST(COALESCE(ROUND(SUM(mf.duration) / 60.0), 0) AS INTEGER) AS total_minutes",
		"SUM(CASE WHEN mf.album_artist_id = '' OR mf.artist_id = mf.album_artist_id THEN 2 ELSE 1 END) AS score",
	).From("scrobbles s").
		Join("media_file mf ON mf.id = s.media_file_id").
		Join("artist a ON a.id = mf.artist_id").
		Where(And{yearFilter, NotEq{"mf.artist_id": ""}}).
		GroupBy("a.id, a.name").
		OrderBy("score DESC, play_count DESC, a.name ASC").
		Limit(10)
	if artists, err := r.queryAll[[]model.WrappedArtist](ctx, topArtistsSel); err != nil {
		return fmt.Errorf("querying top artists: %w", err)
	} else if len(artists) > 0 {
		summary.TopArtists = artists
	}

	topAlbumsSel := Select(
		"al.id", "al.name", "al.album_artist AS artist", "al.max_year AS year",
		"COUNT(*) AS play_count",
		"COUNT(DISTINCT mf.id) AS unique_tracks",
		"al.song_count",
	).From("scrobbles s").
		Join("media_file mf ON mf.id = s.media_file_id").
		Join("album al ON al.id = mf.album_id").
		Where(And{yearFilter, NotEq{"mf.album_id": ""}}).
		GroupBy("al.id, al.name, al.album_artist, al.max_year, al.song_count").
		OrderBy("(COUNT(DISTINCT mf.id) * 2 + COUNT(*)) DESC, play_count DESC, al.name ASC").
		Limit(10)
	if albums, err := r.queryAll[[]model.WrappedAlbum](ctx, topAlbumsSel); err != nil {
		return fmt.Errorf("querying top albums: %w", err)
	} else if len(albums) > 0 {
		summary.TopAlbums = albums
	}

	return r.populateTopGenres(ctx, summary, yearFilter)
}

func (r *wrappedRepository) populateTopGenres(ctx context.Context, summary *model.WrappedSummary, yearFilter Sqlizer) error {
	topGenresSel := Select("mf.genre AS name", "COUNT(*) AS play_count").
		From("scrobbles s").
		Join("media_file mf ON mf.id = s.media_file_id").
		Where(And{yearFilter, NotEq{"mf.genre": ""}}).
		GroupBy("mf.genre").
		OrderBy("play_count DESC, mf.genre ASC").
		Limit(6)
	genres, err := r.queryAll[[]model.WrappedGenre](ctx, topGenresSel)
	if err != nil {
		return fmt.Errorf("querying top genres: %w", err)
	}
	for i := range genres {
		genres[i].Percentage = math.Round(float64(genres[i].PlayCount)*1000.0/float64(summary.TotalPlays)) / 10.0
		sampleSel := Select(
			"mf.id", "mf.title", "mf.artist", "mf.album", "mf.album_id", "mf.duration",
			"COUNT(*) AS play_count", "0 AS first_played_month",
		).From("scrobbles s").
			Join("media_file mf ON mf.id = s.media_file_id").
			Where(And{yearFilter, Eq{"mf.genre": genres[i].Name}}).
			GroupBy("mf.id, mf.title, mf.artist, mf.album, mf.album_id, mf.duration").
			OrderBy("play_count DESC").
			Limit(1)
		if samples, err := r.queryAll[[]model.WrappedTrack](ctx, sampleSel); err == nil && len(samples) > 0 {
			t := samples[0]
			genres[i].SampleTrack = &t
		}
	}
	if len(genres) > 0 {
		summary.TopGenres = genres
	}
	return nil
}

func (r *wrappedRepository) populateTimeStats(ctx context.Context, summary *model.WrappedSummary, userID string, startUnix, endUnix int64, yearFilter Sqlizer, tzOffsetSeconds int) error {
	monthlySel := Select(
		"COUNT(*) AS play_count",
		"CAST(COALESCE(ROUND(SUM(mf.duration) / 60.0), 0) AS INTEGER) AS minutes",
	).ColumnExpr("CAST(strftime('%m', s.submission_time + ?, 'unixepoch') AS INTEGER) AS month", tzOffsetSeconds).
		From("scrobbles s").
		Join("media_file mf ON mf.id = s.media_file_id").
		Where(yearFilter).
		GroupBy("month").
		OrderBy("month ASC")
	months, err := r.queryAll[[]model.WrappedMonth](ctx, monthlySel)
	if err != nil {
		return fmt.Errorf("querying monthly plays: %w", err)
	}
	for _, m := range months {
		if m.Month >= 1 && m.Month <= 12 {
			summary.MonthlyPlays[m.Month-1] = m
		}
	}

	hourlySel := Select("COUNT(*) AS play_count").
		ColumnExpr("CAST(strftime('%H', s.submission_time + ?, 'unixepoch') AS INTEGER) AS hour", tzOffsetSeconds).
		From("scrobbles s").
		Where(yearFilter).
		GroupBy("hour").
		OrderBy("hour ASC")
	hours, err := r.queryAll[[]model.WrappedHour](ctx, hourlySel)
	if err != nil {
		return fmt.Errorf("querying hourly plays: %w", err)
	}
	for _, h := range hours {
		if h.Hour >= 0 && h.Hour <= 23 {
			summary.HourlyPlays[h.Hour] = h
		}
	}

	dailySel := Select(
		"COUNT(*) AS play_count",
		"CAST(COALESCE(ROUND(SUM(mf.duration) / 60.0), 0) AS INTEGER) AS minutes",
	).ColumnExpr("date(s.submission_time + ?, 'unixepoch') AS play_day", tzOffsetSeconds).
		From("scrobbles s").
		Join("media_file mf ON mf.id = s.media_file_id").
		Where(yearFilter).
		GroupBy("play_day").
		OrderBy("play_day ASC")
	if days, err := r.queryAll[[]model.WrappedDay](ctx, dailySel); err != nil {
		return fmt.Errorf("querying daily plays: %w", err)
	} else if len(days) > 0 {
		summary.LongestStreakDays, summary.MostActiveDay = computeStreakAndPeak(days)
	}

	discoverySel := Select(
		"COUNT(DISTINCT mf.artist_id) AS play_count",
		"0 AS minutes",
	).ColumnExpr("date(s.submission_time + ?, 'unixepoch') AS play_day", tzOffsetSeconds).
		From("scrobbles s").
		Join("media_file mf ON mf.id = s.media_file_id").
		Where(And{
			yearFilter,
			NotEq{"mf.artist_id": ""},
			Expr("NOT EXISTS (SELECT 1 FROM scrobbles s2 JOIN media_file mf2 ON mf2.id = s2.media_file_id WHERE s2.user_id = s.user_id AND mf2.artist_id = mf.artist_id AND s2.submission_time < ?)", startUnix),
			Expr("s.submission_time = (SELECT MIN(s3.submission_time) FROM scrobbles s3 JOIN media_file mf3 ON mf3.id = s3.media_file_id WHERE s3.user_id = s.user_id AND mf3.artist_id = mf.artist_id AND s3.submission_time >= ? AND s3.submission_time < ?)", startUnix, endUnix),
		}).
		GroupBy("play_day").
		OrderBy("play_count DESC, play_day ASC").
		Limit(1)
	if discDays, err := r.queryAll[[]model.WrappedDay](ctx, discoverySel); err != nil {
		return fmt.Errorf("querying discovery day: %w", err)
	} else if len(discDays) > 0 {
		d := discDays[0]
		summary.BiggestDiscoveryDay = &d
	}

	eraSel := Select(
		"(COALESCE(NULLIF(mf.release_year, 0), mf.year) / 10) * 10 AS decade",
		"COUNT(*) AS play_count",
	).From("scrobbles s").
		Join("media_file mf ON mf.id = s.media_file_id").
		Where(And{yearFilter, Gt{"COALESCE(NULLIF(mf.release_year, 0), mf.year)": 0}}).
		GroupBy("decade").
		OrderBy("play_count DESC, decade DESC").
		Limit(1)
	if eras, err := r.queryAll[[]model.WrappedEra](ctx, eraSel); err != nil {
		return fmt.Errorf("querying top era: %w", err)
	} else if len(eras) > 0 {
		era := eras[0]
		era.Percentage = math.Round(float64(era.PlayCount)*1000.0/float64(summary.TotalPlays)) / 10.0
		summary.TopEra = &era
	}
	return nil
}

func (r *wrappedRepository) computeMusicalAge(ctx context.Context, userID string, year int, startUnix, endUnix int64) int {
	type ageRow struct {
		AvgYear float64 `db:"avg_year"`
	}
	sel := Select("COALESCE(AVG(COALESCE(NULLIF(mf.release_year, 0), mf.year)), 0) AS avg_year").
		From("scrobbles s").
		Join("media_file mf ON mf.id = s.media_file_id").
		Where(And{
			Eq{"s.user_id": userID},
			GtOrEq{"s.submission_time": startUnix},
			Lt{"s.submission_time": endUnix},
			Gt{"COALESCE(NULLIF(mf.release_year, 0), mf.year)": 0},
		})
	row, err := r.queryOne[ageRow](ctx, sel)
	if err != nil || row.AvgYear <= 0 {
		return 0
	}
	age := int(math.Round(float64(year)-row.AvgYear)) + 18
	if age < 13 {
		return 13
	}
	if age > 95 {
		return 95
	}
	return age
}

func computeStreakAndPeak(days []model.WrappedDay) (int, *model.WrappedDay) {
	var bestStreak, curStreak int
	var prevDate time.Time
	var peak *model.WrappedDay

	for i := range days {
		d := &days[i]
		if peak == nil || d.PlayCount > peak.PlayCount {
			copyDay := *d
			peak = &copyDay
		}
		parsed, err := time.Parse("2006-01-02", d.Date)
		if err != nil {
			continue
		}
		if curStreak == 0 || parsed.Sub(prevDate) == 24*time.Hour {
			curStreak++
		} else {
			curStreak = 1
		}
		if curStreak > bestStreak {
			bestStreak = curStreak
		}
		prevDate = parsed
	}
	return bestStreak, peak
}

func deriveListeningPersona(s *model.WrappedSummary) string {
	var nightPlays, morningPlays int64
	for _, h := range s.HourlyPlays {
		if h.Hour >= 22 || h.Hour < 5 {
			nightPlays += h.PlayCount
		} else if h.Hour >= 5 && h.Hour < 11 {
			morningPlays += h.PlayCount
		}
	}
	if s.TotalPlays > 0 {
		if float64(nightPlays)/float64(s.TotalPlays) >= 0.35 {
			return "Night Owl"
		}
		if float64(morningPlays)/float64(s.TotalPlays) >= 0.35 {
			return "Early Bird"
		}
		if len(s.TopArtists) > 0 && float64(s.TopArtists[0].PlayCount)/float64(s.TotalPlays) >= 0.25 {
			return "Superfan"
		}
	}
	if s.UniqueGenres >= 10 {
		return "Genre Explorer"
	}
	if len(s.TopAlbums) > 0 && s.TopAlbums[0].UniqueTracks >= 8 {
		return "Album Purist"
	}
	return "Music Lover"
}

var _ model.WrappedRepository = (*wrappedRepository)(nil)
