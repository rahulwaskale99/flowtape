import { useRef, useState } from 'react'
import { Braces, ChevronDown, RotateCcw, SlidersHorizontal, ToggleLeft, ToggleRight } from 'lucide-react'
import { type Route, hasBody, valid, clamp } from './engine'
import { CopyButton, hue } from './utils'
const options = [200, 201, 202, 204, 301, 304, 400, 401, 403, 404, 409, 422, 429, 500, 502, 503, 504]
const tint = (token: string) =>
  token.endsWith(':')
    ? 'key'
    : token.startsWith('"')
      ? 'string'
      : /true|false|null|^\d/.test(token)
        ? 'value'
        : ''
function Json({ body, update }: { body: string; update?: (text: string) => void }) {
  const pre = useRef<HTMLPreElement>(null)
  return (
    <div className="editor">
      <pre aria-hidden ref={pre}>
        {body.length < 24000
          ? body
              .split(/("(?:[^"\\]|\\.)*"(?:\s*:)?|\b(?:true|false|null|\d+(?:\.\d+)?)\b)/g)
              .map((t, i) => (
                <span key={i} className={tint(t)}>
                  {t}
                </span>
              ))
          : body}
        {'\n'}
      </pre>
      <textarea
        aria-label="Response JSON"
        readOnly={!update}
        value={body}
        onChange={(e) => update?.(e.target.value)}
        onScroll={(e) => {
          if (pre.current) {
            pre.current.scrollTop = e.currentTarget.scrollTop
            pre.current.scrollLeft = e.currentTarget.scrollLeft
          }
        }}
        maxLength={300000}
        spellCheck={false}
        wrap="off"
      />
    </div>
  )
}
export function Inspector({
  r,
  original,
  update,
  close,
}: {
  r: Route
  original: Route
  update: (v: Partial<Route>) => void
  close: () => void
}) {
  const [recorded, set] = useState(false)
  const item = recorded ? original : r
  return (
    <aside className="panel inspector">
      <div className="spread panelhead">
        <h2>
          <SlidersHorizontal />
          Inspector
        </h2>
        <div className="row">
          <button
            title="Reset request"
            aria-label="Reset request"
            className="icon"
            onClick={() => {
              set(false)
              update(original)
            }}
          >
            <RotateCcw />
          </button>
          <button
            className={'icon enable ' + (r.enabled ? 'on' : '')}
            aria-label="Include in mock"
            title={r.enabled ? 'Exclude from mock' : 'Include in mock'}
            aria-pressed={r.enabled}
            onClick={() => update({ enabled: !r.enabled })}
          >
            {r.enabled ? <ToggleRight /> : <ToggleLeft />}
          </button>
        </div>
      </div>
      <div className="insides">
        <div className="row route">
          <b className={'method ' + r.method}>{r.method}</b>
          <code title={r.path}>{r.path}</code>
          <CopyButton value={r.path} label="Copy path" />
        </div>
        <div className="tabs">
          <button onClick={() => set(false)} aria-pressed={!recorded}>
            Mock response
          </button>
          <button onClick={() => set(true)} aria-pressed={recorded}>
            Original
          </button>
        </div>
        <div className="spread labels">
          <span>Status code</span>
          <span>Delay</span>
        </div>
        <div className="row fields">
          <div className="select row" style={{ color: hue(item) }}>
            <i />
            {item.status}
            <ChevronDown />
            <select
              aria-label="Status code"
              disabled={recorded}
              value={item.status}
              onChange={(e) => update({ status: +e.target.value })}
            >
              {[...new Set([...options, r.status, original.status])]
                .sort((a, b) => a - b)
                .map((n) => (
                  <option key={n}>{n}</option>
                ))}
            </select>
          </div>
          <input
            aria-label="Delay"
            type="range"
            min={0}
            max={Math.max(3000, item.ms)}
            disabled={recorded}
            step={1}
            value={item.ms}
            onChange={(e) => update({ ms: +e.target.value })}
          />
          <div className="row num">
            <input
              type="number"
              aria-label="Delay in milliseconds"
              value={item.ms}
              disabled={recorded}
              min={0}
              max={60000}
              onChange={(e) => update({ ms: clamp(Math.round(+e.target.value), 0, 60000) })}
            />{' '}
            ms
          </div>
        </div>
        {!recorded && (
          <div className="row presets">
            {[
              ['Success', 200, 120],
              ['Slow', 200, 3000],
              ['Rate limit', 429, 200],
              ['Outage', 503, 850],
            ].map(([label, status, ms]) => (
              <button
                key={label}
                onClick={() =>
                  update({
                    ms: +ms,
                    status: +status,
                    body: JSON.stringify(
                      { ok: status === 200, ...(+status >= 400 ? { error: label } : {}) },
                      null,
                      2,
                    ),
                  })
                }
              >
                {label}
              </button>
            ))}
          </div>
        )}
        <div className="codebox">
          <div className="spread">
            <span className="row">
              <Braces />
              Response body
            </span>
            <div className="row">
              <small>JSON</small>
              <CopyButton value={hasBody(item) ? item.body : ''} label="Copy JSON" />
            </div>
          </div>
          {hasBody(item) ? (
            <Json body={item.body} update={recorded ? undefined : (body) => update({ body })} />
          ) : (
            <p>No body for this response.</p>
          )}
        </div>
        <div className={'check ' + (!r.enabled ? '' : valid(item) ? 'good' : 'bad')}>
          {!r.enabled
            ? 'Excluded from export'
            : valid(item)
              ? recorded
                ? 'Captured timing · synthetic values'
                : 'Valid fixture'
              : 'Invalid JSON. Fix to export.'}
        </div>
        <button className="secondary mobile" onClick={close}>
          Back to requests
        </button>
      </div>
    </aside>
  )
}
