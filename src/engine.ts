export type Route = {
  id: number
  method: string
  path: string
  status: number
  start: number
  ms: number
  body: string
  enabled: boolean
}
export type Session = { name: string; rows: Route[]; skipped: number; notes: string[] }
export const methods = ['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE']
export const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v))
export const duration = (rows: Route[]) => Math.max(1, ...rows.map((r) => r.start + r.ms))
export const key = (r: Route) => r.method + ' ' + r.path
export const shapeOnly = (field: string) =>
  /password|passwd|secret|token|authorization|cookie|api.?key|credential|session.?id|private.?key/i.test(
    field,
  )
function mask(value: unknown, depth = 0): unknown {
  if (depth > 12 || value == null) return null
  if (typeof value === 'number') return 0
  if (typeof value === 'boolean') return false
  if (typeof value === 'string') return 'sample'
  if (Array.isArray(value)) return value.slice(0, 3).map((x) => mask(x, depth + 1))
  if (typeof value !== 'object') return null
  return Object.fromEntries(
    Object.entries(value)
      .slice(0, 90)
      .filter(
        ([k]) =>
          /^[a-zA-Z_][\w.-]{0,60}$/.test(k) &&
          !shapeOnly(k) &&
          !['__proto__', 'constructor', 'prototype'].includes(k),
      )
      .map(([k, v]) => [k, mask(v, depth + 1)]),
  )
}
const blank = (status: number) => [204, 205, 304].includes(status)
export const hasBody = (r: Route) => r.method !== 'HEAD' && !blank(r.status)
function response(text: unknown, encoding: unknown): string {
  if (typeof text === 'string' && text.length <= 300000) {
    try {
      let decoded = text
      if (encoding === 'base64')
        decoded = new TextDecoder().decode(Uint8Array.from(atob(text), (x) => x.charCodeAt(0)))
      const cleaned = JSON.stringify(mask(JSON.parse(decoded)), null, 2)
      if (cleaned.length <= 100000) return cleaned
    } catch {
      /* Binary, missing and non-JSON responses use a minimal fixture. */
    }
  }
  return '{}'
}
function routePath(raw: string, ids: Map<string, string>) {
  return raw
    .split('/')
    .map((s) => {
      if (!s) return ''
      if (
        /^[a-zA-Z][a-zA-Z0-9_.-]{0,23}$/.test(s) &&
        !/[a-z0-9]{8}-[a-z0-9]{4}-/i.test(s) &&
        !/[0-9]{5}/.test(s)
      )
        return s
      if (!ids.has(s)) ids.set(s, 'item-' + (ids.size + 1))
      return ids.get(s)!
    })
    .join('/')
}
type Entry = {
  startedDateTime?: string
  time?: number
  request?: { url?: string; method?: string }
  response?: { status?: number; content?: { text?: string; encoding?: string; mimeType?: string } }
  _resourceType?: string
}
export function fromHar(raw: unknown, includeAssets = false): Session {
  const entries = (raw as { log?: { entries?: Entry[] } })?.log?.entries
  if (!Array.isArray(entries))
    throw Error('Expected a HAR file with log.entries. Export a network recording from DevTools.')
  const origins = new Map<string, number>(),
    ids = new Map<string, string>()
  const rows: Route[] = []
  const notes: string[] = []
  let bytes = 0,
    missing = 0
  for (const e of entries) {
    if (rows.length >= 1500 || bytes >= 6000000) break
    const method = typeof e?.request?.method === 'string' ? e.request.method.toUpperCase() : undefined
    if (!method || !methods.includes(method) || typeof e.request?.url !== 'string') continue
    let url: URL
    try {
      url = new URL(e.request.url)
    } catch {
      continue
    }
    if (!['http:', 'https:'].includes(url.protocol) || url.pathname.length > 2048) continue
    const c = e.response?.content
    if (
      !includeAssets &&
      !/json|graphql/i.test(c?.mimeType || '') &&
      !/^(xhr|fetch)$/i.test(e._resourceType || '') &&
      !/\/(api|v\d+|graphql)(\/|$)/i.test(url.pathname)
    )
      continue
    if (!origins.has(url.origin)) origins.set(url.origin, origins.size + 1)
    const site = origins.get(url.origin)!
    const path = (site > 1 ? '/origin-' + site : '') + routePath(url.pathname, ids)
    const status = Number(e.response?.status)
    const start = Date.parse(e.startedDateTime || '')
    const body = response(c?.text, c?.encoding)
    if (body === '{}') missing++
    bytes += body.length
    rows.push({
      id: rows.length,
      method,
      path,
      start: Number.isFinite(start) ? start : NaN,
      ms: clamp(Math.round(Number(e.time) || 0), 0, 60000),
      status: Number.isInteger(status) && status >= 200 && status <= 599 ? status : 502,
      body,
      enabled: true,
    })
  }
  if (!rows.length)
    throw Error(
      includeAssets
        ? 'No supported HTTP requests. Try a different HAR file.'
        : 'No API requests found. Try including all HTTP requests.',
    )
  const first = Math.min(...rows.map((r) => (Number.isFinite(r.start) ? r.start : Infinity)))
  for (const [i, row] of rows.entries())
    row.start = Number.isFinite(row.start) ? row.start - first : i * 30
  rows.sort((a, b) => a.start - b.start)
  if (origins.size > 1) notes.push('Extra hosts use /origin-N prefixes to separate routes.')
  if (missing) notes.push(missing + ' responses use {} because no usable JSON fields were recorded.')
  if (entries.length !== rows.length)
    notes.push(
      entries.length -
        rows.length +
        ' entries outside the filter, size or protocol limits were skipped.',
    )
  if (rows.some((r) => r.ms === 60000)) notes.push('Response delays are capped at 60 seconds.')
  return { name: 'Imported session', rows, skipped: entries.length - rows.length, notes }
}
export function valid(r: Route) {
  if (
    !Number.isInteger(r.status) ||
    r.status < 200 ||
    r.status > 599 ||
    !Number.isInteger(r.ms) ||
    r.ms < 0 ||
    r.ms > 60000
  )
    return false
  if (!hasBody(r)) return true
  if (r.body.length > 300000) return false
  try {
    JSON.stringify(JSON.parse(r.body))
    return true
  } catch {
    return false
  }
}
export function fixtures(rows: Route[]) {
  const active = rows.filter((r) => r.enabled)
  if (!active.length) throw Error('Enable at least one request.')
  if (!active.every(valid)) throw Error('Fix invalid responses before exporting.')
  return active.map((r) => ({
    method: r.method,
    path: r.path,
    status: r.status,
    ms: r.ms,
    body: hasBody(r) ? JSON.parse(r.body) : null,
  }))
}
export function makeServer(rows: Route[], source: string) {
  const value = JSON.stringify(fixtures(rows))
  const marker = /\/\* INSERT_FIXTURES \*\/\s*\[\]/
  if (!marker.test(source)) throw Error('Missing mock runtime marker')
  return source.replace(marker, () => 'JSON.parse(' + JSON.stringify(value) + ')')
}
export function openApi(rows: Route[]) {
  type ResponseSpec = {
    description: string
    content?: { 'application/json': { examples: Record<string, { value: unknown }> } }
  }
  const paths: Record<string, Record<string, { responses: Record<string, ResponseSpec> }>> = {}
  for (const [i, row] of fixtures(rows).entries()) {
    const path = (paths[row.path] ??= {})
    const { responses } = (path[row.method.toLowerCase()] ??= { responses: {} })
    const res = (responses[row.status] ??= { description: 'Recorded response' })
    if (row.method !== 'HEAD' && !blank(row.status)) {
      const types = (res.content ??= { 'application/json': { examples: {} } })
      types['application/json'].examples['capture_' + (i + 1)] = { value: row.body }
    }
  }
  return JSON.stringify(
    {
      openapi: '3.1.0',
      info: { title: 'FlowTape mock API', version: '1.0.0' },
      servers: [{ url: 'http://127.0.0.1:4747' }],
      paths,
    },
    null,
    2,
  )
}
