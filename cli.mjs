#!/usr/bin/env node
import { readFile, writeFile, stat } from 'node:fs/promises'
import { fromHar, makeServer, openApi } from './src/engine.ts'
const options = process.argv.slice(2)
const [input, out] = options.filter((a) => !a.startsWith('--'))
if (!input || !out || options.includes('--help')) {
  console.log('node cli.mjs input.har output.mjs [--all]\nnode cli.mjs input.har openapi.json --openapi')
  process.exitCode = options.includes('--help') ? 0 : 1
} else {
  try {
    if ((await stat(input)).size > 32 * 1024 * 1024) throw Error('Choose a file up to 32 MiB.')
    const session = fromHar(JSON.parse(await readFile(input, 'utf8')), options.includes('--all'))
    const runtime = await readFile(new URL('./src/server.mjs', import.meta.url), 'utf8')
    const data = options.includes('--openapi')
      ? openApi(session.rows)
      : makeServer(session.rows, runtime)
    await writeFile(out, data, { flag: 'wx' })
    console.log(
      'Wrote ' +
        session.rows.length +
        ' synthetic responses. Review paths and JSON keys before sharing.',
    )
    for (const note of session.notes) console.warn(note)
  } catch (e) {
    console.error(e instanceof SyntaxError ? 'Invalid JSON. Check your HAR export.' : e.message)
    process.exitCode = 1
  }
}
