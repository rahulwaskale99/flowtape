import { useMemo, useState, useEffect } from 'react'
import { Pause, Play, Repeat2, SkipBack, SkipForward, ChevronDown } from 'lucide-react'
import { clock, hue } from './utils'
import type { Route } from './engine'
type Props = {
  rows: Route[]
  duration: number
  at: number
  seek: (t: number) => void
  playing: boolean
  toggle: () => void
  loop: boolean
  repeat: () => void
  speed: number
  rate: (s: number) => void
}
export function Wave({ rows, duration, at, seek, playing, toggle, loop, repeat, speed, rate }: Props) {
  // The envelope combines overlapping intervals. Fine hatching is deterministic for each sample.
  const [compact, setCompact] = useState(() => matchMedia('(max-width: 650px)').matches)
  useEffect(() => {
    const mq = matchMedia('(max-width: 650px)')
    const sync = () => setCompact(mq.matches)
    mq.addEventListener('change', sync)
    return () => mq.removeEventListener('change', sync)
  }, [])
  const waveform = useMemo(() => {
    const n = compact ? 99 : 342
    const bars = Array.from({ length: n }, () => ({ height: 0, color: '#364349', weight: 0 }))
    for (const row of rows) {
      if (!row.enabled) continue
      const left = Math.floor((row.start / duration) * n),
        right = Math.max(left + 1, Math.ceil(((row.start + row.ms) / duration) * n))
      for (let i = left; i < Math.min(n, right); i++) {
        const t = (i - left) / (right - left)
        const level =
          (0.38 + 0.62 * Math.pow(Math.sin(Math.PI * t), 0.7)) *
          (0.66 + 0.19 * Math.sin(i * 0.38 + row.id) + 0.14 * Math.cos(i * 0.13)) *
          (0.66 + 0.34 * Math.abs(Math.sin(i * 2.125 + row.id)))
        const bar = bars[i]
        bar.height += level * 62
        const weight = level + (row.status >= 400 ? 2 : 0)
        if (weight >= bar.weight) {
          bar.weight = weight
          bar.color = hue(row)
        }
      }
    }
    return (
      <svg viewBox={'0 0 ' + n * 4 + ' 84'} preserveAspectRatio="none" className="waveform" aria-hidden>
        {bars.map((bar, i) => {
          const h = 4 + 76 * (1 - Math.exp(-bar.height / 44))
          return (
            <rect key={i} x={i * 4} y={(84 - h) / 2} width={2.6} height={h} rx="1.2" fill={bar.color} />
          )
        })}
      </svg>
    )
  }, [rows, duration, compact])
  const prev = rows.findLast((r) => r.start < at - 1)?.start || 0
  const next = rows.find((r) => r.start > at + 1)?.start ?? duration
  return (
    <section className="transport panel">
      <div className="waveArea">
        <div className="lines">
          {Array.from({ length: 9 }, (_, i) => (
            <span key={i} style={{ left: i * 12.5 + '%' }}>
              <em>{((i * duration) / 8000).toFixed(2)}s</em>
            </span>
          ))}
        </div>
        {waveform}
        <div className="elapsed" style={{ width: (at / duration) * 100 + '%' }} />
        <div className="head" style={{ left: (at / duration) * 100 + '%' }}>
          <i />
        </div>
        <input
          className="scrub"
          type="range"
          aria-label="Timeline"
          min={0}
          max={duration}
          step={1}
          value={at}
          onChange={(e) => seek(+e.target.value)}
        />
      </div>
      <div className="controls spread">
        <div className="row playset">
          <button
            className="icon"
            title="Previous request"
            aria-label="Previous request"
            onClick={() => seek(prev)}
          >
            <SkipBack fill="currentColor" />
          </button>
          <button className="play" aria-label={playing ? 'Pause' : 'Play'} onClick={toggle}>
            {playing ? <Pause fill="currentColor" /> : <Play fill="currentColor" />}
          </button>
          <button
            className="icon"
            title="Next request"
            aria-label="Next request"
            onClick={() => seek(next)}
          >
            <SkipForward fill="currentColor" />
          </button>
          <button
            className={'icon loop ' + (loop ? 'on' : '')}
            aria-label="Loop"
            aria-pressed={loop}
            title="Loop"
            onClick={repeat}
          >
            <Repeat2 />
          </button>
          <div className="rate row">
            {speed}×<ChevronDown />
            <select value={speed} aria-label="Playback speed" onChange={(e) => rate(+e.target.value)}>
              {[0.25, 0.5, 1, 1.5, 2].map((s) => (
                <option key={s} value={s}>
                  {s}×
                </option>
              ))}
            </select>
          </div>
        </div>
        <div className="timestamp">
          <b>{clock(at)}</b>
          <span> / </span>
          {clock(duration)}s
        </div>
        <div className="legend row">
          <span>GET</span>
          <span>POST</span>
          <span>Other</span>
          <span>Errors</span>
        </div>
      </div>
    </section>
  )
}
