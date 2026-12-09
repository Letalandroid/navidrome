import React, { useCallback, useEffect, useRef, useState } from 'react'
import { useDispatch } from 'react-redux'
import { useGetOne } from 'react-admin'
import { GlobalHotKeys } from 'react-hotkeys'
import IconButton from '@material-ui/core/IconButton'
import { useMediaQuery } from '@material-ui/core'
import { RiSaveLine } from 'react-icons/ri'
import { MdVolumeOff, MdVolumeUp } from 'react-icons/md'
import { LoveButton, useToggleLove } from '../common'
import { openSaveQueueDialog } from '../actions'
import { keyMap } from '../hotkeys'
import { makeStyles } from '@material-ui/core/styles'

const useStyles = makeStyles((theme) => ({
  toolbar: {
    display: 'flex',
    alignItems: 'center',
    flexGrow: 1,
    justifyContent: 'flex-end',
    gap: '0.5rem',
    listStyle: 'none',
    padding: 0,
    margin: 0,
  },
  mobileListItem: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    listStyle: 'none',
    padding: theme.spacing(0.5),
    margin: 0,
    height: 24,
  },
  button: {
    width: '2.5rem',
    height: '2.5rem',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 0,
  },
  mobileButton: {
    width: 24,
    height: 24,
    padding: 0,
    margin: 0,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontSize: '18px',
  },
  mobileIcon: {
    fontSize: '18px',
    display: 'flex',
    alignItems: 'center',
  },
  mobileVolume: {
    display: 'flex',
    alignItems: 'center',
    gap: 4,
  },
  mobileVolumeSlider: {
    width: 56,
    height: 4,
    cursor: 'pointer',
    accentColor: theme.palette.primary.main,
  },
}))

const PlayerToolbar = ({ id, isRadio, audioInstance }) => {
  const dispatch = useDispatch()
  const { data, loading } = useGetOne('song', id, { enabled: !!id && !isRadio })
  const [toggleLove, toggling] = useToggleLove('song', data)
  const isDesktop = useMediaQuery('(min-width:810px)')
  const classes = useStyles()
  const volumeBoxRef = useRef(null)
  const [volume, setVolumeState] = useState(
    audioInstance ? audioInstance.volume : 1,
  )
  const prevVolumeRef = useRef(1)

  useEffect(() => {
    if (!audioInstance) return
    setVolumeState(audioInstance.volume)
    const syncVolume = () => setVolumeState(audioInstance.volume)
    audioInstance.addEventListener('volumechange', syncVolume)
    return () => audioInstance.removeEventListener('volumechange', syncVolume)
  }, [audioInstance])

  useEffect(() => {
    const el = volumeBoxRef.current
    if (!el || !audioInstance || isDesktop) return
    const handleWheel = (e) => {
      e.preventDefault()
      const delta = e.deltaY < 0 ? 0.05 : -0.05
      const next = Math.min(1, Math.max(0, audioInstance.volume + delta))
      audioInstance.volume = Math.round(next * 100) / 100
    }
    el.addEventListener('wheel', handleWheel, { passive: false })
    return () => el.removeEventListener('wheel', handleWheel)
  }, [audioInstance, isDesktop])

  const handleToggleMute = useCallback(
    (e) => {
      e.stopPropagation()
      if (!audioInstance) return
      if (audioInstance.volume > 0) {
        prevVolumeRef.current = audioInstance.volume
        audioInstance.volume = 0
      } else {
        audioInstance.volume = prevVolumeRef.current || 1
      }
    },
    [audioInstance],
  )

  const handleVolumeChange = useCallback(
    (e) => {
      e.stopPropagation()
      if (!audioInstance) return
      audioInstance.volume = parseFloat(e.target.value)
    },
    [audioInstance],
  )

  const handlers = {
    TOGGLE_LOVE: useCallback(() => toggleLove(), [toggleLove]),
  }

  const handleSaveQueue = useCallback(
    (e) => {
      dispatch(openSaveQueueDialog())
      e.stopPropagation()
    },
    [dispatch],
  )

  const buttonClass = isDesktop ? classes.button : classes.mobileButton
  const listItemClass = isDesktop ? classes.toolbar : classes.mobileListItem

  const saveQueueButton = (
    <IconButton
      size={isDesktop ? 'small' : undefined}
      onClick={handleSaveQueue}
      disabled={isRadio}
      data-testid="save-queue-button"
      className={buttonClass}
    >
      <RiSaveLine className={!isDesktop ? classes.mobileIcon : undefined} />
    </IconButton>
  )

  const loveButton = (
    <LoveButton
      record={data}
      resource={'song'}
      size={isDesktop ? undefined : 'inherit'}
      disabled={loading || toggling || !id || isRadio}
      className={buttonClass}
    />
  )

  return (
    <>
      <GlobalHotKeys keyMap={keyMap} handlers={handlers} allowChanges />
      {isDesktop ? (
        <li className={`${listItemClass} item`}>
          {saveQueueButton}
          {loveButton}
        </li>
      ) : (
        <>
          <li className={`${listItemClass} item`}>{saveQueueButton}</li>
          <li className={`${listItemClass} item`}>{loveButton}</li>
          {audioInstance && (
            <li
              ref={volumeBoxRef}
              className={`${listItemClass} item ${classes.mobileVolume}`}
            >
              <IconButton
                onClick={handleToggleMute}
                className={buttonClass}
                aria-label="Volume"
              >
                {volume === 0 ? (
                  <MdVolumeOff className={classes.mobileIcon} />
                ) : (
                  <MdVolumeUp className={classes.mobileIcon} />
                )}
              </IconButton>
              <input
                type="range"
                min={0}
                max={1}
                step={0.01}
                value={volume}
                onChange={handleVolumeChange}
                className={classes.mobileVolumeSlider}
                aria-label="Volume slider"
              />
            </li>
          )}
        </>
      )}
    </>
  )
}

export default PlayerToolbar
