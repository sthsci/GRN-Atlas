import { explore, type Study, type RecordPoint } from './study'

let job: ReturnType<typeof explore> | undefined
let paused = false

function progress() {
  if (!job || paused) return
  const points: RecordPoint[] = []
  try {
    const start = performance.now()
    do {
      const next = job.next()
      if (next.done) {
        postMessage({ points, complete: true, tree: next.value })
        job = undefined
        return
      }
      points.push(next.value)
    } while (performance.now() - start < 40)
    postMessage({ points })
    setTimeout(progress, 0)
  } catch (error) {
    postMessage({ points, error: String(error) })
    job = undefined
  }
}

self.onmessage = ({ data }: { data: 'pause' | 'resume' | Study }) => {
  if (data === 'pause') {
    paused = true
    return
  }
  if (data === 'resume') {
    if (!paused) return
    paused = false
  } else job = explore(data)
  progress()
}
