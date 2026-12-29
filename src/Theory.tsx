import { MathText } from './ui'
import type { Experiment } from './types'
import { preset } from './presets'
import { ArrowRight } from 'lucide-react'
const reading = [
  ['Maretvadakethope et al. (2026)', 'AC–DC multifunctionality', '10.1016/j.cels.2026.101715'],
  ['Perez-Carrasco et al. (2018)', 'Coupled toggle and oscillator', '10.1016/j.cels.2018.02.008'],
  ['Cotterell & Sharpe (2010)', 'An atlas of regulatory networks', '10.1038/msb.2010.74'],
  ['Huang et al. (2018)', 'Random circuit perturbation', '10.1186/s12918-018-0594-6'],
  ['Datseris, Rossi & Wagemakers (2023)', 'Tracking attractors and their basins', '10.1063/5.0159675'],
  ['de Groot et al. (2026)', 'Bonsai tree representations', '10.1038/s41587-026-03220-2'],
]
export function Theory({ load }: { load: (e: Experiment) => void }) {
  return (
    <article className="theory">
      <h1>From wiring to dynamics</h1>
      <p>
        How much can a circuit’s behaviour change while its wiring stays the same? Choose a network, perturb
        one parameter and follow the same genes over time.
      </p>
      <section>
        <h2>From an edge to an equation</h2>
        <p>
          Each dimensionless gene level has a basal source, a regulated source and first-order decay. A gene
          with no incoming edges has full production.
        </p>
        <MathText tex={String.raw`\frac{dx_i}{dt}=b_i+\alpha_i F_i(x,S)-\delta_i x_i`} />
        <p>
          The threshold K sets the half-response and the Hill coefficient n controls steepness. The two signs
          encode activation and repression.
        </p>
        <MathText tex={String.raw`H_+=\frac{x^n}{K^n+x^n}\qquad H_-=1-H_+`} />
        <p>
          For multiple inputs AND multiplies the gates. OR takes one minus the product of their complements.
          The additive model uses the arithmetic mean. Time and levels are in model units. S denotes an
          external signal.
        </p>
        <button onClick={() => load(preset(6))}>
          Try an input pulse <ArrowRight />
        </button>
      </section>
      <section>
        <h2>Two possible outcomes</h2>
        <p>
          In the symmetric toggle, both genes repress each other. The symmetric solution (2, 2) is a saddle. A
          small imbalance can move the system towards either of the two stable equilibria.
        </p>
        <MathText tex={String.raw`(x^*,y^*)=(5\pm2\sqrt{6},5\mp2\sqrt{6})`} />
        <p>
          Click a new starting point in the phase portrait. The dashed lines mark zero derivatives. At an
          intersection, the real parts of the Jacobian eigenvalues determine linear stability when none are
          zero.
        </p>
        <button onClick={() => load(preset(1))}>
          Open toggle switch <ArrowRight />
        </button>
      </section>
      <section>
        <h2>Can the circuit remember the input?</h2>
        <p>
          The AC–DC examples use promoter occupancy. An inducer alters the relative weights of promoter
          states. Binding parameters and relative degradation rates are stored as base-10 logarithms. The
          induction protocol drives X alone or both X and Y.
        </p>
        <p>
          Each sweep starts the next simulation at the preceding endpoint. A change with direction suggests
          memory, but finite dwell time can also cause lag. Repeat with longer integration and more signal
          levels. Sweeps alone cannot establish a bifurcation mechanism.
        </p>
        <button onClick={() => load(preset(8))}>
          Open AC–DC <ArrowRight />
        </button>
      </section>
      <section>
        <h2>What counts as evidence?</h2>
        <p>
          The adaptive Dormand–Prince solver controls local error. The sampling interval sets the resolution
          of the reported curves. Small residuals and stable roots support convergence. Repeated peaks,
          consistent periods and persistent amplitude support oscillatory behaviour over the observed
          interval. Amplitude is peak to trough over the second half of each run.
        </p>
        <p>
          A single initial condition may miss coexisting attractors. A simulation with a time-dependent drive
          can follow the input without oscillating on its own. Reduce the tolerances, sample more frequently
          and extend the run to check uncertain cases.
        </p>
        <MathText
          tex={String.raw`P(B\mid G)=\int\mathbf{1}\{\mathcal D(G,\theta)=B\}\,p(\theta\mid G)\,d\theta`}
        />
        <p>
          This is the chance of observing a behaviour under a specified parameter distribution, starting-state
          rule and measurement protocol. Changing any of them can change the answer. The similarity tree
          groups response profiles. Its branches do not establish physical bifurcations or ancestry.
        </p>
      </section>
      <section>
        <h2>Further reading</h2>
        {reading.map(([who, title, doi]) => (
          <a key={doi} href={'https://doi.org/' + doi} target="_blank" rel="noreferrer">
            {who} · {title} ↗
          </a>
        ))}
        <a href="https://academic.oup.com/bioinformatics/article/37/9/1327/5906505">
          Gene Circuit Explorer (GeneEx) ↗
        </a>
        <a href="https://github.com/MathSMaret/ACDC_paper">AC–DC source notebook and data ↗</a>
      </section>
    </article>
  )
}
