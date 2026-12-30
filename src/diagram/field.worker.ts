import { sampleCell, validateAxes, type FieldCell, type FieldRequest } from './model'

let timer: ReturnType<typeof setTimeout> | undefined

self.onmessage = ({ data }: MessageEvent<FieldRequest>) => {
  clearTimeout(timer)
  const { n, starts, axes } = data
  const error = validateAxes(axes)
  if (error || !Number.isSafeInteger(n * n) || !Number.isInteger(n) || n < 1 || ![1, 3].includes(starts)) {
    postMessage({
      cells: [],
      complete: true,
      error: error || 'Choose a positive grid size and one or three starts.',
    })
    return
  }

  let index = 0
  function batch() {
    const deadline = performance.now() + 32
    const cells: FieldCell[] = []
    do {
      cells.push(sampleCell(data, index % n, Math.floor(index / n)))
      index++
    } while (index < n * n && cells.length < 24 && performance.now() < deadline)
    const complete = index === n * n
    postMessage({ cells, complete })
    if (!complete) timer = setTimeout(batch, 0)
  }
  batch()
}
