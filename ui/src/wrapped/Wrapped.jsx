import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { useParams, useHistory } from 'react-router-dom'
import { useDispatch } from 'react-redux'
import { Title, useNotify, useTranslate } from 'react-admin'
import {
  Box,
  Button,
  Chip,
  CircularProgress,
  IconButton,
  MenuItem,
  Select,
  Typography,
  makeStyles,
} from '@material-ui/core'
import {
  MdChevronLeft,
  MdChevronRight,
  MdDownload,
  MdPause,
  MdPlayArrow,
  MdAutoAwesome,
  MdMusicNote,
  MdPlaylistAdd,
} from 'react-icons/md'
import { useDirectDataProvider } from '../dataProvider'
import { playTracks } from '../actions'
import subsonic from '../subsonic'

const SLIDE_DURATION_MS = 8500
const GRADIENTS = [
  'linear-gradient(135deg, #0d0a1a 0%, #2a1758 48%, #4c2a85 100%)',
  'linear-gradient(135deg, #16161a 0%, #2c1624 50%, #ff5f6d 100%)',
  'linear-gradient(135deg, #0b1d26 0%, #16425b 48%, #1db954 100%)',
  'linear-gradient(135deg, #141229 0%, #3b2d7a 52%, #7f7fd5 100%)',
  'linear-gradient(135deg, #1f1118 0%, #5c1f30 50%, #e06356 100%)',
  'linear-gradient(135deg, #141416 0%, #2d1e2f 50%, #f77f00 100%)',
  'linear-gradient(135deg, #101622 0%, #2b3a67 50%, #669bbc 100%)',
  'linear-gradient(135deg, #0b0f19 0%, #1d3557 50%, #1db954 100%)',
]

const MONTH_NAMES = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
]

const useStyles = makeStyles((theme) => ({
  '@keyframes floatOrbA': {
    '0%, 100%': { transform: 'translate(0px, 0px) scale(1)' },
    '50%': { transform: 'translate(28px, -24px) scale(1.15)' },
  },
  '@keyframes floatOrbB': {
    '0%, 100%': { transform: 'translate(0px, 0px) scale(1)' },
    '50%': { transform: 'translate(-24px, 22px) scale(1.12)' },
  },
  '@keyframes slideUpFade': {
    '0%': { opacity: 0, transform: 'translateY(26px) scale(0.97)' },
    '100%': { opacity: 1, transform: 'translateY(0) scale(1)' },
  },
  '@keyframes popIn': {
    '0%': { opacity: 0, transform: 'scale(0.8)' },
    '70%': { opacity: 1, transform: 'scale(1.05)' },
    '100%': { opacity: 1, transform: 'scale(1)' },
  },
  '@keyframes coverGlow': {
    '0%, 100%': {
      transform: 'translateY(0px)',
      boxShadow: '0 14px 36px rgba(0, 0, 0, 0.5)',
    },
    '50%': {
      transform: 'translateY(-6px)',
      boxShadow: '0 22px 48px rgba(29, 185, 84, 0.45)',
    },
  },
  '@keyframes eqBounce': {
    '0%, 100%': { transform: 'scaleY(0.35)' },
    '50%': { transform: 'scaleY(1)' },
  },
  '@keyframes shimmerPack': {
    '0%': { backgroundPosition: '0% 50%' },
    '50%': { backgroundPosition: '100% 50%' },
    '100%': { backgroundPosition: '0% 50%' },
  },
  root: {
    minHeight: 'calc(100vh - 110px)',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    padding: theme.spacing(2),
  },
  topControls: {
    width: '100%',
    maxWidth: 480,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: theme.spacing(1.5),
  },
  yearSelect: {
    color: theme.palette.text.primary,
    fontWeight: 700,
  },
  storyCard: {
    position: 'relative',
    width: '100%',
    maxWidth: 480,
    minHeight: 650,
    borderRadius: 28,
    padding: theme.spacing(3),
    color: '#fff',
    boxShadow: '0 24px 60px rgba(0, 0, 0, 0.5)',
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'space-between',
    overflow: 'hidden',
    transition: 'background 0.65s ease',
  },
  orbA: {
    position: 'absolute',
    width: 240,
    height: 240,
    borderRadius: '50%',
    background:
      'radial-gradient(circle, rgba(255,255,255,0.22) 0%, transparent 70%)',
    top: -60,
    right: -60,
    pointerEvents: 'none',
    animation: '$floatOrbA 7s ease-in-out infinite',
  },
  orbB: {
    position: 'absolute',
    width: 220,
    height: 220,
    borderRadius: '50%',
    background:
      'radial-gradient(circle, rgba(29,185,84,0.28) 0%, transparent 70%)',
    bottom: -70,
    left: -50,
    pointerEvents: 'none',
    animation: '$floatOrbB 9s ease-in-out infinite',
  },
  slideStage: {
    position: 'relative',
    zIndex: 1,
    animation: '$slideUpFade 0.55s cubic-bezier(0.22, 1, 0.36, 1) both',
  },
  progressRow: {
    position: 'relative',
    zIndex: 1,
    display: 'flex',
    gap: 6,
    marginBottom: theme.spacing(2),
  },
  progressTrack: {
    flex: 1,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.25)',
    cursor: 'pointer',
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: '#fff',
    transition: 'width 0.1s linear',
  },
  headerRow: {
    position: 'relative',
    zIndex: 1,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: theme.spacing(2),
  },
  nowPlayingPill: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6,
    padding: '4px 12px',
    borderRadius: 999,
    backgroundColor: 'rgba(0,0,0,0.35)',
    backdropFilter: 'blur(6px)',
    maxWidth: 280,
  },
  eqGroup: {
    display: 'inline-flex',
    alignItems: 'flex-end',
    gap: 3,
    height: 14,
  },
  eqBar: {
    width: 3,
    height: '100%',
    borderRadius: 2,
    backgroundColor: '#1db954',
    transformOrigin: 'bottom',
    animation: '$eqBounce 0.9s ease-in-out infinite',
  },
  bigStat: {
    fontSize: '3.6rem',
    fontWeight: 900,
    lineHeight: 1.05,
    letterSpacing: '-0.03em',
    animation: '$popIn 0.6s cubic-bezier(0.22, 1, 0.36, 1) both',
  },
  coverArt: {
    width: 156,
    height: 156,
    borderRadius: 16,
    objectFit: 'cover',
    marginBottom: theme.spacing(1.5),
    animation: '$coverGlow 3.6s ease-in-out infinite',
  },
  listItem: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '9px 14px',
    borderRadius: 12,
    backgroundColor: 'rgba(0,0,0,0.28)',
    backdropFilter: 'blur(6px)',
    marginBottom: 8,
    animation: '$slideUpFade 0.45s cubic-bezier(0.22, 1, 0.36, 1) both',
  },
  quizButton: {
    borderRadius: 999,
    border: '1px solid rgba(255,255,255,0.45)',
    color: '#fff',
    backgroundColor: 'rgba(0,0,0,0.3)',
    textTransform: 'none',
    fontWeight: 700,
    padding: '8px 20px',
    marginBottom: 10,
    '&:hover': {
      backgroundColor: 'rgba(255,255,255,0.18)',
    },
  },
  envelope: {
    width: '100%',
    minHeight: 330,
    borderRadius: 20,
    padding: theme.spacing(3),
    background:
      'linear-gradient(125deg, #d8f3dc 0%, #f8edeb 30%, #cdb4db 60%, #bde0fe 100%)',
    backgroundSize: '200% 200%',
    animation: '$shimmerPack 4s ease infinite, $popIn 0.55s ease both',
    color: '#111',
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'space-between',
    cursor: 'pointer',
    boxShadow: '0 20px 50px rgba(0,0,0,0.45)',
    userSelect: 'none',
  },
  barRow: {
    display: 'flex',
    alignItems: 'flex-end',
    gap: 4,
    height: 92,
    marginTop: theme.spacing(1.5),
  },
  monthCol: {
    flex: 1,
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    height: '100%',
    justifyContent: 'flex-end',
  },
  monthBar: {
    width: '100%',
    borderRadius: '4px 4px 0 0',
    background: 'linear-gradient(180deg, #1ed760 0%, #1db954 100%)',
    minHeight: 4,
    transition: 'height 0.5s ease',
  },
  navFooter: {
    position: 'relative',
    zIndex: 1,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: theme.spacing(2),
  },
  personaChip: {
    backgroundColor: 'rgba(255,255,255,0.2)',
    color: '#fff',
    fontWeight: 700,
    backdropFilter: 'blur(4px)',
  },
  greenBtn: {
    marginTop: theme.spacing(1),
    borderRadius: 24,
    backgroundColor: '#1db954',
    color: '#000',
    fontWeight: 800,
    textTransform: 'none',
    '&:hover': {
      backgroundColor: '#1ed760',
    },
  },
}))

const downloadWrappedCard = (summary) => {
  const canvas = document.createElement('canvas')
  canvas.width = 900
  canvas.height = 1200
  const ctx = canvas.getContext('2d')
  if (!ctx) return

  const grad = ctx.createLinearGradient(0, 0, 900, 1200)
  grad.addColorStop(0, '#120826')
  grad.addColorStop(0.55, '#3b1d7a')
  grad.addColorStop(1, '#ff2e7e')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, 900, 1200)

  ctx.fillStyle = '#ffffff'
  ctx.font = 'bold 54px sans-serif'
  ctx.fillText(`Navidrome Wrapped ${summary.year}`, 64, 110)

  ctx.font = '600 28px sans-serif'
  ctx.fillStyle = 'rgba(255,255,255,0.85)'
  ctx.fillText(
    `${summary.userName} · ${summary.listeningPersona}${summary.musicalAge ? ` · Age ${summary.musicalAge}` : ''}`,
    64,
    162,
  )

  ctx.fillStyle = '#ffffff'
  ctx.font = 'bold 78px sans-serif'
  ctx.fillText(`${summary.totalMinutes.toLocaleString()} min`, 64, 280)
  ctx.font = '500 28px sans-serif'
  ctx.fillStyle = 'rgba(255,255,255,0.85)'
  ctx.fillText(
    `${summary.totalPlays.toLocaleString()} plays · ${summary.uniqueTracks} tracks · ${summary.uniqueArtists} artists`,
    64,
    325,
  )

  const drawSection = (title, items, startY) => {
    ctx.fillStyle = 'rgba(255,255,255,0.75)'
    ctx.font = 'bold 26px sans-serif'
    ctx.fillText(title, 64, startY)
    ctx.fillStyle = '#ffffff'
    ctx.font = '600 30px sans-serif'
    items.slice(0, 5).forEach((item, idx) => {
      ctx.fillText(`${idx + 1}. ${item}`, 64, startY + 48 + idx * 44)
    })
  }

  drawSection(
    'TOP ARTISTS',
    summary.topArtists.map((a) => `${a.name} (${a.playCount})`),
    410,
  )
  drawSection(
    'TOP TRACKS',
    summary.topTracks.map((t) => `${t.title} — ${t.artist}`),
    720,
  )

  ctx.fillStyle = 'rgba(255,255,255,0.7)'
  ctx.font = '500 24px sans-serif'
  ctx.fillText(
    `Longest streak: ${summary.longestStreakDays} days${summary.topEra ? ` · Top Era: ${summary.topEra.decade}s` : ''}`,
    64,
    1090,
  )

  const link = document.createElement('a')
  link.download = `navidrome-wrapped-${summary.year}.png`
  link.href = canvas.toDataURL('image/png')
  link.click()
}

const Wrapped = () => {
  const classes = useStyles()
  const translate = useTranslate()
  const notify = useNotify()
  const dataProvider = useDirectDataProvider()
  const dispatch = useDispatch()
  const history = useHistory()
  const { year: routeYear } = useParams()
  const currentYear = new Date().getFullYear()
  const selectedYear = routeYear ? parseInt(routeYear, 10) : currentYear
  const now = new Date()
  const isWrappedWindow =
    now.getMonth() === 11 && now.getDate() >= 1 && now.getDate() <= 15

  const [summary, setSummary] = useState(null)
  const [loading, setLoading] = useState(isWrappedWindow)
  const [error, setError] = useState(null)
  const [slide, setSlide] = useState(0)
  const [paused, setPaused] = useState(false)
  const [progress, setProgress] = useState(0)
  const [ageRevealed, setAgeRevealed] = useState(false)
  const [envelopeOpen, setEnvelopeOpen] = useState(false)
  const [savingPlaylist, setSavingPlaylist] = useState(false)

  const totalSlides = 8

  useEffect(() => {
    if (!isWrappedWindow) return
    let active = true
    setLoading(true)
    setError(null)
    const tzOffset = -new Date().getTimezoneOffset() * 60
    dataProvider
      .getWrapped(selectedYear, tzOffset)
      .then(({ data }) => {
        if (!active) return
        setSummary(data)
        setSlide(0)
        setProgress(0)
        setAgeRevealed(false)
        setEnvelopeOpen(false)
      })
      .catch((err) => {
        if (!active) return
        setError(err.message || 'Failed to load Wrapped')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [selectedYear, dataProvider, isWrappedWindow])

  const nextSlide = useCallback(() => {
    setSlide((s) => (s + 1) % totalSlides)
    setProgress(0)
  }, [])

  const prevSlide = useCallback(() => {
    setSlide((s) => (s - 1 + totalSlides) % totalSlides)
    setProgress(0)
  }, [])

  useEffect(() => {
    if (paused || loading || !summary || summary.totalPlays === 0) return
    const tickMs = 100
    const timer = setInterval(() => {
      setProgress((p) => {
        const next = p + (tickMs / SLIDE_DURATION_MS) * 100
        if (next >= 100) {
          setSlide((s) => (s + 1) % totalSlides)
          return 0
        }
        return next
      })
    }, tickMs)
    return () => clearInterval(timer)
  }, [paused, loading, summary])

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'ArrowRight') nextSlide()
      else if (e.key === 'ArrowLeft') prevSlide()
      else if (e.key === ' ') {
        e.preventDefault()
        setPaused((p) => !p)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [nextSlide, prevSlide])

  const yearOptions = useMemo(() => {
    const years = new Set(summary?.availableYears || [])
    years.add(selectedYear)
    return Array.from(years).sort((a, b) => b - a)
  }, [summary, selectedYear])

  const maxMonthPlays = useMemo(() => {
    if (!summary?.monthlyPlays?.length) return 1
    return Math.max(1, ...summary.monthlyPlays.map((m) => m.playCount))
  }, [summary])

  const peakHour = useMemo(() => {
    if (!summary?.hourlyPlays?.length) return null
    return summary.hourlyPlays.reduce((best, h) =>
      h.playCount > best.playCount ? h : best,
    )
  }, [summary])

  const playTrackItem = useCallback(
    (track) => {
      if (!track?.id) return
      dispatch(
        playTracks(
          {
            [track.id]: {
              id: track.id,
              title: track.title,
              artist: track.artist,
              album: track.album,
              albumId: track.albumId,
              duration: track.duration,
            },
          },
          [track.id],
          track.id,
        ),
      )
    },
    [dispatch],
  )

  const handleSaveTopPlaylist = useCallback(async () => {
    if (!summary?.topTracks?.length || savingPlaylist) return
    setSavingPlaylist(true)
    try {
      const { data: created } = await dataProvider.create('playlist', {
        data: {
          name: `Your Top Songs ${summary.year}`,
          comment: `Generated by Navidrome Wrapped ${summary.year}`,
          public: false,
        },
      })
      await dataProvider.addToPlaylist(created.id, {
        ids: summary.topTracks.map((t) => t.id),
      })
      notify(translate('wrapped.playlistCreated', { year: summary.year }), {
        type: 'info',
      })
    } catch (e) {
      notify(e.message || 'Error creating playlist', { type: 'warning' })
    } finally {
      setSavingPlaylist(false)
    }
  }, [summary, savingPlaylist, dataProvider, notify, translate])

  const pillTrack = useMemo(() => {
    if (!summary) return null
    if (slide === 1 && summary.firstTrack) return summary.firstTrack
    if (slide === 4 && summary.topGenres?.[0]?.sampleTrack) {
      return summary.topGenres[0].sampleTrack
    }
    return summary.topTracks?.[0] || null
  }, [summary, slide])

  if (!isWrappedWindow) {
    return (
      <Box className={classes.root}>
        <Title title={translate('menu.wrapped.name')} />
        <Box
          className={classes.storyCard}
          style={{ background: GRADIENTS[0], minHeight: 340 }}
        >
          <Box my="auto" textAlign="center" className={classes.slideStage}>
            <MdAutoAwesome size={56} />
            <Typography variant="h5" gutterBottom style={{ fontWeight: 800 }}>
              Navidrome Wrapped
            </Typography>
            <Typography variant="body1" style={{ opacity: 0.9 }}>
              Wrapped is available from December 1 to December 15 (covering
              January 1 – November 30).
            </Typography>
          </Box>
        </Box>
      </Box>
    )
  }

  if (loading) {
    return (
      <Box className={classes.root}>
        <Title title={translate('menu.wrapped.name')} />
        <CircularProgress />
      </Box>
    )
  }

  if (error) {
    return (
      <Box className={classes.root}>
        <Title title={translate('menu.wrapped.name')} />
        <Typography color="error">{error}</Typography>
      </Box>
    )
  }

  const renderSlideContent = () => {
    if (!summary || summary.totalPlays === 0) {
      return (
        <Box my="auto" textAlign="center" className={classes.slideStage}>
          <MdAutoAwesome size={56} />
          <Typography variant="h4" gutterBottom style={{ fontWeight: 800 }}>
            {translate('wrapped.emptyTitle', { year: selectedYear })}
          </Typography>
          <Typography variant="body1" style={{ opacity: 0.85 }}>
            {translate('wrapped.emptySubtitle')}
          </Typography>
        </Box>
      )
    }

    switch (slide) {
      case 0:
        return (
          <Box
            key="slide-0"
            my="auto"
            textAlign="center"
            className={classes.slideStage}
          >
            <Chip
              icon={<MdMusicNote style={{ color: '#fff' }} />}
              label={summary.listeningPersona}
              className={classes.personaChip}
              style={{ marginBottom: 20 }}
            />
            <Typography
              variant="h3"
              style={{ fontWeight: 900, letterSpacing: '-0.02em' }}
              gutterBottom
            >
              {translate('wrapped.getReady', { name: summary.userName })}
            </Typography>
            <Typography variant="h6" style={{ opacity: 0.85 }}>
              {translate('wrapped.getReadySub', { year: summary.year })}
            </Typography>
          </Box>
        )
      case 1: {
        const ft = summary.firstTrack
        const playedDate = ft
          ? new Date(ft.playedAt * 1000).toLocaleString(undefined, {
              month: 'long',
              day: 'numeric',
              hour: '2-digit',
              minute: '2-digit',
            })
          : ''
        return (
          <Box
            key="slide-1"
            my="auto"
            textAlign="center"
            className={classes.slideStage}
          >
            {ft && (
              <>
                <img
                  src={subsonic.getCoverArtUrl(ft, 300)}
                  alt={ft.title}
                  className={classes.coverArt}
                />
                <Typography
                  variant="subtitle2"
                  style={{ fontWeight: 700, opacity: 0.9 }}
                >
                  {playedDate}
                </Typography>
                <Typography variant="overline" display="block">
                  {translate('wrapped.firstTrackLabel', { year: summary.year })}
                </Typography>
                <Typography variant="h4" style={{ fontWeight: 900 }}>
                  {ft.title}
                </Typography>
                <Typography variant="h6" style={{ opacity: 0.85 }}>
                  {ft.artist}
                </Typography>
                <Button
                  size="small"
                  startIcon={<MdPlayArrow />}
                  onClick={() => playTrackItem(ft)}
                  className={classes.greenBtn}
                >
                  Play
                </Button>
              </>
            )}
          </Box>
        )
      }
      case 2:
        return (
          <Box
            key="slide-2"
            my="auto"
            textAlign="center"
            className={classes.slideStage}
          >
            <Typography variant="overline" display="block" gutterBottom>
              {translate('wrapped.yourYearInMusic', { year: summary.year })}
            </Typography>
            <Typography className={classes.bigStat}>
              {summary.totalMinutes.toLocaleString()}
            </Typography>
            <Typography variant="h5" style={{ fontWeight: 800, marginTop: 4 }}>
              {translate('wrapped.minutesListened')}
            </Typography>
            <Typography variant="body1" style={{ opacity: 0.9, marginTop: 16 }}>
              {translate('wrapped.playsAndVariety', {
                plays: summary.totalPlays.toLocaleString(),
                tracks: summary.uniqueTracks.toLocaleString(),
                artists: summary.uniqueArtists.toLocaleString(),
              })}
            </Typography>
          </Box>
        )
      case 3:
        return (
          <Box
            key="slide-3"
            my="auto"
            textAlign="center"
            className={classes.slideStage}
          >
            {summary.previousMusicalAge > 0 && !ageRevealed ? (
              <>
                <Typography variant="subtitle1" style={{ fontWeight: 700 }}>
                  {translate('wrapped.musicalAgePrev')}
                </Typography>
                <Typography className={classes.bigStat}>
                  {summary.previousMusicalAge}
                </Typography>
                <Typography
                  variant="body1"
                  style={{ margin: '18px 0 14px', opacity: 0.9 }}
                >
                  {translate('wrapped.musicalAgeQuestion')}
                </Typography>
                <Box display="flex" flexDirection="column" alignItems="center">
                  {['ageYounger', 'ageSame', 'ageOlder'].map((k) => (
                    <Button
                      key={k}
                      fullWidth
                      onClick={() => setAgeRevealed(true)}
                      className={classes.quizButton}
                      style={{ maxWidth: 280 }}
                    >
                      {translate(`wrapped.${k}`)}
                    </Button>
                  ))}
                </Box>
              </>
            ) : (
              <>
                <Typography variant="overline" display="block">
                  {translate('wrapped.musicalAgeTitle')}
                </Typography>
                <Typography className={classes.bigStat}>
                  {summary.musicalAge || '—'}
                </Typography>
                {summary.topEra && (
                  <Typography
                    variant="h6"
                    style={{ marginTop: 12, opacity: 0.9 }}
                  >
                    {translate('wrapped.topEra', {
                      decade: summary.topEra.decade,
                      pct: summary.topEra.percentage,
                    })}
                  </Typography>
                )}
              </>
            )}
          </Box>
        )
      case 4:
        return (
          <Box key="slide-4" my="auto" className={classes.slideStage}>
            <Typography variant="h5" style={{ fontWeight: 900 }} gutterBottom>
              {translate('wrapped.genresCount', {
                count: summary.uniqueGenres,
              })}
            </Typography>
            <Typography variant="overline" display="block" gutterBottom>
              {translate('wrapped.topGenres')}
            </Typography>
            {summary.topGenres.slice(0, 5).map((g, idx) => (
              <Box
                key={g.name}
                className={classes.listItem}
                style={{ animationDelay: `${idx * 80}ms` }}
              >
                <Typography style={{ fontWeight: idx === 0 ? 800 : 600 }}>
                  <strong>{idx + 1}</strong> · {g.name} ({g.percentage}%)
                </Typography>
                {g.sampleTrack && (
                  <IconButton
                    size="small"
                    onClick={() => playTrackItem(g.sampleTrack)}
                    style={{ color: '#fff' }}
                    aria-label={`Play ${g.name}`}
                  >
                    <MdPlayArrow />
                  </IconButton>
                )}
              </Box>
            ))}
          </Box>
        )
      case 5: {
        const topTrack = summary.topTracks[0]
        return (
          <Box key="slide-5" my="auto" className={classes.slideStage}>
            <Typography variant="overline" display="block" gutterBottom>
              {translate('wrapped.topSongs')}
            </Typography>
            {topTrack && (
              <Box mb={1.5} textAlign="center">
                <img
                  src={subsonic.getCoverArtUrl(topTrack, 300)}
                  alt={topTrack.title}
                  className={classes.coverArt}
                />
                <Typography variant="h5" style={{ fontWeight: 900 }}>
                  {topTrack.title}
                </Typography>
                <Typography variant="subtitle2" style={{ opacity: 0.9 }}>
                  {topTrack.artist}
                </Typography>
                <Typography
                  variant="caption"
                  display="block"
                  style={{ opacity: 0.85, marginTop: 4 }}
                >
                  {translate('wrapped.topSongMilestone', {
                    month:
                      MONTH_NAMES[(topTrack.firstPlayedMonth || 1) - 1] ||
                      'Jan',
                    count: topTrack.playCount,
                  })}
                </Typography>
              </Box>
            )}
            {summary.topTracks.slice(0, 4).map((t, idx) => (
              <Box
                key={t.id}
                className={classes.listItem}
                style={{ animationDelay: `${idx * 70}ms` }}
              >
                <Box style={{ maxWidth: '72%' }}>
                  <Typography noWrap style={{ fontWeight: 700 }}>
                    #{idx + 1} {t.title} — {t.artist}
                  </Typography>
                  {idx > 0 && t.maxPlaysInOneDay > 1 && (
                    <Typography variant="caption" style={{ opacity: 0.78 }}>
                      {translate('wrapped.topSongDayPeak', {
                        count: t.maxPlaysInOneDay,
                      })}
                    </Typography>
                  )}
                </Box>
                <Typography variant="body2">{t.playCount}</Typography>
              </Box>
            ))}
            <Box textAlign="center">
              <Button
                size="small"
                startIcon={<MdPlaylistAdd />}
                disabled={savingPlaylist}
                onClick={handleSaveTopPlaylist}
                className={classes.greenBtn}
              >
                {translate('wrapped.addPlaylist')}
              </Button>
            </Box>
          </Box>
        )
      }
      case 6:
        return (
          <Box key="slide-6" my="auto" className={classes.slideStage}>
            {!envelopeOpen ? (
              <Box
                className={classes.envelope}
                onClick={() => setEnvelopeOpen(true)}
                role="button"
                tabIndex={0}
              >
                <Box display="flex" justifyContent="space-between">
                  <Typography variant="h3" style={{ fontWeight: 900 }}>
                    {translate('wrapped.envelopeTitle')}
                  </Typography>
                  <Typography
                    variant="caption"
                    style={{
                      writingMode: 'vertical-rl',
                      fontWeight: 900,
                      letterSpacing: 2,
                    }}
                  >
                    WRAPPED {summary.year}
                  </Typography>
                </Box>
                <Box
                  display="flex"
                  justifyContent="space-between"
                  alignItems="center"
                >
                  <Typography variant="overline" style={{ fontWeight: 800 }}>
                    {translate('wrapped.envelopeTap')}
                  </Typography>
                  <Typography variant="caption" style={{ fontWeight: 800 }}>
                    n.º 1-5
                  </Typography>
                </Box>
              </Box>
            ) : (
              <>
                <Typography variant="overline" display="block" gutterBottom>
                  {translate('wrapped.topArtists')}
                </Typography>
                {summary.topArtists[0] && (
                  <Box mb={2}>
                    <Typography className={classes.bigStat}>
                      {summary.topArtists[0].name}
                    </Typography>
                    <Typography variant="subtitle1" style={{ opacity: 0.85 }}>
                      {summary.topArtists[0].playCount} plays ·{' '}
                      {summary.topArtists[0].totalMinutes} min
                    </Typography>
                  </Box>
                )}
                {summary.topArtists.slice(0, 5).map((a, idx) => (
                  <Box
                    key={a.id}
                    className={classes.listItem}
                    style={{ animationDelay: `${idx * 80}ms` }}
                  >
                    <Typography noWrap style={{ maxWidth: '70%' }}>
                      <strong>#{idx + 1}</strong> {a.name}
                    </Typography>
                    <Typography variant="body2">
                      {a.playCount} ({a.totalMinutes}m)
                    </Typography>
                  </Box>
                ))}
              </>
            )}
          </Box>
        )
      case 7:
      default:
        return (
          <Box
            key="slide-7"
            my="auto"
            textAlign="center"
            className={classes.slideStage}
          >
            <Typography variant="overline" display="block">
              NAVIDROME WRAPPED {summary.year}
            </Typography>
            <Typography variant="h4" style={{ fontWeight: 900 }} gutterBottom>
              {summary.listeningPersona}
            </Typography>
            <Box className={classes.barRow}>
              {summary.monthlyPlays.map((m) => (
                <Box key={m.month} className={classes.monthCol}>
                  <Box
                    className={classes.monthBar}
                    style={{
                      height: `${Math.max(4, (m.playCount / maxMonthPlays) * 70)}px`,
                    }}
                  />
                  <Typography variant="caption" style={{ fontSize: 10 }}>
                    {MONTH_NAMES[m.month - 1]}
                  </Typography>
                </Box>
              ))}
            </Box>
            <Box mt={1.5} mb={1.5}>
              <Typography variant="body2">
                {translate('wrapped.streak', {
                  days: summary.longestStreakDays,
                })}
                {peakHour
                  ? ` · ${translate('wrapped.peakHour', { hour: peakHour.hour })}`
                  : ''}
              </Typography>
              {summary.biggestDiscoveryDay && (
                <Typography variant="body2" style={{ opacity: 0.88 }}>
                  {translate('wrapped.discoveryDay', {
                    date: summary.biggestDiscoveryDay.date,
                    count: summary.biggestDiscoveryDay.playCount,
                  })}
                </Typography>
              )}
            </Box>
            <Button
              variant="contained"
              color="secondary"
              startIcon={<MdDownload />}
              onClick={() => downloadWrappedCard(summary)}
              style={{ borderRadius: 24, fontWeight: 700 }}
            >
              {translate('wrapped.downloadCard')}
            </Button>
          </Box>
        )
    }
  }

  return (
    <Box className={classes.root}>
      <Title title={translate('menu.wrapped.name')} />
      <Box className={classes.topControls}>
        <Typography variant="h6" style={{ fontWeight: 700 }}>
          {translate('menu.wrapped.name')}
        </Typography>
        <Select
          value={selectedYear}
          onChange={(e) => history.push(`/wrapped/${e.target.value}`)}
          className={classes.yearSelect}
        >
          {yearOptions.map((y) => (
            <MenuItem key={y} value={y}>
              {y}
            </MenuItem>
          ))}
        </Select>
      </Box>

      <Box
        className={classes.storyCard}
        style={{ background: GRADIENTS[slide % GRADIENTS.length] }}
      >
        <Box className={classes.orbA} />
        <Box className={classes.orbB} />
        <Box>
          <Box className={classes.progressRow}>
            {Array.from({ length: totalSlides }).map((_, idx) => (
              <Box
                key={idx}
                className={classes.progressTrack}
                onClick={() => {
                  setSlide(idx)
                  setProgress(0)
                }}
              >
                <Box
                  className={classes.progressFill}
                  style={{
                    width:
                      idx < slide
                        ? '100%'
                        : idx === slide
                          ? `${progress}%`
                          : '0%',
                  }}
                />
              </Box>
            ))}
          </Box>
          <Box className={classes.headerRow}>
            <Box
              className={classes.nowPlayingPill}
              onClick={() => pillTrack && playTrackItem(pillTrack)}
              style={{ cursor: pillTrack ? 'pointer' : 'default' }}
            >
              <Box className={classes.eqGroup}>
                <Box
                  className={classes.eqBar}
                  style={{ animationDelay: '0ms' }}
                />
                <Box
                  className={classes.eqBar}
                  style={{ animationDelay: '220ms' }}
                />
                <Box
                  className={classes.eqBar}
                  style={{ animationDelay: '440ms' }}
                />
              </Box>
              <Typography variant="caption" noWrap style={{ fontWeight: 700 }}>
                {pillTrack
                  ? `${pillTrack.title} · ${pillTrack.artist}`
                  : `NAVIDROME · ${selectedYear}`}
              </Typography>
            </Box>
            <IconButton
              size="small"
              onClick={() => setPaused((p) => !p)}
              style={{ color: '#fff' }}
              aria-label={paused ? 'Play' : 'Pause'}
            >
              {paused ? <MdPlayArrow /> : <MdPause />}
            </IconButton>
          </Box>
        </Box>

        {renderSlideContent()}

        <Box className={classes.navFooter}>
          <IconButton
            onClick={prevSlide}
            style={{ color: '#fff' }}
            aria-label="Previous slide"
          >
            <MdChevronLeft />
          </IconButton>
          <Typography variant="caption">
            {slide + 1} / {totalSlides}
          </Typography>
          <IconButton
            onClick={nextSlide}
            style={{ color: '#fff' }}
            aria-label="Next slide"
          >
            <MdChevronRight />
          </IconButton>
        </Box>
      </Box>
    </Box>
  )
}

export default Wrapped
