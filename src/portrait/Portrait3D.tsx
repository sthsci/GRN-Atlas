import { useId, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { KeyboardEvent, PointerEvent } from 'react'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { Maximize2, Minimize2, Minus, Plus, RotateCcw } from 'lucide-react'
import type { Gene, Trace } from '../types'
import { colour, fmt } from '../presets'
import { Icon } from '../ui'
import { Grid } from './Grid'
import { createRenderer } from './renderer'
import { fit, initialCamera, nearest, phaseSpace, projector, screenPath, type Axes, type View } from './space'
import './portrait.css'

type Props = {
  traces: Trace[]
  genes: Gene[]
  axes: Axes
  frame: number
  scrub: (index: number) => void
  run: number
}

function useCamera() {
  const viewport = useRef<HTMLDivElement>(null)
  const controls = useRef<OrbitControls | null>(null)
  const [view, setView] = useState<View>()
  useLayoutEffect(() => {
    const element = viewport.current!
    const camera = initialCamera()
    const orbit = new OrbitControls(camera, element)
    orbit.minDistance = 1.65
    orbit.maxDistance = 9
    orbit.maxTargetRadius = 0.65
    orbit.rotateSpeed = 0.72
    orbit.zoomSpeed = 1.18
    controls.current = orbit
    let width = 0,
      height = 0
    function refresh() {
      if (!width || !height) return
      camera.updateMatrixWorld()
      setView({ camera: camera.clone(), width, height })
    }
    function resize() {
      width = element.clientWidth
      height = element.clientHeight
      if (!width || !height) return
      fit(camera, width, height)
      refresh()
    }
    const observer = new ResizeObserver(resize)
    observer.observe(element)
    orbit.addEventListener('change', refresh)
    resize()
    return () => {
      observer.disconnect()
      orbit.removeEventListener('change', refresh)
      orbit.dispose()
      controls.current = null
    }
  }, [])
  return { view, controls, viewport }
}

function palette(element: Element) {
  const style = getComputedStyle(element)
  const ink = (name: string) => style.getPropertyValue('--' + name).trim()
  return { blue: ink('blue'), teal: ink('teal'), red: ink('red'), paper: ink('paper') }
}

function useScene(
  view: View | undefined,
  paths: ReturnType<typeof phaseSpace>['paths'],
  run: number,
  frame: number
) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const [scene, setScene] = useState<ReturnType<typeof createRenderer>>(null)
  const [theme, setTheme] = useState<ReturnType<typeof palette>>()
  useLayoutEffect(() => {
    const element = canvas.current!
    let renderer
    try {
      renderer = createRenderer(element)
    } catch {
      return
    }
    if (!renderer) return
    setScene(renderer)
    const update = () => setTheme(palette(element))
    update()
    const observer = new MutationObserver(update)
    observer.observe(element.closest('.app')!, { attributes: true, attributeFilter: ['class'] })
    const lost = () => setScene(null)
    element.addEventListener('webglcontextlost', lost)
    return () => {
      observer.disconnect()
      element.removeEventListener('webglcontextlost', lost)
      renderer.dispose()
    }
  }, [])
  useLayoutEffect(() => {
    if (!view || !theme || !scene) return
    scene.draw(view.camera, view.width, view.height, paths, run, frame, theme)
  }, [scene, theme, view, paths, run, frame])
  return { canvas, webgl: !!scene }
}

export default function Portrait3D({ traces, genes, axes, frame, run, scrub }: Props) {
  const { viewport, controls, view } = useCamera()
  const { paths, limits } = useMemo(() => phaseSpace(traces, axes), [traces, axes])
  const { canvas, webgl } = useScene(view, paths, run, frame)
  const [expanded, expand] = useState(false)
  const shell = useRef<HTMLDivElement>(null)
  const help = useId()
  const [hover, inspect] = useState<number>()
  const down = useRef<[number, number] | null>(null)
  const project = useMemo(() => view && projector(view), [view])
  const trace = traces[run]
  const index = Math.min(frame, trace.t.length - 1)
  const sample = hover === undefined ? index : Math.min(index, hover)
  const pinned = project && hover !== undefined ? project(paths[run][sample]) : undefined
  const lines = useMemo(
    () => project && paths.map((path) => screenPath(path, project, index)),
    [project, paths, index]
  )
  useLayoutEffect(() => inspect(undefined), [paths, view, run, frame])
  useLayoutEffect(() => {
    if (!expanded) return
    const box = shell.current!
    box.showPopover?.()
    viewport.current?.focus({ preventScroll: true })
    const close = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape') expand(false)
    }
    document.addEventListener('keydown', close)
    return () => {
      document.removeEventListener('keydown', close)
      box.hidePopover?.()
    }
  }, [expanded])
  function reset() {
    controls.current?.reset()
    inspect(undefined)
  }
  function onKey(ev: KeyboardEvent) {
    const orbit = controls.current
    if (!orbit) return
    switch (ev.key) {
      case 'ArrowRight':
        orbit.rotateLeft(-0.14)
        break
      case 'ArrowLeft':
        orbit.rotateLeft(0.14)
        break
      case 'ArrowUp':
        orbit.rotateUp(0.14)
        break
      case 'ArrowDown':
        orbit.rotateUp(-0.14)
        break
      case '=':
      case '+':
        orbit.dollyIn(0.84)
        break
      case '-':
        orbit.dollyOut(0.84)
        break
      case 'Home':
        reset()
        break
      default:
        return
    }
    ev.preventDefault()
  }
  function probe(ev: PointerEvent<HTMLDivElement>) {
    if (!project) return
    const box = ev.currentTarget.getBoundingClientRect()
    inspect(nearest(paths[run], project, index, ev.clientX - box.left, ev.clientY - box.top))
  }
  return (
    <div
      ref={shell}
      popover={expanded ? 'manual' : undefined}
      className={'orbit' + (expanded ? ' orbit-expanded' : '')}
    >
      <div className="orbit-actions">
        <div className="orbit-key">
          <span>Start</span>
          <i />
          <span>t = {fmt(trace.t[index], 4)}</span>
        </div>
        <div className="tools">
          <Icon label="Zoom out 3D" onClick={() => controls.current?.dollyOut(0.83)}>
            <Minus />
          </Icon>
          <Icon label="Zoom in 3D" onClick={() => controls.current?.dollyIn(0.83)}>
            <Plus />
          </Icon>
          <Icon label="Reset 3D view" onClick={reset}>
            <RotateCcw />
          </Icon>
          <Icon label={expanded ? 'Collapse 3D view' : 'Expand 3D view'} onClick={() => expand(!expanded)}>
            {expanded ? <Minimize2 /> : <Maximize2 />}
          </Icon>
        </div>
      </div>
      <div
        ref={viewport}
        className="orbit-view"
        data-testid="phase-3d"
        data-renderer={webgl ? 'webgl' : 'svg'}
        aria-label="3D phase portrait"
        aria-describedby={help}
        role="application"
        tabIndex={0}
        onKeyDown={onKey}
        onDoubleClick={reset}
        onPointerDown={(ev) => {
          down.current = [ev.clientX, ev.clientY]
          inspect(undefined)
        }}
        onPointerMove={(ev) => {
          if (!ev.buttons && ev.pointerType !== 'touch') probe(ev)
        }}
        onPointerUp={(ev) => {
          const start = down.current
          if (start && Math.hypot(start[0] - ev.clientX, start[1] - ev.clientY) < 4) probe(ev)
          down.current = null
        }}
        onPointerCancel={() => {
          down.current = null
          inspect(undefined)
        }}
        onPointerLeave={(ev) => {
          if (ev.pointerType !== 'touch') inspect(undefined)
        }}
      >
        {view && project && lines && (
          <svg
            viewBox={'0 0 ' + view.width + ' ' + view.height}
            data-figure="phase"
            role="img"
            aria-label="Phase portrait"
          >
            <Grid view={view} axes={axes} genes={genes} limits={limits} />
            {axes.map((axis, k) => {
              const point = paths[run][sample]
              const p = project(point)
              const far = view.camera.position.getComponent(k) > 0 ? -0.5 : 0.5
              const foot = project(point.clone().setComponent(k, far))
              return (
                <line
                  key={axis}
                  x1={p.x}
                  y1={p.y}
                  x2={foot.x}
                  y2={foot.y}
                  stroke={colour(axis)}
                  strokeWidth="1.1"
                  strokeDasharray="3 4"
                  opacity={pinned ? 0.8 : 0.52}
                />
              )
            })}
            <g className="orbit-vector">
              {lines.map((d, k) => (
                <path
                  key={k}
                  data-testid={k === run ? 'phase-3d-line' : undefined}
                  d={d}
                  fill="none"
                  stroke="var(--blue)"
                  strokeWidth={k === run ? 2.8 : 1.6}
                  strokeOpacity={k === run ? 1 : 0.34}
                  strokeLinejoin="round"
                  strokeLinecap="round"
                />
              ))}
              {[0, index].map((i, k) => {
                const p = project(paths[run][i])
                return (
                  <circle
                    key={k}
                    cx={p.x}
                    cy={p.y}
                    r={k ? 5.5 : 4.5}
                    stroke="var(--paper)"
                    strokeWidth="1.25"
                    fill={k ? 'var(--red)' : 'var(--teal)'}
                  />
                )
              })}
            </g>
          </svg>
        )}
        <canvas ref={canvas} aria-hidden="true" />
        {pinned && <span className="orbit-probe" style={{ left: pinned.x, top: pinned.y }} />}
      </div>
      {expanded && (
        <label className="orbit-time">
          Time
          <input
            aria-label="3D timeline"
            type="range"
            min={0}
            max={trace.t.length - 1}
            value={index}
            aria-valuetext={fmt(trace.t[index], 5)}
            onChange={(ev) => scrub(+ev.target.value)}
          />
          {fmt(trace.t.at(-1)!, 5)}
        </label>
      )}
      <div className="orbit-readout">
        <span>
          t <b>{fmt(trace.t[sample], 4)}</b>
        </span>
        {axes.map((axis) => (
          <span key={axis}>
            <em style={{ color: colour(axis) }}>{genes[axis].name}</em>{' '}
            <b>{fmt(trace.values[sample][axis], 4)}</b>
          </span>
        ))}
      </div>
      <p className="hint" id={help}>
        Drag to orbit · Scroll or pinch to zoom · Point to inspect
      </p>
    </div>
  )
}
