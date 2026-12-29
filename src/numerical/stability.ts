import type { Equilibrium } from '../types'

type Matrix = number[][]
type Spectrum = Equilibrium['eigenvalues']
export type Field = (x: number[]) => number[]
export const norm = (x: number[]) => Math.max(0, ...x.map(Math.abs))

export function jacobian(f: Field, x: number[]): Matrix {
  const base = f(x)
  const columns = x.map((value, j) => {
    const h = Math.cbrt(Number.EPSILON) * Math.max(0.001, Math.abs(value))
    const at = (d: number) => f(x.map((v, i) => (i === j ? v + d : v)))
    const plus = at(h)
    if (value >= h) return at(-h).map((v, i) => (plus[i] - v) / (2 * h))
    return at(2 * h).map((v, i) => (4 * plus[i] - 3 * base[i] - v) / (2 * h))
  })
  return x.map((_, i) => columns.map((col) => col[i]))
}

function solve(a: Matrix, b: number[]): number[] | null {
  const n = b.length
  const m = a.map((row, i) => [...row, b[i]])
  for (let k = 0; k < n; k++) {
    let pivot = k
    for (let i = k + 1; i < n; i++) if (Math.abs(m[i][k]) > Math.abs(m[pivot][k])) pivot = i
    if (Math.abs(m[pivot][k]) < 1e-15) return null
    const row = m[pivot]
    m[pivot] = m[k]
    m[k] = row
    for (let i = k + 1; i < n; i++) {
      const factor = m[i][k] / row[k]
      for (let j = k + 1; j <= n; j++) m[i][j] -= factor * row[j]
    }
  }
  const x = b.slice()
  for (let i = n - 1; i >= 0; i--) {
    let v = m[i][n]
    for (let j = i + 1; j < n; j++) v -= m[i][j] * x[j]
    x[i] = v / m[i][i]
  }
  return x
}

export function root(f: Field, seed: number[]): number[] | null {
  let x = seed.slice()
  for (let iteration = 0; iteration < 40; iteration++) {
    const y = f(x)
    const error = norm(y)
    if (y.every((v, i) => Math.abs(v) <= 1e-11 * (1 + x[i]))) return x
    const delta = solve(jacobian(f, x), y)
    if (!delta) return null
    let step = 1
    while (step >= 1 / 4096) {
      const next = x.map((v, i) => Math.max(0, v - step * delta[i]))
      if (next.every(Number.isFinite) && norm(f(next)) < error) {
        x = next
        break
      }
      step /= 2
    }
    if (step < 1 / 4096) return null
  }
  return null
}

function reflect(a: Matrix, start: number, vector: number[]) {
  const length = Math.hypot(...vector)
  if (length === 0) return
  vector[0] += vector[0] < 0 ? -length : length
  const scale = Math.hypot(...vector)
  const v = vector.map((z) => z / scale)
  for (let j = 0; j < a.length; j++) {
    let dot = 0
    for (let i = 0; i < v.length; i++) dot += v[i] * a[start + i][j]
    for (let i = 0; i < v.length; i++) a[start + i][j] -= 2 * v[i] * dot
  }
  for (const row of a) {
    let dot = 0
    for (let i = 0; i < v.length; i++) dot += v[i] * row[start + i]
    for (let i = 0; i < v.length; i++) row[start + i] -= 2 * dot * v[i]
  }
}

function spectrum(h: Matrix): Spectrum {
  const n = h.length
  if (!n) return []
  if (n === 1) return [{ re: h[0][0], im: 0 }]
  if (n === 2) {
    const [[a, b], [c, d]] = h
    const mean = (a + d) / 2
    const discriminant = ((a - d) / 2) ** 2 + b * c
    const re = Math.sqrt(Math.max(0, discriminant))
    const im = Math.sqrt(Math.max(0, -discriminant))
    return [
      { re: mean + re, im },
      { re: mean - re, im: -im },
    ]
  }
  for (let iteration = 0; iteration < 120; iteration++) {
    for (let i = n - 1; i > 0; i--) {
      if (Math.abs(h[i][i - 1]) <= 1e-14 * (1 + Math.abs(h[i][i]) + Math.abs(h[i - 1][i - 1]))) {
        const left = spectrum(h.slice(0, i).map((row) => row.slice(0, i)))
        const right = spectrum(h.slice(i).map((row) => row.slice(i)))
        return left.concat(right)
      }
    }
    const a = h[n - 2][n - 2],
      b = h[n - 2][n - 1],
      c = h[n - 1][n - 2],
      d = h[n - 1][n - 1]
    const exceptional = iteration % 12 === 11
    const shift = d + 0.75 * (Math.abs(c) + Math.abs(h[n - 2][n - 3]))
    const sum = exceptional ? 2 * shift : a + d
    const product = exceptional ? shift * shift : a * d - b * c
    // Implicit double shift. Chase the bulge formed by (H² − sum H + product I)e₁.
    const p = h[0][0],
      q = h[1][0]
    reflect(h, 0, [p * (p - sum) + h[0][1] * q + product, q * (p + h[1][1] - sum), q * h[2][1]])
    for (let k = 1; k < n - 1; k++) {
      reflect(
        h,
        k,
        h.slice(k, k + 3).map((row) => row[k - 1])
      )
      for (let j = k + 1; j < Math.min(n, k + 3); j++) h[j][k - 1] = 0
    }
  }
  return []
}

export function eigenvalues(a: Matrix): Spectrum {
  const scale = Math.max(0, ...a.map(norm))
  if (!Number.isFinite(scale)) return []
  if (scale === 0) return a.map(() => ({ re: 0, im: 0 }))
  const h = a.map((row) => row.map((v) => v / scale))
  for (let k = 0; k < h.length - 2; k++) {
    reflect(
      h,
      k + 1,
      h.slice(k + 1).map((row) => row[k])
    )
    for (let j = k + 2; j < h.length; j++) h[j][k] = 0
  }
  const values = spectrum(h)
  if (values.length !== a.length) return []
  return values.map(({ re, im }) => ({ re: scale * re, im: scale * im }))
}

export function examine(f: Field, x: number[]): Equilibrium {
  const values = eigenvalues(jacobian(f, x))
  const real = values.map((v) => v.re)
  const threshold = 1e-7 * Math.max(1, ...values.map((v) => Math.hypot(v.re, v.im)))
  const hasPositive = real.some((r) => r > threshold)
  const stability = !values.length
    ? 'uncertain'
    : real.every((r) => r < -threshold)
      ? 'stable'
      : hasPositive && real.some((r) => r < -threshold)
        ? 'saddle'
        : hasPositive
          ? 'unstable'
          : 'uncertain'
  return { x, stability, eigenvalues: values }
}
