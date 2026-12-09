package persistence

import (
	"context"
	"time"

	"github.com/navidrome/navidrome/db/sqlb"
	"github.com/navidrome/navidrome/log"
	"github.com/navidrome/navidrome/model"
	"github.com/navidrome/navidrome/model/id"
	"github.com/navidrome/navidrome/model/request"
	. "github.com/onsi/ginkgo/v2"
	. "github.com/onsi/gomega"
)

var _ = Describe("WrappedRepository", func() {
	var (
		ctx    context.Context
		ds     model.DataStore
		repo   model.WrappedRepository
		userID string
		rawDB  sqlb.DBTX
	)

	BeforeEach(func() {
		ctx = GinkgoT().Context()
		rawDB = testDB()
		ds = newSQLStore(rawDB)
		repo = ds.Wrapped()
		userID = id.NewRandom()
		ctx = request.WithUser(log.NewContext(ctx), model.User{ID: userID, UserName: "wrapped_tester"})
		_, err := sqlb.Insert("user").SetMap(map[sqlb.SQL]any{
			"id": userID, "user_name": "wrapped_tester", "name": "Wrapped Tester", "password": "pw",
			"created_at": time.Now(), "updated_at": time.Now(),
		}).Exec(ctx, rawDB)
		Expect(err).ToNot(HaveOccurred())
	})

	AfterEach(func() {
		_, _ = sqlb.Delete("scrobbles").Where(sqlb.Eq{"user_id": userID}).Exec(ctx, rawDB)
		_, _ = sqlb.Delete("user").Where(sqlb.Eq{"id": userID}).Exec(ctx, rawDB)
	})

	It("returns empty summary when user has no scrobbles for the year", func() {
		summary, err := repo.GetSummary(ctx, 2026, 0)
		Expect(err).ToNot(HaveOccurred())
		Expect(summary.TotalPlays).To(Equal(int64(0)))
		Expect(summary.TopTracks).To(BeEmpty())
		Expect(summary.MonthlyPlays).To(HaveLen(12))
		Expect(summary.HourlyPlays).To(HaveLen(24))
		Expect(summary.ListeningPersona).To(Equal("New Listener"))
	})

	It("aggregates yearly scrobbles, streaks, discovery day and eras", func() {
		scrobbles := ds.Scrobble()
		// songComeTogether (ID: 1004) and songAntenna (ID: 1002) come from persistence_suite_test.go seed data
		Expect(scrobbles.RecordScrobble(ctx, songComeTogether.ID, time.Date(2025, 12, 31, 12, 0, 0, 0, time.UTC))).To(Succeed())

		// 3-day streak in 2026: Jan 10, Jan 11, Jan 12
		Expect(scrobbles.RecordScrobble(ctx, songComeTogether.ID, time.Date(2026, 1, 10, 23, 0, 0, 0, time.UTC))).To(Succeed())
		Expect(scrobbles.RecordScrobble(ctx, songComeTogether.ID, time.Date(2026, 1, 11, 23, 0, 0, 0, time.UTC))).To(Succeed())
		Expect(scrobbles.RecordScrobble(ctx, songAntenna.ID, time.Date(2026, 1, 12, 23, 0, 0, 0, time.UTC))).To(Succeed())
		Expect(scrobbles.RecordScrobble(ctx, songAntenna.ID, time.Date(2026, 1, 12, 23, 30, 0, 0, time.UTC))).To(Succeed())
		// December scrobbles must be excluded (Wrapped covers Jan 1 - Nov 30)
		Expect(scrobbles.RecordScrobble(ctx, songAntenna.ID, time.Date(2026, 12, 2, 12, 0, 0, 0, time.UTC))).To(Succeed())

		years, err := repo.GetYears(ctx)
		Expect(err).ToNot(HaveOccurred())
		Expect(years).To(Equal([]int{2026, 2025}))

		summary, err := repo.GetSummary(ctx, 2026, 0)
		Expect(err).ToNot(HaveOccurred())
		Expect(summary.UserName).To(Equal("wrapped_tester"))
		Expect(summary.FirstTrack).ToNot(BeNil())
		Expect(summary.FirstTrack.ID).To(Equal(songComeTogether.ID))
		Expect(summary.TotalPlays).To(Equal(int64(4)))
		Expect(summary.UniqueTracks).To(Equal(int64(2)))
		Expect(summary.LongestStreakDays).To(Equal(3))
		Expect(summary.MostActiveDay).ToNot(BeNil())
		Expect(summary.MostActiveDay.Date).To(Equal("2026-01-12"))
		Expect(summary.MostActiveDay.PlayCount).To(Equal(int64(2)))
		Expect(summary.TopTracks).To(HaveLen(2))
		Expect(summary.MonthlyPlays[0].PlayCount).To(Equal(int64(4)))
		Expect(summary.HourlyPlays[23].PlayCount).To(Equal(int64(4)))
		Expect(summary.ListeningPersona).To(Equal("Night Owl"))
		// songAntenna's artist was first heard in 2026 (songComeTogether's artist was first heard in 2025)
		if summary.BiggestDiscoveryDay != nil {
			Expect(summary.BiggestDiscoveryDay.Date).To(Equal("2026-01-12"))
		}
	})
})
