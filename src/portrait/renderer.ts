import {
  AmbientLight,
  Color,
  DirectionalLight,
  Fog,
  Mesh,
  MeshPhongMaterial,
  Scene,
  SphereGeometry,
  Vector3,
  WebGLRenderer,
  type PerspectiveCamera,
} from 'three'
import { Line2 } from 'three/addons/lines/Line2.js'
import { LineGeometry } from 'three/addons/lines/LineGeometry.js'
import { LineMaterial } from 'three/addons/lines/LineMaterial.js'

type Palette = { blue: string; teal: string; red: string; paper: string }

function trajectory(points: Vector3[], palette: Palette, material: LineMaterial) {
  const last = points.length - 1
  const stride = Math.max(1, Math.ceil(last / 16384))
  const index = (i: number) => Math.min(i * stride, last)
  const samples = Array.from({ length: Math.ceil(last / stride) + 1 }, (_, i) => points[index(i)])
  const start = new Color(palette.teal)
  const end = new Color(palette.blue)
  const tint = new Color()
  const colours = new Float32Array(3 * samples.length)
  samples.forEach((_, i) => tint.lerpColors(start, end, index(i) / Math.max(last, 1)).toArray(colours, 3 * i))
  const geometry = new LineGeometry().setFromPoints(samples).setColors(colours)
  const line = new Line2(geometry, material)
  let partial = -1
  let previous = -1
  function show(frame: number) {
    const head = Math.min(frame, last)
    if (head === previous) return
    previous = head
    geometry.instanceCount = Math.ceil(head / stride)
    if (stride === 1) return
    // Keep a decimated trace joined to the exact playback position.
    const tail = geometry.attributes.instanceEnd
    if (partial >= 0) tail.setXYZ(partial, ...samples[partial + 1].toArray())
    partial = head % stride ? geometry.instanceCount - 1 : -1
    if (partial >= 0) tail.setXYZ(partial, ...points[head].toArray())
    tail.needsUpdate = true
  }
  return { line, show }
}

export function createRenderer(canvas: HTMLCanvasElement) {
  const context = canvas.getContext('webgl2', { alpha: true, antialias: true })
  if (!context || context.isContextLost()) return null
  const renderer = new WebGLRenderer({ canvas, context, alpha: true, antialias: true })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
  const scene = new Scene()
  const fog = new Fog(0xffffff)
  scene.fog = fog
  const alphaToCoverage = !!context.getContextAttributes()?.antialias
  const active = new LineMaterial({ vertexColors: true, linewidth: 3, fog: true, alphaToCoverage })
  const muted = new LineMaterial({ linewidth: 1.6, fog: true, alphaToCoverage })
  const sphere = new SphereGeometry(1, 24, 16)
  const start = new Mesh(sphere, new MeshPhongMaterial({ shininess: 26 }))
  const current = new Mesh(sphere, new MeshPhongMaterial({ shininess: 26 }))
  const key = new DirectionalLight(0xffffff, 2.6)
  scene.add(start, current, key, new AmbientLight(0xffffff, 1.7))

  let paths: Vector3[][] | undefined
  let colours = ''
  let lines: ReturnType<typeof trajectory>[] = []
  let w = 0
  let h = 0
  function clearLines() {
    for (const { line } of lines) {
      scene.remove(line)
      line.geometry.dispose()
    }
    lines = []
  }

  const temp = new Vector3()
  function draw(
    camera: PerspectiveCamera,
    width: number,
    height: number,
    data: Vector3[][],
    run: number,
    frame: number,
    palette: Palette
  ) {
    if (width <= 0 || height <= 0 || !data[run]?.length) return
    if (width !== w || height !== h) {
      renderer.setSize(width, height, false)
      w = width
      h = height
    }
    const ramp = palette.teal + palette.blue
    if (paths !== data || colours !== ramp) {
      clearLines()
      paths = data
      colours = ramp
      lines = data.map((points) => trajectory(points, palette, active))
      lines.forEach(({ line }) => scene.add(line))
    }
    fog.color.set(palette.paper)
    muted.color.set(palette.blue).lerp(fog.color, 0.57)
    lines.forEach(({ line, show }, i) => {
      line.material = i === run ? active : muted
      show(frame)
    })

    camera.updateMatrixWorld()
    key.position.set(-0.45, 0.7, 1).applyQuaternion(camera.quaternion)
    fog.near = Math.max(0, camera.position.length() - 0.35)
    fog.far = fog.near + 2.1
    const points = data[run]
    start.position.copy(points[0])
    current.position.copy(points[Math.min(frame, points.length - 1)])
    start.material.color.set(palette.teal)
    current.material.color.set(palette.red)
    for (const marker of [start, current]) {
      const depth = -temp.copy(marker.position).applyMatrix4(camera.matrixWorldInverse).z
      const diameter = marker === start ? 9 : 12
      marker.scale.setScalar((diameter * depth) / (height * camera.projectionMatrix.elements[5]))
    }
    renderer.render(scene, camera)
  }

  function dispose() {
    clearLines()
    paths = undefined
    for (const item of [sphere, start.material, current.material, active, muted, renderer]) item.dispose()
  }
  return { draw, dispose }
}
