import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Check, Copy, X } from 'lucide-react'
import type { Route } from './engine'
export const repo = 'https://github.com/rahulwaskale99/flowtape'
export const github = 'https://github.com/rahulwaskale99'
export const hue = (r: Route) =>
  !r.enabled
    ? '#6b7380'
    : r.status >= 400
      ? 'var(--red)'
      : r.status >= 300
        ? 'var(--amber)'
        : r.method === 'GET'
          ? 'var(--mint)'
          : r.method === 'POST'
            ? 'var(--sky)'
            : 'var(--purple)'
export const clock = (ms: number) =>
  Math.floor(ms / 1000)
    .toString()
    .padStart(2, '0') +
  '.' +
  (Math.floor(ms) % 1000).toString().padStart(3, '0')
export function download(name: string, value: string, type: string) {
  const a = document.createElement('a')
  const url = URL.createObjectURL(new Blob([value], { type }))
  a.href = url
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 15000)
}
export function CopyButton({ value, label = 'Copy' }: { value: string; label?: string }) {
  const [state, set] = useState('idle')
  return (
    <button
      className="icon"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value)
          set('ok')
        } catch {
          set('error')
        }
        setTimeout(() => set('idle'), 1800)
      }}
      title={state === 'ok' ? 'Copied' : label}
      aria-label={label}
    >
      {state === 'ok' ? <Check /> : state === 'error' ? <small>Denied</small> : <Copy />}
    </button>
  )
}
export function Dialog({
  title,
  close,
  children,
}: {
  title: string
  close: () => void
  children: ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current!
    d.showModal()
    return () => d.close()
  }, [])
  return (
    <dialog
      ref={ref}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close()
      }}
      aria-label={title}
    >
      <section className="dialog">
        <div className="spread">
          <h2>{title}</h2>
          <button className="icon" aria-label="Close" onClick={close}>
            <X />
          </button>
        </div>
        {children}
      </section>
    </dialog>
  )
}
export function Git() {
  return (
    <svg viewBox="0 0 16 16" fill="currentColor">
      <path d="M8 .3a7.9 7.9 0 0 0-2.5 15.4c.4.07.54-.18.54-.38v-1.5c-2.22.48-2.69-.95-2.69-.95-.36-.93-.89-1.18-.89-1.18-.73-.5.05-.49.05-.49.8.06 1.23.83 1.23.83.72 1.23 1.88.88 2.34.68.07-.52.28-.88.51-1.08-1.78-.2-3.65-.88-3.65-3.98 0-.87.31-1.58.82-2.14-.08-.2-.35-1.02.08-2.13 0 0 .68-.22 2.2.82a7.64 7.64 0 0 1 4.02 0c1.52-1.04 2.2-.82 2.2-.82.43 1.11.16 1.93.08 2.13.51.56.82 1.27.82 2.14 0 3.1-1.88 3.77-3.67 3.98.3.25.55.74.55 1.49v2.2c0 .2.14.45.54.38A7.9 7.9 0 0 0 8 .3Z" />
    </svg>
  )
}
