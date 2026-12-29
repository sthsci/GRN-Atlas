export function generator(seed: number) {
  let state = seed >>> 0
  return () => {
    let x = (state = (state + 0x6d2b79f5) >>> 0)
    x = Math.imul(x ^ (x >>> 15), 1 | x)
    x ^= x + Math.imul(x ^ (x >>> 7), 61 | x)
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296
  }
}

export type Design = 'lhs' | 'sobol' | 'uniform'

const joeKuo: [degree: number, coefficients: number, initial: number[]][] = [
  [1, 0, [1]],
  [2, 1, [1, 3]],
  [3, 1, [1, 3, 1]],
  [3, 2, [1, 1, 1]],
  [4, 1, [1, 1, 3, 3]],
  [4, 4, [1, 3, 5, 13]],
  [5, 2, [1, 1, 5, 5, 17]],
]

function directions(dimension: number) {
  if (!dimension) return Array.from({ length: 32 }, (_, i) => (1 << (31 - i)) >>> 0)
  const [s, a, m] = joeKuo[dimension - 1]
  const v = m.map((value, i) => (value << (31 - i)) >>> 0)
  for (let i = s; i < 32; i++) {
    v[i] = v[i - s] ^ (v[i - s] >>> s)
    for (let k = 1; k < s; k++) if ((a >> (s - 1 - k)) & 1) v[i] ^= v[i - k]
    v[i] >>>= 0
  }
  return v
}

export function sobol(n: number, dimensions: number, shift: number[] = []): number[][] {
  if (dimensions > joeKuo.length + 1) throw new Error('Sobol sampling supports up to eight parameters.')
  const v = Array.from({ length: dimensions }, (_, j) => directions(j))
  const state = v.map((_, j) => shift[j] ?? 0)
  return Array.from({ length: n }, (_, i) => {
    if (i) {
      const bit = 31 - Math.clz32(i & -i)
      state.forEach((x, j) => (state[j] = (x ^ v[j][bit]) >>> 0))
    }
    return state.map((x) => x / 2 ** 32)
  })
}

export function sample(n: number, dimensions: number, seed: number, design: Design): number[][] {
  const rand = generator(seed)
  if (design === 'sobol')
    return sobol(
      n,
      dimensions,
      Array.from({ length: dimensions }, () => Math.floor(rand() * 2 ** 32))
    )
  const lhs = design === 'lhs'
  const points = Array.from({ length: n }, () => Array<number>(dimensions))
  for (let j = 0; j < dimensions; j++) {
    const strata = points.map((_, i) => i)
    if (lhs)
      for (let i = n - 1; i > 0; i--) {
        const k = Math.floor(rand() * (i + 1))
        ;[strata[i], strata[k]] = [strata[k], strata[i]]
      }
    points.forEach((row, i) => {
      row[j] = lhs ? (strata[i] + rand()) / n : rand()
    })
  }
  return points
}

export function interpolate(lo: number, hi: number, u: number, log: boolean) {
  if (!u) return lo
  if (u === 1) return hi
  return log ? Math.exp((1 - u) * Math.log(lo) + u * Math.log(hi)) : lo * (1 - u) + hi * u
}

export function grid(lo: number, hi: number, n: number, log: boolean): number[] {
  if (
    !Number.isFinite(lo) ||
    !Number.isFinite(hi) ||
    lo >= hi ||
    (log && lo <= 0) ||
    !Number.isInteger(n) ||
    n < 2
  )
    throw new Error('Check the range and number of levels.')
  return Array.from({ length: n }, (_, i) => interpolate(lo, hi, i / (n - 1), log))
}

export type Branch = { members: number[]; height: number; children?: [Branch, Branch] }

export function similarity(rows: number[][]) {
  const n = rows.length
  if (
    n < 2 ||
    !rows[0].length ||
    rows.some((r) => r.length !== rows[0].length || r.some((v) => !Number.isFinite(v)))
  )
    throw new Error('Provide at least two finite profiles with matching features.')
  const z = rows.map((row) => [...row])
  for (let j = 0; j < z[0].length; j++) {
    const mean = z.reduce((s, row) => s + row[j], 0) / n
    const sd = Math.sqrt(z.reduce((s, row) => s + (row[j] - mean) ** 2, 0) / (n - 1))
    z.forEach((row) => {
      row[j] = sd > 1e-10 * Math.max(1, Math.abs(mean)) ? (row[j] - mean) / sd : 0
    })
  }
  const dot = (x: number[], y: number[]) => x.reduce((s, v, i) => s + v * y[i], 0)
  const gram = z.map((row) => z.map((other) => dot(row, other)))
  const sumSquares = gram.reduce((s, r, i) => s + r[i], 0)
  const dist = z.map((_, i) =>
    z.map((_, j) => Math.sqrt(Math.max(0, gram[i][i] + gram[j][j] - 2 * gram[i][j])))
  )
  const forest: Branch[] = z.map((_, i) => ({ members: [i], height: 0 }))
  while (forest.length > 1) {
    let best = Infinity,
      a = 0,
      b = 1
    for (let i = 0; i < forest.length; i++)
      for (let j = i + 1; j < forest.length; j++) {
        const { members: left } = forest[i],
          { members: right } = forest[j]
        let d = 0
        for (const l of left) for (const r of right) d += dist[l][r]
        d /= left.length * right.length
        if (d < best) {
          best = d
          a = i
          b = j
        }
      }
    const children: [Branch, Branch] = [forest[a], forest[b]]
    forest[a] = { children, members: children.flatMap((c) => c.members), height: best }
    forest.splice(b, 1)
  }

  // For few circuits and many signal levels, diagonalise the smaller sample Gram matrix.
  const vectors = gram.map((r, i) => r.map((_, j): number => Number(i === j)))
  for (let pass = 0; pass < 50; pass++) {
    let changed = false
    for (let i = 0; i < n; i++)
      for (let j = i + 1; j < n; j++) {
        const off = gram[i][j]
        if (Math.abs(off) <= 1e-13 * Math.max(1, sumSquares)) continue
        changed = true
        const phi = 0.5 * Math.atan2(2 * off, gram[j][j] - gram[i][i])
        const c = Math.cos(phi),
          s = Math.sin(phi)
        const rotate = (row: number[]) => {
          const [x, y] = [row[i], row[j]]
          row[i] = c * x - s * y
          row[j] = s * x + c * y
        }
        gram.forEach(rotate)
        vectors.forEach(rotate)
        for (let k = 0; k < n; k++) {
          const [x, y] = [gram[i][k], gram[j][k]]
          gram[i][k] = c * x - s * y
          gram[j][k] = s * x + c * y
        }
      }
    if (!changed) break
  }
  const axes = z
    .map((_, i) => i)
    .sort((i, j) => gram[j][j] - gram[i][i])
    .slice(0, 2)
  const values = axes.map((i) => Math.max(0, gram[i][i]))
  const scores = vectors.map((v) => axes.map((axis, j) => v[axis] * Math.sqrt(values[j])))
  return { tree: forest[0], scores, fractions: values.map((x) => (sumSquares ? x / sumSquares : 0)) }
}
