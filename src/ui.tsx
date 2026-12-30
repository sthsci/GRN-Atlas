import { memo, useState, useEffect, useRef } from 'react'
import type { ReactNode } from 'react'
import { X } from 'lucide-react'
import katex from 'katex'
import { clamp } from './presets'
import { cutPaper } from './ink'
export function Mark() {
  return (
    <svg viewBox="-20 -18 46 38" aria-hidden="true">
      <path d={cutPaper(3, 15)} transform="translate(6 3) scale(1.05 .92)" fill="var(--t30)" />
      <path d={cutPaper(3, 15)} fill="var(--blue)" />
      <path d="M-8 0H4M4-6V6" stroke="var(--paper)" strokeWidth="3" fill="none" />
    </svg>
  )
}
export function Icon({
  label,
  children,
  onClick,
  disabled,
  active,
}: {
  label: string
  children: ReactNode
  onClick: () => void
  disabled?: boolean
  active?: boolean
}) {
  return (
    <button
      aria-label={label}
      title={label}
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={'icon ' + (active ? 'active' : '')}
    >
      {children}
    </button>
  )
}
export function Modal({
  title,
  close,
  children,
  wide = false,
}: {
  title: string
  close: () => void
  children: ReactNode
  wide?: boolean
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
      aria-label={title}
      className={wide ? 'wide' : ''}
      onCancel={close}
      onClick={(e) => {
        if (e.target === e.currentTarget) close()
      }}
    >
      <div>
        <header>
          <h2>{title}</h2>
          <Icon label="Close" onClick={close}>
            <X />
          </Icon>
        </header>
        <div className="inside">{children}</div>
      </div>
    </dialog>
  )
}
export const MathText = memo(function MathText({ tex }: { tex: string }) {
  return (
    <span
      className="formula"
      dangerouslySetInnerHTML={{
        __html: katex.renderToString('\\displaystyle ' + tex, { throwOnError: false, trust: false, output: 'htmlAndMathml' }),
      }}
    />
  )
})
export function Numeric({
  label,
  value,
  set,
  min = 0,
  max = 1e10,
  step = 'any',
}: {
  label: string
  value: number
  set: (x: number) => void
  min?: number
  max?: number
  step?: number | 'any'
}) {
  const [draft, edit] = useState<string | null>(null)
  const commit = () => {
    if (draft !== null && draft.trim() !== '' && Number.isFinite(+draft) && +draft !== value)
      set(clamp(+draft, min, max))
    edit(null)
  }
  return (
    <input
      aria-label={label}
      type="number"
      min={min}
      max={max}
      step={step}
      value={draft ?? value}
      onChange={(e) => edit(e.target.value)}
      onBlur={commit}
      onKeyDown={(ev) => {
        if (ev.key === 'Enter') ev.currentTarget.blur()
        if (ev.key === 'Escape') edit(null)
      }}
    />
  )
}
export function Slider({
  label,
  symbol,
  value,
  set,
  min = 0,
  max = 10,
  log = false,
  lower = min,
}: {
  label: string
  symbol?: string
  value: number
  set: (x: number) => void
  min?: number
  max?: number
  log?: boolean
  lower?: number
}) {
  const lo = log ? Math.log10(min) : min,
    hi = log ? Math.log10(max) : max
  const frac = clamp(((log ? Math.log10(value) : value) - lo) / (hi - lo), 0, 1)
  return (
    <div className="param">
      <div className="row">
        <span>
          {symbol && <i>{symbol}</i>}
          {label}
        </span>
        <Numeric label={label} value={value} set={set} min={lower} />
      </div>
      <input
        aria-label={label + ' slider'}
        aria-valuetext={String(value)}
        type="range"
        min={0}
        max={1000}
        value={Math.round(frac * 1000)}
        style={{ '--fill': frac * 100 + '%' } as React.CSSProperties}
        onChange={(ev) => {
          const v = lo + ((hi - lo) * +ev.target.value) / 1000
          set(Number((log ? 10 ** v : v).toPrecision(4)))
        }}
      />
    </div>
  )
}
