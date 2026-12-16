import type { Translator } from '@/i18n'

export function roleOptions(t: Translator) {
  return [
    { value: 'viewer' as const, label: t('share.role.viewer'), text: t('share.role.viewer'), description: t('share.role.viewerHint') },
    { value: 'editor' as const, label: t('share.role.editor'), text: t('share.role.editor'), description: t('share.role.editorHint') },
  ]
}
