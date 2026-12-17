import { useT } from '@/i18n'
import { AutoTextarea } from '@/ui/AutoTextarea'
import { changeNotes } from '../engine/actions'
import { slideOf } from '../model'
import type { SlidesStore } from '../engine/SlidesStore'
import { plainText } from '../ops/textBody'
import { useSlides } from './useSlides'

export function NotesPane({ store }: { store: SlidesStore }) {
  const t = useT()
  const { writable, model, currentId } = useSlides(store, (state) => state)
  const slide = slideOf(model, currentId)
  if (!slide) return null
  const saved = slide.notes ? plainText(slide.notes) : ''
  return (
    <section aria-label={t('slides.notes')} className="flex-none border-t border-border bg-background px-4 py-2 max-md:hidden">
      <AutoTextarea key={`${slide.id}:${saved}`} defaultValue={saved} readOnly={!writable} placeholder={t('slides.notes.placeholder')} rows={2} onBlur={(event) => { if (event.currentTarget.value !== saved) changeNotes(store, event.currentTarget.value) }} className="max-h-32 w-full resize-none bg-transparent text-sm outline-none" />
    </section>
  )
}
