import { memo, useId, useState, useEffect, useRef } from 'react'
import type { PointerEvent } from 'react'
import { clamp, fmt } from '../presets'
import { Hatch } from '../ink'
import { positionOf, valuesAt, type Coords, type FieldCell, type FieldRequest } from './model'

const paints: Record<string, string> = {
  equilibrium: 'var(--t30)',
  oscillatory: 'var(--blue)',
  damped: 'var(--teal)',
  multistable: 'var(--ochre)',
  coexisting: 'var(--red)',
  unresolved: 'var(--muted)',
}
const labels: Record<string, string> = {
  equilibrium: 'Equilibrium',
  oscillatory: 'Oscillation',
  damped: 'Damped',
  multistable: 'Multistable',
  coexisting: 'Coexisting',
  unresolved: 'Unresolved',
}
const directions: Record<string, Coords> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowDown: [0, -1],
  ArrowUp: [0, 1],
}
const ticks = [0, 0.25, 0.5, 0.75, 1]
const width = 540,
  height = 350

type Field = { request: FieldRequest; cells: FieldCell[]; complete: boolean; error?: string }

function useField(request: FieldRequest) {
  const [data, setData] = useState<Field>()
  useEffect(() => {
    const w = new Worker(new URL('./field.worker.ts', import.meta.url), { type: 'module' })
    const cells: FieldCell[] = []
    w.onmessage = ({ data }: MessageEvent<Omit<Field, 'request'>>) => {
      cells.push(...data.cells)
      setData({ request, cells: cells.slice(), complete: data.complete, error: data.error })
      if (data.complete || data.error) w.terminate()
    }
    w.onerror = () => {
      setData({ request, cells: [], complete: false, error: 'Map computation stopped. Try a smaller grid.' })
      w.terminate()
    }
    w.postMessage(request)
    return () => w.terminate()
  }, [request])
  return data?.request === request ? data : undefined
}

const Tiles = memo(function Tiles({ cells, n }: { cells: FieldCell[]; n: number }) {
  const id = useId().replace(/\W/g, '')
  const dx = width / n,
    dy = height / n
  return (
    <g pointerEvents="none">
      <defs>
        <Hatch id={id} ink="var(--muted)" gap={5} />
        <Hatch id={id + 'partial'} ink="var(--ink)" gap={5} />
      </defs>
      <rect width={width} height={height} fill="var(--soft)" />
      <g shapeRendering="crispEdges">
        {cells.map((c) => (
          <rect
            key={c.j * n + c.i}
            x={c.i * dx}
            y={(n - 1 - c.j) * dy}
            width={dx}
            height={dy}
            fill={c.label === 'unresolved' ? 'url(#' + id + ')' : paints[c.label]}
          />
        ))}
        {cells
          .filter((c) => c.partial)
          .map((c) => (
            <rect
              key={'p' + (c.j * n + c.i)}
              x={c.i * dx}
              y={(n - 1 - c.j) * dy}
              width={dx}
              height={dy}
              fill={'url(#' + id + 'partial)'}
            />
          ))}
      </g>
      {ticks.slice(1, -1).map((t) => (
        <path
          key={t}
          d={'M' + t * width + ' 0v' + height + ' M0 ' + t * height + 'h' + width}
          fill="none"
          stroke="var(--paper)"
          strokeWidth={1}
          opacity={0.58}
          strokeDasharray="3 4"
        />
      ))}
    </g>
  )
})

export function Plane({
  request,
  point,
  setPoint,
}: {
  request: FieldRequest
  point: Coords
  setPoint: (p: Coords) => void
}) {
  const { axes, n } = request
  const field = useField(request)
  const cells = field?.cells ?? []
  const [x, y] = positionOf(axes, point)
  const px = x * width,
    py = (1 - y) * height
  const active = useRef<number | null>(null)
  const move = (ev: PointerEvent<SVGSVGElement>) => {
    const box = ev.currentTarget.getBoundingClientRect()
    const uv: Coords = [
      clamp((ev.clientX - box.left) / box.width, 0, 1),
      clamp((box.bottom - ev.clientY) / box.height, 0, 1),
    ]
    setPoint(valuesAt(axes, uv))
  }
  const examples = new Map<string, FieldCell>()
  const distance = (c: FieldCell) => Math.hypot(c.i + 0.5 - n / 2, c.j + 0.5 - n / 2)
  for (const cell of cells) {
    if (cell.error) continue
    const current = examples.get(cell.label)
    if (!current || distance(current) > distance(cell)) examples.set(cell.label, cell)
  }
  const failures = cells.filter((c) => c.error).length
  return (
    <>
      <div className="pd-status">
        <span data-testid="field-status" role="status">
          {field?.error ||
            (field?.complete ? 'Complete · ' + n + ' × ' + n : 'Sampling · ' + cells.length + ' / ' + n * n)}
        </span>
        <span>
          {request.starts === 1 ? '1 start per point' : '3 starts per point'} · t ={' '}
          {fmt(request.base.settings.duration, 5)}
        </span>
      </div>
      <div className="pd-progress" aria-hidden="true">
        <span style={{ width: (100 * cells.length) / (n * n) + '%' }} />
      </div>
      <div className="pd-frame">
        <div className="pd-plane">
          <svg
            viewBox={'0 0 ' + width + ' ' + height}
            preserveAspectRatio="none"
            role="application"
            tabIndex={0}
            data-testid="phase-map"
            aria-label="Phase diagram pin"
            aria-describedby="pd-instructions"
            aria-keyshortcuts="ArrowUp ArrowDown ArrowLeft ArrowRight"
            onPointerDown={(ev) => {
              if (!ev.isPrimary || ev.button !== 0) return
              ev.currentTarget.focus({ preventScroll: true })
              active.current = ev.pointerId
              ev.currentTarget.setPointerCapture(ev.pointerId)
              move(ev)
            }}
            onPointerMove={(ev) => {
              if (active.current === ev.pointerId) move(ev)
            }}
            onPointerUp={(ev) => {
              if (active.current === ev.pointerId) {
                move(ev)
                active.current = null
              }
            }}
            onPointerCancel={() => {
              active.current = null
            }}
            onLostPointerCapture={() => {
              active.current = null
            }}
            onKeyDown={(ev) => {
              const delta = directions[ev.key]
              if (!delta) return
              ev.preventDefault()
              const step = ev.shiftKey ? 0.1 : 0.01
              const next = valuesAt(axes, [x + step * delta[0], y + step * delta[1]])
              setPoint(delta[0] ? [next[0], point[1]] : [point[0], next[1]])
            }}
          >
            <Tiles cells={cells} n={n} />
            <g pointerEvents="none">
              <path
                d={'M0 ' + py + 'H' + width + ' M' + px + ' 0V' + height}
                stroke="var(--paper)"
                strokeWidth="2.5"
              />
              <path
                d={'M0 ' + py + 'H' + width + ' M' + px + ' 0V' + height}
                stroke="var(--ink)"
                strokeWidth="1"
                strokeDasharray="4 4"
              />
              <circle cx={px} cy={py} r={13} fill="#fffdf6" stroke="#1c2029" strokeWidth={1.5} />
              <circle
                data-testid="phase-pin"
                cx={px}
                cy={py}
                r={8.5}
                stroke="#1c2029"
                fill="#f9b633"
                strokeWidth="2"
              />
              <circle cx={px} cy={py} r={2.5} fill="#1c2029" />
            </g>
          </svg>
          {ticks.map((t) => (
            <span key={t} className="pd-tick pd-x" style={{ left: 100 * t + '%' }}>
              {fmt(valuesAt(axes, [t, 0])[0], 3)}
            </span>
          ))}
          {ticks.map((t) => (
            <span key={t} className="pd-tick pd-y" style={{ bottom: 100 * t + '%' }}>
              {fmt(valuesAt(axes, [0, t])[1], 3)}
            </span>
          ))}
          <span className="pd-caption pd-x-label">
            {axes[0].name}
            {axes[0].log ? ' · log scale' : ''}
          </span>
          <span className="pd-caption pd-y-label">
            {axes[1].name}
            {axes[1].log ? ' · log scale' : ''}
          </span>
        </div>
      </div>
      <div className="pd-key" aria-label="Sample a behaviour">
        {Object.keys(labels).map((label) => {
          const cell = examples.get(label)
          return (
            cell && (
              <button
                key={label}
                type="button"
                title={'Place the pin on a sampled ' + label + ' point'}
                onClick={() => setPoint(valuesAt(axes, [(cell.i + 0.5) / n, (cell.j + 0.5) / n]))}
              >
                <i
                  className={label === 'unresolved' ? 'pd-hatch' : ''}
                  style={{ backgroundColor: label === 'unresolved' ? 'transparent' : paints[label] }}
                />
                {labels[label]}
              </button>
            )
          )
        })}
      </div>
      {failures > 0 && <p className="hint">{failures} failed integrations marked unresolved.</p>}
    </>
  )
}
