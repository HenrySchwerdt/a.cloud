type Body = Record<string, unknown>
type Reply = { status: number; body: unknown }

type Embeddings = { enabled: boolean; remote: boolean; endpoint: string; model: string; confirmedBy: number | null; kinds: string[] }

const embeddings: Embeddings = { enabled: false, remote: false, endpoint: '', model: '', confirmedBy: null, kinds: [] }

const settings = {
  embeddings,
  backlog: { pending: 12, claimed: 2, dead: 0 },
  vectorsAvailable: true,
  embedderAvailable: true,
}

export function searchProps() {
  return { settings: structuredClone(settings) }
}

export function searchApi(method: string, path: string, body: Body): Reply | null {
  if (path !== '/admin/search/settings' || method !== 'PUT') return null
  const remote = body.remote === true
  if (remote && body.confirmRemote !== true) return { status: 422, body: { code: 'validation', message: 'Confirm first', field: null } }
  const kinds = Array.isArray(body.kinds) ? body.kinds.map(String) : settings.embeddings.kinds
  Object.assign(settings.embeddings, {
    enabled: body.enabled === true,
    remote,
    endpoint: String(body.endpoint ?? ''),
    model: String(body.model ?? ''),
    confirmedBy: remote ? 1 : null,
    kinds: remote ? kinds : [],
  })
  return { status: 200, body: structuredClone(settings) }
}
