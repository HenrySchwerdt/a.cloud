import { useT } from '@/i18n'
import { Select, Stepper } from '@/ui/kit'
import type { AdapterContext } from '@/ui/editor/adapter'
import { runCommand } from '@/ui/editor/model/run'
import { fontSize, paragraphOf, quickStyles } from './state'

export function StylesControls({ session, readOnly, format }: AdapterContext) {
  const t = useT()
  const options = quickStyles(format).map((style) => ({ value: style.id, label: style.name, text: style.name }))
  const current = paragraphOf(format).style
  return (
    <>
      <Select label={t('editor.style')} value={current} options={options.length > 0 ? options : [{ value: current, label: current, text: current }]} width={128} field onChange={(style) => !readOnly && runCommand(session, 'para.style', { style })} />
      <Stepper label={t('editor.fontSize')} decreaseLabel={t('editor.fontSize.decrease')} increaseLabel={t('editor.fontSize.increase')} value={fontSize(format)} min={1} max={400} onChange={(size) => !readOnly && runCommand(session, 'format.size', { size })} />
    </>
  )
}
