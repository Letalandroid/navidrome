import React, { useEffect, useState } from 'react'
import { useHistory } from 'react-router-dom'
import { useTranslate } from 'react-admin'
import {
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  Typography,
  makeStyles,
} from '@material-ui/core'
import { isWrappedActive } from './wrappedWindow'

const useStyles = makeStyles((theme) => ({
  paper: {
    borderRadius: 20,
    background:
      'linear-gradient(135deg, #120826 0%, #2a1758 60%, #1db954 140%)',
    color: '#fff',
    textAlign: 'center',
    padding: theme.spacing(2),
  },
  logo: {
    width: 84,
    height: 84,
    borderRadius: 20,
    marginBottom: theme.spacing(2),
    boxShadow: '0 12px 32px rgba(29, 185, 84, 0.4)',
  },
  openBtn: {
    borderRadius: 24,
    backgroundColor: '#1db954',
    color: '#000',
    fontWeight: 800,
    textTransform: 'none',
    padding: '8px 24px',
    '&:hover': {
      backgroundColor: '#1ed760',
    },
  },
  laterBtn: {
    color: 'rgba(255,255,255,0.8)',
    textTransform: 'none',
  },
}))

const WrappedAnnouncementDialog = () => {
  const classes = useStyles()
  const translate = useTranslate()
  const history = useHistory()
  const year = new Date().getFullYear()
  const storageKey = `navidrome_wrapped_seen_${year}`
  const [open, setOpen] = useState(false)

  useEffect(() => {
    if (!isWrappedActive()) return
    try {
      if (!localStorage.getItem(storageKey)) {
        setOpen(true)
      }
    } catch {
      // Ignore storage errors
    }
  }, [storageKey])

  const markSeen = () => {
    try {
      localStorage.setItem(storageKey, '1')
    } catch {
      // Ignore storage errors
    }
    setOpen(false)
  }

  const handleOpenWrapped = () => {
    markSeen()
    history.push('/wrapped')
  }

  if (!open) return null

  return (
    <Dialog
      open={open}
      onClose={markSeen}
      maxWidth="xs"
      fullWidth
      PaperProps={{ className: classes.paper }}
    >
      <DialogContent>
        <Box display="flex" flexDirection="column" alignItems="center" pt={1}>
          <img
            src="./android-chrome-192x192.png"
            alt="Navidrome"
            className={classes.logo}
          />
          <Typography variant="h5" style={{ fontWeight: 900 }} gutterBottom>
            {translate('wrapped.popupTitle', { year })}
          </Typography>
          <Typography variant="body2" style={{ opacity: 0.88 }}>
            {translate('wrapped.popupSubtitle')}
          </Typography>
        </Box>
      </DialogContent>
      <DialogActions style={{ justifyContent: 'center', paddingBottom: 16 }}>
        <Button onClick={markSeen} className={classes.laterBtn}>
          {translate('wrapped.popupLater')}
        </Button>
        <Button onClick={handleOpenWrapped} className={classes.openBtn}>
          {translate('wrapped.popupOpen')}
        </Button>
      </DialogActions>
    </Dialog>
  )
}

export default WrappedAnnouncementDialog
