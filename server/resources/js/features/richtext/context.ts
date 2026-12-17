export type ChildLink = { id: number; title: string; emoji: string }

export type RichContext = {
  lang: string
  readOnly: boolean
  tocTitle: string
  childrenTitle: string
  children: () => readonly ChildLink[]
}

export type PanelKind = 'info' | 'note' | 'warning' | 'success'

export const PANEL_KINDS: readonly PanelKind[] = ['info', 'note', 'warning', 'success']

export type StatusColor = 'grey' | 'blue' | 'green' | 'yellow' | 'red' | 'purple'

export const STATUS_COLORS: readonly StatusColor[] = ['grey', 'blue', 'green', 'yellow', 'red', 'purple']
