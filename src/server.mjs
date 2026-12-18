// FlowTape • generated loopback mock • github.com/rahulwaskale99/flowtape
import { createServer } from 'node:http'
const fixtures = /* INSERT_FIXTURES */ []
const checking = process.argv.includes('--check')
const port = checking ? 0 : Number(process.env.PORT || 4747)
const routes = new Map()
for (const route of fixtures) {
  const key = route.method + ' ' + route.path
  if (!routes.has(key)) routes.set(key, { cursor: 0, items: [] })
  routes.get(key).items.push(route)
}
const server = createServer((req, res) => {
  const reply = (status, body) => {
    res.writeHead(status, {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
      'x-content-type-options': 'nosniff',
    })
    res.end(body === undefined ? '' : JSON.stringify(body))
  }
  req.resume()
  const hostname = req.headers.host?.split(':')[0]
  if (!['localhost', '127.0.0.1'].includes(hostname)) return reply(403, { error: 'Loopback hosts only' })
  const origin = req.headers.origin
  if (origin) {
    if (!/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin))
      return reply(403, { error: 'Loopback origins only' })
    res.setHeader('Access-Control-Allow-Origin', origin)
    res.setHeader('Vary', 'Origin')
    res.setHeader('Access-Control-Allow-Headers', 'content-type,authorization')
    res.setHeader('Access-Control-Allow-Methods', 'GET,HEAD,POST,PUT,PATCH,DELETE,OPTIONS')
  }
  if (req.method === 'OPTIONS') return reply(204)
  const key = req.method + ' ' + req.url.split('?')[0]
  const route = routes.get(key)
  if (!route) return reply(404, { error: 'No matching fixture' })
  const { status, ms, body } = route.items[Math.min(route.cursor++, route.items.length - 1)]
  if (!checking) console.log(key, status, ms + 'ms')
  const timer = setTimeout(
    () => reply(status, [204, 205, 304].includes(status) || req.method === 'HEAD' ? undefined : body),
    checking ? 0 : ms,
  )
  res.on('close', () => clearTimeout(timer))
})
server.on('error', (err) => {
  console.error('Cannot start FlowTape:', err.message)
  process.exitCode = 1
})
server.listen(port, '127.0.0.1', async () => {
  const base = 'http://127.0.0.1:' + server.address().port
  if (!checking) {
    console.log('FlowTape • ' + routes.size + ' routes • ' + base)
    return
  }
  try {
    const { default: assert } = await import('node:assert/strict')
    for (const { method, path, status, body } of fixtures) {
      const actual = await fetch(base + path, { method, redirect: 'manual' })
      assert.equal(actual.status, status, method + ' ' + path)
      assert.equal(
        await actual.text(),
        method === 'HEAD' || [204, 205, 304].includes(status) ? '' : JSON.stringify(body),
      )
    }
    console.log(
      'PASS • ' + fixtures.length + ' responses across ' + routes.size + ' routes. Timing skipped.',
    )
  } catch (e) {
    console.error(e.message)
    process.exitCode = 1
  } finally {
    server.close()
  }
})
