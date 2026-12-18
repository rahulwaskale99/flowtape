import { useEffect, useRef, useState, useMemo } from 'react'
import { createRoot } from 'react-dom/client'
import {
  ArrowUpRight,
  BookOpen,
  ChevronDown,
  Download,
  FileUp,
  Filter,
  Layers,
  RotateCcw,
  Search,
  ShieldCheck,
  Upload,
  X,
} from 'lucide-react'

import './style.css'
import { type Route, type Session, duration, valid } from './engine'
import { Git, hue, repo, github, Dialog } from './utils'
import { samples } from './demos'
import { Wave } from './Wave'
import { Inspector } from './Inspector'
import { Help, ExportDialog, ImportDialog } from './Dialogs'
function focusRow(session: Session) {
  return session.rows.find((r) => r.status >= 400) || session.rows[0]
}
const initial = samples[0]
const cursorFor = (r: Route) => r.start + Math.round(r.ms * 0.45)
function Studio() {
  const [session, set] = useState(initial),
    [original, source] = useState(initial)
  const [selected, select] = useState(focusRow(initial).id)
  const [at, seek] = useState(cursorFor(focusRow(initial))),
    [playing, play] = useState(false)
  const [speed, rate] = useState(1),
    [loop, repeat] = useState(false)
  const [dialog, modal] = useState(''),
    [file, attach] = useState<File>(),
    [input, query] = useState(''),
    [filter, status] = useState('All')
  const [showSide, inspect] = useState(false),
    [pending, switchTo] = useState<Session>()
  const search = useRef<HTMLInputElement>(null)
  const { rows } = session,
    total = duration(rows),
    current = rows.find((r) => r.id === selected)!
  const [page, setPage] = useState(0)
  const table = useRef<HTMLDivElement>(null)
  const byId = useMemo(() => new Map(original.rows.map((r) => [r.id, r])), [original])
  const visible = useMemo(
    () =>
      rows.filter(
        (r) =>
          (r.path + ' ' + r.method + ' ' + r.status).toLowerCase().includes(input.toLowerCase()) &&
          (filter === 'All' ||
            (filter === 'Errors'
              ? r.status >= 400
              : filter === 'Edited'
                ? r !== byId.get(r.id)
                : r.method === filter)),
      ),
    [rows, filter, input, byId],
  )
  const size = 75
  const pages = Math.ceil(visible.length / size)
  const currentPage = Math.max(0, Math.min(pages - 1, page))
  useEffect(() => setPage(0), [filter, input, original])
  useEffect(() => {
    if (table.current) table.current.scrollTop = 0
  }, [currentPage, filter, input, original])
  const errors = rows.filter((r) => r.enabled && r.status >= 400).length
  const open = (name: string) => {
    play(false)
    modal(name)
  }
  const close = () => modal('')
  const jump = (time: number) => {
    play(false)
    seek(time)
  }
  const toggle = () => {
    if (at >= total) seek(0)
    play((v) => !v)
  }
  useEffect(() => {
    if (!playing) return
    let frame = 0,
      start = performance.now() - at / speed
    const tick = (now: number) => {
      const t = Math.max(0, (now - start) * speed)
      if (t >= total && !loop) {
        seek(total)
        play(false)
        return
      }
      seek(t % total)
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [playing, speed, loop, total])
  useEffect(() => {
    const handle = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !dialog) inspect(false)
      if (
        dialog ||
        e.ctrlKey ||
        e.metaKey ||
        e.altKey ||
        ['INPUT', 'TEXTAREA', 'BUTTON', 'SELECT', 'SUMMARY'].includes((e.target as HTMLElement)?.tagName)
      )
        return
      if (e.key === ' ') {
        e.preventDefault()
        toggle()
      }
      if (e.key === '/') {
        e.preventDefault()
        search.current?.focus()
      }
    }
    window.addEventListener('keydown', handle)
    return () => window.removeEventListener('keydown', handle)
  })
  function load(s: Session) {
    source(s)
    set(s)
    jump(cursorFor(focusRow(s)))
    select(focusRow(s).id)
    close()
    query('')
    status('All')
    inspect(false)
  }
  function replace(s: Session) {
    if (session !== original) {
      switchTo(s)
      open('confirm')
    } else load(s)
  }
  function update(v: Partial<Route>) {
    const next = rows.map((r) =>
      r.id === selected ? (v.id === selected ? (v as Route) : { ...r, ...v }) : r,
    )
    set({ ...session, rows: next })
    jump(Math.min(at, duration(next)))
  }
  function choose(r: Route) {
    select(r.id)
    jump(cursorFor(r))
    inspect(true)
  }
  return (
    <div
      className="app"
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault()
        if (e.dataTransfer.files[0]) {
          attach(e.dataTransfer.files[0])
          open('import')
        }
      }}
    >
      <header>
        <div className="wrap spread">
          <a className="wordmark row" href={repo} target="_blank" rel="noreferrer">
            <svg
              className="brandwave"
              viewBox="0 0 42 40"
              fill="none"
              stroke="var(--mint)"
              strokeLinecap="round"
              strokeWidth="5.7"
              aria-hidden
            >
              <path d="M5 17v7M13 9v22M21 4v32M29 11v18M37 16v8" />
            </svg>
            FlowTape
          </a>
          <div className="by">
            <a href={github} target="_blank" rel="noreferrer">
              waskel_ji
              <ArrowUpRight />
            </a>
          </div>
          <nav className="row">
            <button className="quiet" onClick={() => open('help')} aria-label="How it works">
              <BookOpen />
              <span>How it works</span>
            </button>
            <a href={repo} target="_blank" rel="noreferrer" aria-label="GitHub repository">
              <Git />
            </a>
            <button
              className="secondary"
              onClick={() => {
                attach(undefined)
                open('import')
              }}
            >
              <Upload />
              Import HAR
            </button>
          </nav>
        </div>
      </header>
      <main className="wrap">
        <div className="spread title">
          <div>
            <div className="row name">
              <h1>
                {session.name}
                <ChevronDown />
                <select
                  aria-label="Choose a session"
                  value={samples.indexOf(original)}
                  onChange={(e) => replace(samples[+e.target.value])}
                >
                  {!samples.includes(original) && <option value={-1}>Imported session</option>}
                  {samples.map((s, i) => (
                    <option key={i} value={i}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </h1>
              <span className="tag">{samples.includes(original) ? 'Sample' : 'Local HAR'}</span>
            </div>
            <div className="stats row">
              <span>{rows.length} requests</span>
              <i />
              {(total / 1000).toFixed(2)} s<i />
              <span className={errors ? 'err' : ''}>
                {errors} error{errors !== 1 ? 's' : ''}
              </span>
            </div>
          </div>
          <div className="actions row">
            <button
              className="secondary reset"
              aria-label="Reset session"
              onClick={() => replace(original)}
            >
              <RotateCcw />
              <span>Reset</span>
            </button>
            <button className="primary" onClick={() => open('export')}>
              <Download />
              Export mock
            </button>
          </div>
        </div>
        {session.notes.length > 0 && (
          <details className="info">
            <summary>Import details · synthetic JSON values</summary>
            {session.notes.map((n) => (
              <p key={n}>{n}</p>
            ))}
          </details>
        )}
        <Wave
          rows={rows}
          at={at}
          duration={total}
          seek={jump}
          toggle={toggle}
          playing={playing}
          loop={loop}
          repeat={() => repeat(!loop)}
          speed={speed}
          rate={rate}
        />
        <div className={'workspace ' + (showSide ? 'detail' : '')}>
          <section className="panel network">
            <div className="spread panelhead">
              <h2>
                <Layers />
                Requests <small>{visible.length}</small>
              </h2>
              <div className="row filters">
                <label className="row search">
                  <Search />
                  <input
                    ref={search}
                    aria-label="Filter requests"
                    value={input}
                    placeholder="Filter requests"
                    onChange={(e) => query(e.target.value)}
                  />
                  {input ? (
                    <button className="icon" aria-label="Clear filter" onClick={() => query('')}>
                      <X />
                    </button>
                  ) : (
                    <kbd>/</kbd>
                  )}
                </label>
                <label className="row select">
                  <Filter />
                  {filter}
                  <ChevronDown />
                  <select
                    aria-label="Filter type"
                    value={filter}
                    onChange={(e) => status(e.target.value)}
                  >
                    {['All', 'Errors', 'Edited', ...new Set(rows.map((r) => r.method))].map((f) => (
                      <option key={f}>{f}</option>
                    ))}
                  </select>
                </label>
              </div>
            </div>
            <div className="grid columns">
              <span>Method</span>
              <span>Endpoint</span>
              <span>Status</span>
              <span>Waterfall</span>
              <span>Time</span>
            </div>
            <div className="table" ref={table}>
              {visible.slice(currentPage * size, (currentPage + 1) * size).map((r) => {
                const color = hue(r),
                  progress = (at / total) * 100
                return (
                  <button
                    key={r.id}
                    className={
                      'grid req ' +
                      (!r.enabled ? 'muted ' : '') +
                      (r.id === selected ? 'selected ' : '') +
                      (playing && at >= r.start && at <= r.start + r.ms ? 'live' : '')
                    }
                    onClick={() => choose(r)}
                    aria-pressed={r.id === selected}
                  >
                    <b className={'method ' + r.method}>{r.method}</b>
                    <code title={r.path}>
                      {r.path}
                      {r !== byId.get(r.id) && <small>{valid(r) ? ' •' : ' !'}</small>}
                    </code>
                    <span className="status" style={{ color }}>
                      <i />
                      {r.enabled ? r.status : 'Off'}
                    </span>
                    <span className="water">
                      <b
                        style={{
                          background: color,
                          left: (r.start / total) * 100 + '%',
                          width: (r.ms / total) * 100 + '%',
                          color,
                        }}
                      />
                      <em style={{ left: progress + '%' }} />
                    </span>
                    <span className="ms">{r.ms} ms</span>
                  </button>
                )
              })}
              {!visible.length && (
                <div className="empty">
                  No matching requests.{' '}
                  <button
                    onClick={() => {
                      query('')
                      status('All')
                    }}
                  >
                    Clear filters
                  </button>
                </div>
              )}
            </div>
            {pages > 1 && (
              <div className="spread pager">
                <button disabled={!currentPage} onClick={() => setPage(currentPage - 1)}>
                  Previous
                </button>
                Page {currentPage + 1} of {pages}
                <button disabled={currentPage === pages - 1} onClick={() => setPage(currentPage + 1)}>
                  Next
                </button>
              </div>
            )}
          </section>
          {showSide && (
            <button className="backdrop" onClick={() => inspect(false)} aria-label="Close inspector" />
          )}
          <Inspector
            key={selected}
            r={current}
            original={byId.get(selected)!}
            update={update}
            close={() => inspect(false)}
          />
        </div>
        <footer className="spread">
          <span className="row">
            <ShieldCheck />
            Local processing · No uploads
          </span>
          <div className="row">
            {location.protocol !== 'file:' && (
              <a href="./flowtape.html" download="flowtape.html">
                <FileUp />
                Offline app
              </a>
            )}
            <a href={github} target="_blank" rel="noreferrer">
              waskel_ji ↗
            </a>
          </div>
        </footer>
      </main>
      {dialog === 'help' && <Help close={close} />}
      {dialog === 'import' && <ImportDialog file={file} load={load} close={close} />}
      {dialog === 'export' && <ExportDialog session={session} close={close} />}
      {dialog === 'confirm' && (
        <Dialog title="Discard current edits?" close={close}>
          <p>The original recording stays unchanged. Your edits are only in this tab.</p>
          <button className="primary" onClick={() => load(pending!)}>
            Discard edits
          </button>
        </Dialog>
      )}
    </div>
  )
}
createRoot(document.getElementById('root')!).render(<Studio />)
