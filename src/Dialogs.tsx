import { useRef, useState } from 'react'
import { ArrowUpRight, Download, FileUp, ShieldCheck, Terminal } from 'lucide-react'
import { fromHar, key, valid, makeServer, openApi, type Session } from './engine'
import runtime from './server.mjs?raw'
import { CopyButton, Dialog, download, repo, github } from './utils'
type Close = { close: () => void }
export function ImportDialog({
  file,
  close,
  load,
}: { file?: File; load: (s: Session) => void } & Close) {
  const [all, set] = useState(false),
    [error, warn] = useState(''),
    [selected, choose] = useState(file),
    [pending, busy] = useState(false)
  const ref = useRef<HTMLInputElement>(null)
  async function submit() {
    if (!selected) return
    busy(true)
    try {
      if (selected.size > 32 * 1024 * 1024) throw Error('Select a recording up to 32 MiB.')
      const session = fromHar(JSON.parse(await selected.text()), all)
      load(session)
    } catch (e) {
      warn(e instanceof SyntaxError ? 'Invalid JSON. Choose a HAR recording.' : (e as Error).message)
    } finally {
      busy(false)
    }
  }
  return (
    <Dialog title="Import a HAR file" close={close}>
      <p>
        Open the Network panel in your browser’s developer tools. Use your app, then export a HAR
        recording.
      </p>
      <button
        className="drop"
        onClick={() => ref.current?.click()}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault()
          e.stopPropagation()
          choose(e.dataTransfer.files[0])
        }}
      >
        <FileUp />
        {selected?.name || 'Drop or browse for a HAR file'}
        <small>Up to 32 MiB · processed locally</small>
      </button>
      <input
        hidden
        type="file"
        ref={ref}
        accept=".har,.json"
        onChange={(e) => {
          choose(e.target.files?.[0])
          warn('')
        }}
      />
      <label className="row">
        <input type="checkbox" checked={all} onChange={(e) => set(e.currentTarget.checked)} />
        Include non-API requests
      </label>
      <p className="notice">
        <ShieldCheck />
        Only method, path, status, timing and a synthetic JSON shape enter the mock. Review paths and
        field names before sharing. Importing replaces this session.
      </p>
      {error && <p role="alert">{error}</p>}
      <button className="primary" disabled={!selected || pending} onClick={submit}>
        {pending ? 'Importing…' : 'Import session'}
      </button>
    </Dialog>
  )
}
export function ExportDialog({ session, close }: { session: Session } & Close) {
  const [spec, mode] = useState(false),
    [saved, mark] = useState(false)
  const active = session.rows.filter((r) => r.enabled),
    routes = new Set(active.map(key))
  const ready = !!active.length && active.every(valid)
  const exportFile = () => {
    download(
      spec ? 'openapi.json' : 'flowtape.mjs',
      spec ? openApi(active) : makeServer(active, runtime),
      spec ? 'application/json' : 'text/javascript',
    )
    mark(true)
  }
  return (
    <Dialog title="Export mock" close={close}>
      <p>
        {routes.size} routes · {active.length} responses · {session.rows.length - active.length} excluded
      </p>
      <div className="tabs">
        <button
          aria-pressed={!spec}
          onClick={() => {
            mode(false)
            mark(false)
          }}
        >
          Node.js server
        </button>
        <button
          aria-pressed={spec}
          onClick={() => {
            mode(true)
            mark(false)
          }}
        >
          OpenAPI 3.1
        </button>
      </div>
      {!spec ? (
        <>
          <p>
            Run this file with Node.js 20+ from your downloads folder. Send requests to{' '}
            <code>http://127.0.0.1:4747</code>. Run <code>node flowtape.mjs --check</code> to verify the
            sequence on a temporary port.
          </p>
          <div className="cmd row">
            <Terminal />
            <code>node flowtape.mjs</code>
            <CopyButton value="node flowtape.mjs" label="Copy command" />
          </div>
        </>
      ) : (
        <p>
          OpenAPI paths and JSON examples for the enabled responses. Query parameters and request bodies
          are omitted.
        </p>
      )}
      <details>
        <summary>Review routes and response values</summary>
        <pre>
          {active.map((r) => key(r) + ' · ' + r.status + ' · ' + r.ms + 'ms\n' + r.body).join('\n\n')}
        </pre>
      </details>
      <p>
        Matching uses method and exact path. Repeated calls play in order, then repeat the final
        response. Check paths, keys and edits before sharing.
      </p>
      {!ready && <p role="alert">Enable a request and fix any invalid JSON to export.</p>}
      <button className="primary" disabled={!ready} onClick={exportFile}>
        <Download />
        {saved ? 'Download again' : spec ? 'Download openapi.json' : 'Download flowtape.mjs'}
      </button>
    </Dialog>
  )
}
export function Help({ close }: Close) {
  return (
    <Dialog title="From recording to mock API" close={close}>
      <h3>01 · Load your traffic</h3>
      <p>
        Export a HAR from your app’s Network panel, or pick a sample from the session menu. Processing
        stays on this device. No requests go to the recorded hosts.
      </p>
      <h3>02 · Rehearse a failure</h3>
      <p>
        Play with Space or drag across the timeline. The waveform illustrates overlapping intervals.
        Select a row, change the delay or JSON and use the toggle to exclude a response. Original shows
        the unedited synthetic fixture.
      </p>
      <h3>03 · Test the client</h3>
      <p>
        Export a server and run <code>node flowtape.mjs</code>. Point your local client to{' '}
        <code>http://127.0.0.1:4747</code>. Try the sample’s POST /api/payments twice to see the failure
        and recovery. Reloading clears edits.
      </p>
      <div className="spread">
        <a href={repo} target="_blank" rel="noreferrer">
          Source & CLI <ArrowUpRight />
        </a>
        <a href={github} target="_blank" rel="noreferrer">
          Built by waskel_ji <ArrowUpRight />
        </a>
      </div>
    </Dialog>
  )
}
