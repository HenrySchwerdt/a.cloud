import { usePage } from '@inertiajs/react'
import type { WikiNode, WikiPageView, WikiSpaceView } from '@/types/api'

export type WikiFrame = { space: WikiSpaceView | null; page: WikiPageView | null; tree: WikiNode[]; crumbs: WikiNode[] }

type Props = { space?: WikiSpaceView; page?: WikiPageView; tree?: WikiNode[]; crumbs?: WikiNode[] }

export function useWikiFrame(): WikiFrame {
  const { props } = usePage<Props>()
  return { space: props.space ?? null, page: props.page ?? null, tree: props.tree ?? [], crumbs: props.crumbs ?? [] }
}

export function canEdit(role: string | undefined): boolean {
  return role === 'edit' || role === 'admin'
}

export function canComment(role: string | undefined): boolean {
  return role === 'comment' || canEdit(role)
}
