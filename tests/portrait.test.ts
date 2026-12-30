import { describe, expect, it } from 'vitest'
import { Vector3 } from 'three'
import { simulate } from '../src/engine'
import { preset } from '../src/presets'
import { fit, initialCamera, nearest, phaseSpace, projector, screenPath } from '../src/portrait/space'

describe('Three-gene phase portrait', () => {
  it('preserves the chosen coordinates on shared axes for all starts', () => {
    const trace = simulate(preset(8))
    const rows = [
      [0.04, 0.1, 0, 0],
      [0.01, 0.07, 0, 0.64],
    ]
    const traces = [
      { ...trace, values: rows },
      { ...trace, values: [[0.2, 0, 0, 0.02]] },
    ]
    const axes: [number, number, number] = [3, 0, 2]
    const { paths, limits } = phaseSpace(traces, axes)
    expect(limits[1]).toBeGreaterThanOrEqual(0.2)
    expect(limits[2]).toBeGreaterThan(0)
    paths.forEach((path, i) =>
      path.forEach((v, j) =>
        axes.forEach((gene, k) => {
          expect((v.getComponent(k) + 0.5) * limits[k]).toBeCloseTo(traces[i].values[j][gene], 12)
        })
      )
    )
  })

  it('projects depth and preserves the vertical scale on resize', () => {
    const camera = initialCamera()
    fit(camera, 400, 320)
    const project = projector({ camera, width: 400, height: 320 })
    const a = project(new Vector3())
    const b = project(new Vector3(0, 0, 0.4))
    expect(b.y).toBeLessThan(a.y)
    expect(b.depth).toBeLessThan(a.depth)
    fit(camera, 520, 320)
    const wide = projector({ camera, width: 520, height: 320 })
    expect(wide(new Vector3(0, 0, 0.4)).y).toBeCloseTo(b.y)
    expect(wide(new Vector3()).x).toBeCloseTo(260)
  })

  it('picks the front sample at crossings and ignores future samples', () => {
    const camera = initialCamera()
    fit(camera, 360, 340)
    const project = projector({ camera, width: 360, height: 340 })
    const points = [new Vector3(), camera.position.clone().multiplyScalar(0.1)]
    expect(nearest(points, project, 0, 180, 170)).toBe(0)
    expect(nearest(points, project, 1, 180, 170)).toBe(1)
    expect(nearest(points, project, 1, 0, 0)).toBeUndefined()
  })

  it('retains the exact playback endpoint when drawing long traces', () => {
    const points = Array.from({ length: 33000 }, (_, i) => new Vector3(i, 0, 0))
    const project = (v: Vector3) => ({ x: v.x, y: v.y, depth: v.z })
    expect(screenPath(points, project, 0)).toBe('M0.00,0.00')
    const path = screenPath(points, project, 32767)
    expect(path.endsWith('L32767.00,0.00')).toBe(true)
    expect(path.split('L').length).toBeLessThanOrEqual(16385)
  })
})
