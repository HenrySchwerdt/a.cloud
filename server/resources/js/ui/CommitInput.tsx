import { InlineInput } from './kit/InlineInput'

type Props = {
  label: string
  value: string
  onCommit: (text: string) => void
  readOnly?: boolean
  multiline?: boolean
  wrap?: boolean
  placeholder?: string
  variant?: 'plain' | 'title'
  autoFocus?: boolean
  type?: 'text' | 'email' | 'tel' | 'url'
}

export function CommitInput({ label, value, onCommit, readOnly, multiline, wrap, placeholder = '\u2014', variant = 'plain', autoFocus, type }: Props) {
  return (
    <InlineInput
      variant={variant}
      width="100%"
      label={label}
      placeholder={placeholder}
      defaultValue={value}
      key={value}
      readOnly={readOnly}
      multiline={multiline || wrap}
      autoFocus={autoFocus}
      inputProps={type ? { type } : undefined}
      onBlur={(event) => {
        const field = event.target
        if ((field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement) && field.value !== value) onCommit(field.value)
      }}
      onKeyDown={(event) => {
        const field = event.target
        if (!(field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement)) return
        if (event.key === 'Escape') {
          event.stopPropagation()
          field.value = value
          field.blur()
        } else if (event.key === 'Enter' && (!multiline || wrap || event.metaKey || event.ctrlKey)) {
          event.preventDefault()
          field.blur()
        }
      }}
    />
  )
}
