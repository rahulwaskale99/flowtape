import { test } from 'node:test'
import assert from 'node:assert/strict'
import { fromHar, openApi, makeServer, fixtures } from '../src/engine.ts'
import { readFile, mkdtemp, writeFile, rm } from 'node:fs/promises'
import { once } from 'node:events'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { spawn, execFileSync } from 'node:child_process'
const event = (
  status,
  at,
  body = { message: 'PRIVATE', authorization: 'SECRET', user: { name: 'PRIVATE', count: 3 } },
) => ({
  startedDateTime: new Date(at).toISOString(),
  time: 12,
  request: {
    method: 'POST',
    url: 'https://example.test/api/cart/429?key=SECRET',
    headers: [{ name: 'Authorization', value: 'SECRET' }],
    postData: { text: 'PRIVATE' },
  },
  response: { status, content: { text: JSON.stringify(body), mimeType: 'application/json' } },
})
const raw = { log: { entries: [event(200, 320), event(502, 110), event(201, 420)] } }
const rows = fromHar(raw).rows
const runtime = await readFile(new URL('../src/server.mjs', import.meta.url), 'utf8')
test('sorts by capture time, synthesizes values and aliases identifiers', () => {
  assert.deepEqual(
    rows.map((r) => r.start),
    [0, 210, 310],
  )
  assert.equal(rows[0].path, '/api/cart/item-1')
  assert.deepEqual(JSON.parse(rows[0].body), { message: 'sample', user: { name: 'sample', count: 0 } })
  assert.doesNotMatch(
    JSON.stringify(rows) + makeServer(rows, runtime) + openApi(rows),
    /SECRET|PRIVATE|example\.test|authorization":/,
  )
})
test('supports base64, multi-origin recordings and a missing JSON body', () => {
  const a = event(200, 0)
  a.response.content = {
    text: Buffer.from('[{"ok":true}]').toString('base64'),
    encoding: 'base64',
    mimeType: 'application/json',
  }
  const b = event(200, 1)
  b.request.url = 'https://second.test/api/cart/429'
  delete b.response.content
  const { rows } = fromHar({ log: { entries: [a, b] } })
  assert.deepEqual(JSON.parse(rows[0].body), [{ ok: false }])
  assert.equal(rows[1].path, '/origin-2/api/cart/item-1')
  assert.equal(rows[1].body, '{}')
})
test('filters assets and reports malformed or empty captures', () => {
  const e = event(200, 0)
  e.request.url = 'https://test.invalid/site.css'
  e.response.content.mimeType = 'text/css'
  assert.throws(() => fromHar({}), /HAR/)
  assert.throws(() => fromHar({ log: { entries: [e] } }), /No API/)
  assert.equal(fromHar({ log: { entries: [e] } }, true).rows.length, 1)
})
test('keeps repeated examples and skips disabled rows', () => {
  const selected = rows.map((r, i) => ({ ...r, enabled: i !== 1, status: 200 }))
  const doc = JSON.parse(openApi(selected))
  assert.equal(
    Object.keys(doc.paths[rows[0].path].post.responses[200].content['application/json'].examples).length,
    2,
  )
  assert.throws(() => fixtures([{ ...rows[0], body: '{' }]))
  assert.throws(() => fixtures([]))
})
test('exported Node server serves edited JSON, delays, errors, ordered retries and never proxies misses', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'flowtape-test-'))
  const marker = 'arbitrary $& text, quotes " and a newline\n'
  const edits = rows.map((r, i) => (i ? r : { ...r, ms: 60, body: JSON.stringify({ marker }) }))
  const path = join(dir, 'mock.mjs')
  await writeFile(path, makeServer(edits, runtime))
  assert.match(
    execFileSync(process.execPath, [path, '--check'], { encoding: 'utf8', timeout: 6000 }),
    /PASS • 3 responses/,
  )
  const child = spawn(process.execPath, [path], {
    env: { ...process.env, PORT: '0' },
    stdio: ['ignore', 'pipe', 'inherit'],
  })
  try {
    const [line] = await once(child.stdout, 'data', { signal: AbortSignal.timeout(5000) })
    const base = line.toString().trim().split(' ').at(-1)
    const hit = () => fetch(base + rows[0].path + '?unmatched=1', { method: 'POST' })
    const start = Date.now(),
      first = await hit()
    assert.ok(Date.now() - start >= 55)
    assert.equal(first.status, 502)
    assert.equal((await first.json()).marker, marker)
    for (const status of [200, 201, 201]) assert.equal((await hit()).status, status)
    assert.equal((await fetch(base + '/other')).status, 404)
    assert.equal((await fetch(base, { headers: { Origin: 'https://external.invalid' } })).status, 403)
    assert.equal(
      (
        await fetch(base, { method: 'OPTIONS', headers: { Origin: 'http://localhost:3000' } })
      ).headers.get('access-control-allow-origin'),
      'http://localhost:3000',
    )
  } finally {
    child.kill()
    await rm(path, { force: true })
    await rm(dir, { recursive: true, force: true })
  }
})
