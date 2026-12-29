import { analyse, type Job } from './analysis'

self.onmessage = ({ data }: MessageEvent<Job>) => {
  try {
    const result = analyse(data, (i, n) => self.postMessage({ progress: i / n }))
    self.postMessage({ result })
  } catch (err) {
    self.postMessage({ error: err instanceof Error ? err.message : String(err) })
  }
}
