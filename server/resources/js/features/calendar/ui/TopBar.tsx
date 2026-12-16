import { useState } from 'react'
import AppBar from '@mui/material/AppBar'
import Button from '@mui/material/Button'
import Divider from '@mui/material/Divider'
import IconButton from '@mui/material/IconButton'
import ListItemIcon from '@mui/material/ListItemIcon'
import ListItemText from '@mui/material/ListItemText'
import Menu from '@mui/material/Menu'
import MenuItem from '@mui/material/MenuItem'
import Select from '@mui/material/Select'
import Toolbar from '@mui/material/Toolbar'
import Tooltip from '@mui/material/Tooltip'
import Typography from '@mui/material/Typography'
import { useColorScheme } from '@mui/material/styles'
import { LOCALES, setLocale } from '@/i18n'
import { useIsPhone } from '@/ui/hooks/useMediaQuery'
import { useEnv } from '../state/env'
import { VIEW_ORDER, type ViewKind } from '../state/range'
import { CalendarIcon } from './CalendarIcon'

type Props = {
  title: string
  view: ViewKind
  canUndo: boolean
  canRedo: boolean
  secondZone: string | null
  zones: readonly string[]
  onView: (view: ViewKind) => void
  onPrev: () => void
  onNext: () => void
  onToday: () => void
  onUndo: () => void
  onRedo: () => void
  onSecondZone: (zone: string | null) => void
  onShortcuts: () => void
}

export function TopBar(props: Props) {
  const { t, locale } = useEnv()
  const phone = useIsPhone()
  const { mode, setMode } = useColorScheme()
  const [anchor, setAnchor] = useState<HTMLElement | null>(null)
  const dark = mode === 'dark'
  return (
    <AppBar position="relative" color="transparent" elevation={0} sx={{ flex: 'none', bgcolor: 'background.default', color: 'text.primary' }}>
      <Toolbar disableGutters sx={{ height: 64, minHeight: 64, px: { xs: 0.5, md: 1 }, gap: { xs: 0, md: 0.5 } }}>
        {phone ? null : (
          <Button variant="outlined" onClick={props.onToday} sx={{ ml: 1, borderColor: 'outline', color: 'text.primary', px: 2.5 }}>
            {t('cal.today')}
          </Button>
        )}
        <Tooltip title={t('cal.previous')}>
          <IconButton onClick={props.onPrev} aria-label={t('cal.previous')} sx={{ ml: { md: 1 } }}>
            <CalendarIcon name="chevron_left" />
          </IconButton>
        </Tooltip>
        <Tooltip title={t('cal.next')}>
          <IconButton onClick={props.onNext} aria-label={t('cal.next')}>
            <CalendarIcon name="chevron_right" />
          </IconButton>
        </Tooltip>
        <Typography component="h1" variant="h6" noWrap sx={{ ml: { xs: 0.5, md: 1.5 }, flex: 1, fontSize: { xs: 20, md: 22 }, fontWeight: 400 }} aria-live="polite">
          {props.title}
        </Typography>
        {phone ? (
          <Tooltip title={t('cal.today')}>
            <IconButton onClick={props.onToday} aria-label={t('cal.today')}>
              <CalendarIcon name="today" />
            </IconButton>
          </Tooltip>
        ) : (
          <>
            <Tooltip title={`${t('cal.undo')} (Ctrl+Z)`}>
              <span>
                <IconButton onClick={props.onUndo} disabled={!props.canUndo} aria-label={t('cal.undo')}>
                  <CalendarIcon name="undo" />
                </IconButton>
              </span>
            </Tooltip>
            <Tooltip title={`${t('cal.redo')} (Ctrl+Shift+Z)`}>
              <span>
                <IconButton onClick={props.onRedo} disabled={!props.canRedo} aria-label={t('cal.redo')}>
                  <CalendarIcon name="redo" />
                </IconButton>
              </span>
            </Tooltip>
          </>
        )}
        <Select
          size="small"
          value={props.view}
          onChange={(event) => {
            const next = VIEW_ORDER.find((view) => view === event.target.value)
            if (next) props.onView(next)
          }}
          inputProps={{ 'aria-label': t('cal.view.label') }}
          sx={{ ml: 1, minWidth: { xs: 96, md: 136 }, borderRadius: 25, '& .MuiSelect-select': { py: 1, pl: 2 } }}
        >
          {VIEW_ORDER.map((view) => (
            <MenuItem key={view} value={view}>
              {t(`cal.view.${view}`)}
            </MenuItem>
          ))}
        </Select>
        <Tooltip title={t('cal.settings')}>
          <IconButton onClick={(event) => setAnchor(event.currentTarget)} aria-label={t('cal.settings')} sx={{ ml: 0.5 }}>
            <CalendarIcon name="settings" />
          </IconButton>
        </Tooltip>
        <Menu anchorEl={anchor} open={anchor !== null} onClose={() => setAnchor(null)}>
          <MenuItem
            onClick={() => {
              setMode(dark ? 'light' : 'dark')
              setAnchor(null)
            }}
          >
            <ListItemIcon>
              <CalendarIcon name={dark ? 'light_mode' : 'dark_mode'} />
            </ListItemIcon>
            <ListItemText>{dark ? t('cal.theme.light') : t('cal.theme.dark')}</ListItemText>
          </MenuItem>
          <MenuItem
            onClick={() => {
              setLocale(LOCALES.find((candidate) => candidate !== locale) ?? 'en')
              setAnchor(null)
            }}
          >
            <ListItemIcon>
              <CalendarIcon name="language" />
            </ListItemIcon>
            <ListItemText>{locale === 'de' ? 'English' : 'Deutsch'}</ListItemText>
          </MenuItem>
          <MenuItem
            onClick={() => {
              props.onShortcuts()
              setAnchor(null)
            }}
          >
            <ListItemIcon>
              <CalendarIcon name="keyboard" />
            </ListItemIcon>
            <ListItemText>{t('cal.shortcuts')}</ListItemText>
          </MenuItem>
          <Divider />
          <MenuItem disabled sx={{ opacity: '1 !important', fontSize: 12, color: 'text.secondary' }}>
            {t('cal.zone.second')}
          </MenuItem>
          {[null, ...props.zones].map((zone) => (
            <MenuItem
              key={zone ?? 'none'}
              selected={props.secondZone === zone}
              onClick={() => {
                props.onSecondZone(zone)
                setAnchor(null)
              }}
            >
              <ListItemIcon>{props.secondZone === zone ? <CalendarIcon name="check" /> : null}</ListItemIcon>
              <ListItemText>{zone ?? t('cal.zone.none')}</ListItemText>
            </MenuItem>
          ))}
        </Menu>
      </Toolbar>
    </AppBar>
  )
}
