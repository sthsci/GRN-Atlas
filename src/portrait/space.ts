import { scaleLinear } from 'd3'
import { PerspectiveCamera, Vector3 } from 'three'
import type { Trace } from '../types'

export type Axes = [number, number, number]
export type View = { camera: PerspectiveCamera; width: number; height: number }
export type Point = { x: number; y: number; depth: number }

export function phaseSpace(traces: Trace[], axes: Axes) {
  const limits = axes.map((axis) => {
    let peak = 0
    for (const trace of traces) for (const row of trace.values) peak = Math.max(peak, row[axis])
    return scaleLinear()
      .domain([0, peak || 1])
      .nice(5)
      .domain()[1]
  })
  const [x, y, z] = axes
  const paths = traces.map((tr) =>
    tr.values.map(
      (row) => new Vector3(row[x] / limits[0] - 0.5, row[y] / limits[1] - 0.5, row[z] / limits[2] - 0.5)
    )
  )
  return { limits, paths }
}

const distance = 3.7
export function initialCamera() {
  const camera = new PerspectiveCamera(32, 1, 0.025, 40)
  camera.up.set(0, 0, 1)
  camera.position.set(2, 1.42, 1.05).setLength(distance)
  camera.lookAt(0, 0, 0)
  camera.updateMatrixWorld()
  return camera
}

export function fit(camera: PerspectiveCamera, width: number, height: number) {
  camera.aspect = width / height
  const padding = Math.min(width, height) < 355 ? 1.175 : 1.035
  camera.fov = (360 / Math.PI) * Math.atan(padding / (distance * Math.min(1, camera.aspect)))
  camera.updateProjectionMatrix()
}

export function projector({ camera, width, height }: View) {
  const v = new Vector3()
  return (position: Vector3): Point => {
    v.copy(position).project(camera)
    return { x: ((1 + v.x) * width) / 2, y: ((1 - v.y) * height) / 2, depth: v.z }
  }
}

export function screenPath(points: Vector3[], project: ReturnType<typeof projector>, frame: number) {
  const end = Math.min(frame, points.length - 1)
  const stride = Math.max(1, Math.ceil((points.length - 1) / 16384))
  let d = ''
  for (let i = 0; ; i = Math.min(i + stride, end)) {
    const p = project(points[i])
    d += (i ? 'L' : 'M') + p.x.toFixed(2) + ',' + p.y.toFixed(2)
    if (i === end) return d
  }
}

export function nearest(
  points: Vector3[],
  project: ReturnType<typeof projector>,
  frame: number,
  x: number,
  y: number
) {
  let result: number | undefined
  let best = 14 ** 2,
    depth = Infinity
  for (let i = Math.min(frame, points.length - 1); i >= 0; i--) {
    const p = project(points[i])
    const d = (x - p.x) ** 2 + (y - p.y) ** 2
    if (d < best - 0.25 || (Math.abs(d - best) <= 0.25 && p.depth < depth)) {
      result = i
      best = d
      depth = p.depth
    }
  }
  return result
}
