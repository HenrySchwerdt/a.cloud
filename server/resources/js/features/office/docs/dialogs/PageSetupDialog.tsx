import { useReducer } from 'react'
import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import { useT, type MessageKey } from '@/i18n'
import { Button } from '@/ui/Button'
import { Dialog } from '@/ui/Dialog'
import { TextField } from '@/ui/Fields'
import { Select, SegmentedIcons } from '@/ui/kit'
import { OfficeIcon } from '../sharedShell'
import { PAPER_IDS, cmOf, paperOf, parseCm, ptOf, withPaper, type PaperId } from '../pageSetup'
import type { PageSetup } from '../wire'

const PAPER_LABELS: Record<PaperId, MessageKey> = { a4: 'office.page.a4', a5: 'office.page.a5', letter: 'office.page.letter', legal: 'office.page.legal' }

const EDGES: readonly Edge[] = ['top', 'bottom', 'left', 'right']
type Edge = 'top' | 'bottom' | 'left' | 'right'
type State = { paper: PaperId; landscape: boolean; margins: Record<Edge, string> }
type Action = { type: 'paper'; paper: PaperId } | { type: 'landscape'; landscape: boolean } | { type: 'margin'; edge: Edge; text: string }

function reduce(state: State, action: Action): State {
  switch (action.type) {
    case 'paper':
      return { ...state, paper: action.paper }
    case 'landscape':
      return { ...state, landscape: action.landscape }
    case 'margin':
      return { ...state, margins: { ...state.margins, [action.edge]: action.text } }
  }
}

function initial(page: PageSetup): State {
  const text = (pt: number) => String(cmOf(pt)).replace('.', ',')
  return { paper: paperOf(page) ?? 'a4', landscape: page.width > page.height, margins: { top: text(page.margin.top), bottom: text(page.margin.bottom), left: text(page.margin.left), right: text(page.margin.right) } }
}

function Preview({ state, width, height }: { state: State; width: number; height: number }) {
  const portrait = !state.landscape
  const w = portrait ? 60 : 84
  const h = portrait ? 84 : 60
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden>
      <rect x="0.5" y="0.5" width={w - 1} height={h - 1} fill="#fff" stroke="#747775" />
      <rect x={w * (parseCm(state.margins.left) ?? 2.5) / (width / 28.35)} y={h * (parseCm(state.margins.top) ?? 2.5) / (height / 28.35)} width={Math.max(4, w - (w * ((parseCm(state.margins.left) ?? 2.5) + (parseCm(state.margins.right) ?? 2.5))) / (width / 28.35))} height={Math.max(4, h - (h * ((parseCm(state.margins.top) ?? 2.5) + (parseCm(state.margins.bottom) ?? 2.5))) / (height / 28.35))} fill="none" stroke="#0b57d0" strokeDasharray="2 2" />
    </svg>
  )
}

type Props = { page: PageSetup; onApply: (page: PageSetup) => void; onClose: () => void }

export function PageSetupDialog({ page, onApply, onClose }: Props) {
  const t = useT()
  const [state, dispatch] = useReducer(reduce, page, initial)
  const parsed = EDGES.map((edge) => parseCm(state.margins[edge]))
  const valid = parsed.every((value) => value !== null)
  const sized = withPaper(page, state.paper, state.landscape)
  const apply = () => {
    const [top, bottom, left, right] = parsed
    if (top === null || bottom === null || left === null || right === null || top === undefined || bottom === undefined || left === undefined || right === undefined) return
    onApply({ ...sized, margin: { top: ptOf(top), bottom: ptOf(bottom), left: ptOf(left), right: ptOf(right) } })
  }
  const field = (edge: Edge, label: MessageKey) => <TextField key={edge} label={t(label)} value={state.margins[edge]} error={parseCm(state.margins[edge]) === null ? t('office.error.load') : null} onChange={(event) => dispatch({ type: 'margin', edge, text: event.target.value })} />
  return (
    <Dialog
      open
      onOpenChange={(open) => (open ? undefined : onClose())}
      title={t('office.page.title')}
      width={460}
      actions={
        <>
          <Button variant="text" onClick={onClose}>
            {t('office.common.cancel')}
          </Button>
          <Button variant="filled" disabled={!valid} onClick={apply}>
            {t('office.common.apply')}
          </Button>
        </>
      }
    >
      <Box sx={{ display: 'grid', gap: 2 }}>
        <Box sx={{ display: 'flex', gap: 2, alignItems: 'center' }}>
          <Preview state={state} width={sized.width} height={sized.height} />
          <Box sx={{ display: 'grid', gap: 1 }}>
            <Typography variant="body2" color="text.secondary">
              {t('office.page.size')}
            </Typography>
            <Select label={t('office.page.size')} value={state.paper} width={220} options={PAPER_IDS.map((id) => ({ value: id, label: t(PAPER_LABELS[id]) }))} onChange={(paper) => dispatch({ type: 'paper', paper })} />
            <SegmentedIcons
              label={t('office.page.orientation')}
              items={[
                { id: 'portrait', icon: <OfficeIcon name="crop_portrait" size={20} />, label: t('office.page.portrait'), selected: !state.landscape },
                { id: 'landscape', icon: <OfficeIcon name="crop_3_2" size={20} />, label: t('office.page.landscape'), selected: state.landscape },
              ]}
              onPick={(id) => dispatch({ type: 'landscape', landscape: id === 'landscape' })}
            />
          </Box>
        </Box>
        <Typography variant="body2" color="text.secondary">
          {t('office.page.margins')}
        </Typography>
        <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1.5 }}>
          {field('top', 'office.page.top')}
          {field('bottom', 'office.page.bottom')}
          {field('left', 'office.page.left')}
          {field('right', 'office.page.right')}
        </Box>
      </Box>
    </Dialog>
  )
}
