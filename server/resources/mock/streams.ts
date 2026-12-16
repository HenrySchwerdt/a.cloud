import type { IncomingMessage, ServerResponse } from 'node:http'
import { personOf, roleOf, toEntry } from './entries.ts'
import { publicFolder, userOf, type Session } from './pages.ts'
import { addNode, nodeBody, now, type Store } from './store.ts'
import { photoSvg } from './content.ts'

async function readBody(request: IncomingMessage): Promise<Buffer> {
  const chunks: Buffer[] = []
  for await (const chunk of request) chunks.push(Buffer.from(chunk))
  return Buffer.concat(chunks)
}

function send(response: ServerResponse, status: number, body: string | Buffer, headers: Record<string, string> = {}): void {
  response.writeHead(status, headers)
  response.end(body)
}

function sendContent(request: IncomingMessage, response: ServerResponse, node: { name: string; mime: string; id: number; modifiedAt: number }, body: Buffer, download: boolean): void {
  const headers: Record<string, string> = {
    'Content-Type': node.mime,
    'Accept-Ranges': 'bytes',
    ETag: `"${node.id}-${node.modifiedAt}"`,
    'Content-Disposition': `${download ? 'attachment' : 'inline'}; filename="${encodeURIComponent(node.name)}"`,
  }
  const range = request.headers.range?.match(/^bytes=(\d*)-(\d*)$/)
  if (!range) {
    send(response, 200, body, { ...headers, 'Content-Length': String(body.length) })
    return
  }
  const start = range[1] ? Number(range[1]) : 0
  const end = range[2] ? Math.min(Number(range[2]), body.length - 1) : body.length - 1
  send(response, 206, body.subarray(start, end + 1), { ...headers, 'Content-Range': `bytes ${start}-${end}/${body.length}`, 'Content-Length': String(end - start + 1) })
}

export async function streams(store: Store, session: Session, request: IncomingMessage, response: ServerResponse, path: string, query: URLSearchParams): Promise<boolean> {
  const method = request.method ?? 'GET'
  const user = userOf(store, session)
  if (path === '/files' && method === 'PUT') {
    if (!user) return send(response, 401, '{"code":"unauthenticated","message":"Sign in"}'), true
    const parentId = Number(query.get('parentId'))
    const parent = store.nodes.get(parentId)
    const role = parent ? roleOf(store, user, parent) : null
    if (!parent || role === null || role === 'viewer') return send(response, 403, JSON.stringify({ code: 'forbidden', message: 'You cannot upload here.', field: null }), { 'Content-Type': 'application/json' }), true
    const body = await readBody(request)
    const name = query.get('name') ?? 'file'
    const existing = [...store.nodes.values()].find((node) => node.parentId === parent.id && node.trashedAt === null && node.name === name)
    const mode = query.get('onConflict')
    if (existing && !mode) return send(response, 409, JSON.stringify({ code: 'conflict', message: 'A file with this name exists.', field: 'name' }), { 'Content-Type': 'application/json' }), true
    const mime = request.headers['content-type'] ?? 'application/octet-stream'
    let node = existing
    if (existing && mode === 'replace') Object.assign(existing, { body, mime, modifiedAt: now() })
    else {
      const final = existing ? name.replace(/(\.[^.]*)?$/, ` (${store.nextId})$1`) : name
      node = addNode(store, { name: final, parentId: parent.id, ownerId: user.id, mime, body })
    }
    return send(response, 201, JSON.stringify(node ? toEntry(store, user, node) : {}), { 'Content-Type': 'application/json' }), true
  }
  const match = path.match(/^(?:\/s\/([^/]+))?\/files\/(\d+)\/(content|thumbnail)$/)
  if (!match || method !== 'GET') return false
  const [, token, rawId, kind] = match
  const node = store.nodes.get(Number(rawId))
  let allowed: boolean
  if (token) {
    const found = publicFolder(store, token, node?.id ?? null)
    allowed = found !== null && (found.share.password === null || session.unlocked.has(token))
  } else allowed = Boolean(user && node && roleOf(store, user, node) !== null)
  if (!node || !allowed) return send(response, 404, '{"code":"not_found","message":"Not found","field":null}', { 'Content-Type': 'application/json' }), true
  if (kind === 'thumbnail') {
    const data = node.mime.startsWith('image/') ? (node.body ?? photoSvg(node.id, node.name)) : Buffer.alloc(0)
    return send(response, 200, data, { 'Content-Type': 'image/svg+xml', 'Cache-Control': 'private, max-age=31536000, immutable' }), true
  }
  sendContent(request, response, node, nodeBody(node), query.get('download') === '1')
  void personOf
  return true
}
