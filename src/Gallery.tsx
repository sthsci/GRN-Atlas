import { useEffect, useState } from 'react'
import type { Experiment } from './types'
import { Graph } from './Graph'
import { Strata } from './ink'
import { preset, presets } from './presets'

const traces: Record<number, number[][]> = {}

function useTraces() {
  const [, refresh] = useState(0)
  useEffect(() => {
    const waiting = presets.map((_, i) => i).filter((i) => !traces[i] && preset(i).net.genes.length)
    if (!waiting.length) return
    const worker = new Worker(new URL('./simulation.worker.ts', import.meta.url), { type: 'module' })
    const next = () => (waiting.length ? worker.postMessage({ e: preset(waiting[0]), count: 1 }) : worker.terminate())
    worker.onmessage = ({ data }) => {
      const i = waiting.shift()!
      if (!data.error) traces[i] = data.traces[0].values
      refresh((n) => n + 1)
      next()
    }
    next()
    return () => worker.terminate()
  }, [])
  return traces
}

export function Gallery({ load }: { load: (e: Experiment) => void }) {
  const runs = useTraces()
  return (
    <div className="gallery">
      {presets.map(([title, caption, doi, behaviour], i) => {
        const { net } = preset(i)
        return (
          <div key={title} className="specimen">
            <button onClick={() => load(preset(i))}>
              <span className="specimen-title">
                <strong>{title}</strong>
                <i>{i + 1}</i>
              </span>
              <em>{behaviour}</em>
              {net.genes.length ? <Graph net={net} /> : <span className="network" />}
              <span className="specimen-text">{caption}</span>
              {runs[i] && <Strata values={runs[i]} />}
            </button>
            {doi && (
              <a href={'https://doi.org/' + doi} target="_blank" rel="noreferrer">
                Reference ↗
              </a>
            )}
          </div>
        )
      })}
    </div>
  )
}
