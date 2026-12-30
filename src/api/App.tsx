import { useEffect, useRef, useState, type ReactNode, type MouseEvent } from 'react'
import thinker from '../../docs/assets/grn-atlas.svg?inline'
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Check,
  ChevronDown,
  ChevronRight,
  Code2,
  Copy,
  ExternalLink,
  FlaskConical,
  Github,
  Info,
  Menu,
  Moon,
  Search,
  Sun,
  X,
} from 'lucide-react'
import {
  byId,
  entries,
  reference,
  searchEntries,
  shortName,
  symbolUrl,
  topLevel,
  type Entry,
} from './reference'
import { CircuitIllustration } from './CircuitIllustration'

type Route = { page: string; symbol: string | null }
type TocItem = { id: string; label: string }
const readRoute = (): Route => {
  const params = new URLSearchParams(location.search)
  return { page: params.get('page') || 'reference', symbol: params.get('symbol') }
}
const guideNames: Record<string, string> = {
  installation: 'Installation',
  quickstart: 'Quick start',
  examples: 'Examples',
  reference: 'API reference',
}
const guideToc: Record<string, TocItem[]> = {
  installation: [
    { id: 'core-install', label: 'Core package' },
    { id: 'optional-dependencies', label: 'Optional dependencies' },
    { id: 'notebook-install', label: 'Jupyter editor' },
    { id: 'verify-install', label: 'Verify installation' },
    { id: 'citation', label: 'Cite GRN Atlas' },
  ],
  quickstart: [
    { id: 'first-run', label: 'Run a preset' },
    { id: 'build-circuit', label: 'Build a circuit' },
    { id: 'inspect-results', label: 'Inspect the result' },
    { id: 'save-experiment', label: 'Save and replay' },
  ],
  examples: [
    { id: 'example-pulse', label: 'Time-varying inputs' },
    { id: 'example-occupancy', label: 'Cooperative binding' },
    { id: 'example-stochastic', label: 'Stochastic replicates' },
    { id: 'example-sweep', label: 'Parameter studies' },
    { id: 'example-editor', label: 'Interactive editing' },
  ],
}

function Inline({ children }: { children: string }) {
  return (
    <>
      {children
        .split(/(`[^`]+`)/g)
        .map((part, i) => (part.startsWith('`') ? <code key={i}>{part.slice(1, -1)}</code> : part))}
    </>
  )
}

function Highlight({ code }: { code: string }) {
  const tokens = code.split(
    /(#[^\n]*|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\b(?:import|from|as|for|in|def|return|class|if|else|with|raise|True|False|None|print)\b|\b\d+(?:\.\d+)?(?:e[-+]?\d+)?\b)/g,
  )
  return (
    <>
      {tokens.map((token, index) => {
        const kind = token.startsWith('#')
          ? 'comment'
          : /^['"]/.test(token)
            ? 'string'
            : /^(import|from|as|for|in|def|return|class|if|else|with|raise|True|False|None|print)$/.test(
                  token,
                )
              ? 'keyword'
              : /^\d/.test(token)
                ? 'number'
                : ''
        return kind ? (
          <span className={`token-${kind}`} key={index}>
            {token}
          </span>
        ) : (
          token
        )
      })}
    </>
  )
}

function CopyButton({ text, label = 'Copy code' }: { text: string; label?: string }) {
  const [status, setStatus] = useState('')
  useEffect(() => {
    if (status) {
      const timer = window.setTimeout(() => setStatus(''), 2200)
      return () => window.clearTimeout(timer)
    }
  }, [status])
  return (
    <button
      className="copy-button"
      aria-label={label}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text)
          setStatus('Copied')
        } catch {
          setStatus('Select code to copy')
        }
      }}
    >
      {status === 'Copied' ? <Check size={14} /> : <Copy size={14} />}
      <span aria-live="polite">{status || 'Copy'}</span>
    </button>
  )
}

function CodeBlock({
  code,
  title = 'Python',
  language = 'python',
}: {
  code: string
  title?: string
  language?: string
}) {
  return (
    <div className="code-block">
      <div className="code-toolbar">
        <span>
          <Code2 size={14} />
          {title}
        </span>
        <CopyButton text={code} />
      </div>
      <pre tabIndex={0} aria-label={`${title} code`}>
        <code data-language={language}>
          <Highlight code={code} />
        </code>
      </pre>
    </div>
  )
}

function SectionTitle({ id, children }: { id: string; children: ReactNode }) {
  return (
    <h2 id={id} aria-labelledby={`${id}-title`}>
      <span id={`${id}-title`}>{children}</span>
      <a
        className="heading-anchor"
        href={`#${id}`}
        aria-label={`Link to ${typeof children === 'string' ? children : id}`}
      >
        #
      </a>
    </h2>
  )
}

function Notice({ title, children }: { title: string; children: ReactNode }) {
  return (
    <aside className="notice">
      <Info size={18} />
      <div>
        <strong>{title}</strong>
        <div>{children}</div>
      </div>
    </aside>
  )
}

function ApiLink({ id, children }: { id: string; children?: ReactNode }) {
  return (
    <a className="api-link" href={symbolUrl(id)}>
      <code>{children || shortName(byId.get(id)!)}</code>
    </a>
  )
}

function Breadcrumb({ page, entry }: { page: string; entry?: Entry }) {
  return (
    <nav className="breadcrumbs" aria-label="Breadcrumb">
      <a href="?page=reference">Documentation</a>
      <ChevronRight size={13} />
      {entry ? (
        <>
          <a href={`?page=reference#${entry.group}`}>API reference</a>
          <ChevronRight size={13} />
          <span>
            {entry.parent
              ? shortName(byId.get(entry.parent)!)
              : reference.groups.find((g) => g.id === entry.group)?.title}
          </span>
        </>
      ) : (
        <span>{guideNames[page] || 'Page not found'}</span>
      )}
    </nav>
  )
}

function Flow() {
  const steps = [
    { id: 'grnatlas.Network', title: 'Network', caption: 'Build the circuit', label: 'mutable' },
    { id: 'grnatlas.Model', title: 'Model', caption: 'Compile the dynamics', label: 'validated' },
    {
      id: 'grnatlas.Experiment',
      title: 'Experiment',
      caption: 'Define the conditions',
      label: 'replayable',
    },
    {
      id: 'grnatlas.Result',
      title: 'Result',
      caption: 'Explore the trajectory',
      label: 'full resolution',
    },
  ]
  return (
    <div className="object-flow" aria-label="From network to simulation result">
      {steps.map((step, i) => (
        <a href={symbolUrl(step.id)} key={step.id}>
          <span className="flow-label">{step.label}</span>
          <strong>{step.title}</strong>
          <span className="flow-caption">{step.caption}</span>
          {i < steps.length - 1 && (
            <ArrowRight className="flow-arrow" size={15} aria-hidden="true" />
          )}
        </a>
      ))}
    </div>
  )
}

const quickExamples = [
  {
    title: 'Run a preset',
    code: "import grnatlas as ga\n\nexperiment = ga.preset(\"repressilator\")\nresult = experiment.run()\n\n# Full-resolution trajectories, ready for analysis\nprint(result.ids)           # ('x', 'y', 'z')\nprint(result.values.shape)  # (901, 3)",
  },
  {
    title: 'Build a circuit',
    code: 'import grnatlas as ga\n\nnetwork = ga.Network("Negative feedback")\nnetwork.gene("x", rate=10, initial=0.1)\nnetwork.repress("x", "x", k=1, n=2)\n\nexperiment = ga.Experiment(network.compile(), duration=60)\nresult = experiment.run()',
  },
  {
    title: 'Open the editor',
    code: 'import grnatlas as ga\n\n# In a live Jupyter notebook, with the notebook extra\neditor = ga.editor(ga.preset("repressilator"))\neditor\n\n# Retrieve your circuit as a reproducible experiment\nexperiment = editor.experiment',
  },
]

function QuickExample() {
  const [selected, setSelected] = useState(0)
  const tabs = useRef<(HTMLButtonElement | null)[]>([])
  return (
    <div className="quick-example">
      <div className="example-tabs" role="tablist" aria-label="Quick example">
        {quickExamples.map((example, i) => (
          <button
            ref={(el) => {
              tabs.current[i] = el
            }}
            key={example.title}
            id={`quick-tab-${i}`}
            role="tab"
            aria-selected={selected === i}
            aria-controls="quick-code"
            tabIndex={selected === i ? 0 : -1}
            onClick={() => setSelected(i)}
            onKeyDown={(event) => {
              if (!['ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(event.key)) return
              event.preventDefault()
              const next =
                event.key === 'Home'
                  ? 0
                  : event.key === 'End'
                    ? 2
                    : (i + (event.key === 'ArrowRight' ? 1 : -1) + 3) % 3
              setSelected(next)
              tabs.current[next]?.focus()
            }}
          >
            {example.title}
          </button>
        ))}
        <span className="tab-language">Python</span>
      </div>
      <div id="quick-code" role="tabpanel" aria-labelledby={`quick-tab-${selected}`}>
        <CopyButton text={quickExamples[selected].code} />
        <pre tabIndex={0}>
          <code>
            <Highlight code={quickExamples[selected].code} />
          </code>
        </pre>
      </div>
      <div className="example-footer">
        <span>
          <span className="status-dot" />
          Python {reference.python.replace('>=', '≥ ')} · NumPy · SciPy
        </span>
        <a href="?page=quickstart">
          Follow the quick start <ArrowRight size={13} />
        </a>
      </div>
    </div>
  )
}

function Overview() {
  const [filter, setFilter] = useState('')
  const matching = new Set(searchEntries(filter).map((e) => e.parent || e.id))
  const filtered = filter.trim() ? topLevel.filter((e) => matching.has(e.id)) : topLevel
  return (
    <>
      <div className="reference-intro">
        <div className="reference-intro-copy">
          <div className="page-eyebrow">
            GRN Atlas <span>/</span> Python {reference.version}
          </div>
          <h1>Python API reference</h1>
          <p className="lead">
            Build gene regulatory networks, simulate their dynamics, and turn your results into
            reproducible experiments.
          </p>
          <div className="intro-links">
            <a className="install-link" href="?page=installation">
              <ArrowDown size={16} /> Installation
            </a>
            <a href="?page=quickstart">
              Quick start <ArrowRight size={16} />
            </a>
          </div>
        </div>
        <CircuitIllustration />
      </div>
      <section className="topic-directory" aria-labelledby="browse-topics-title">
        <SectionTitle id="browse-topics">Browse by topic</SectionTitle>
        <nav className="topic-links" aria-label="API topics">
          {reference.groups.map((group) => (
            <a
              href={`#${group.id}`}
              key={group.id}
              onClick={() => {
                setFilter('')
                requestAnimationFrame(() => document.getElementById(group.id)?.scrollIntoView())
              }}
            >
              <span>
                <strong>{group.title}</strong>
                <code>{group.module}</code>
              </span>
              <ArrowUpRight size={16} aria-hidden="true" />
            </a>
          ))}
        </nav>
      </section>
      <SectionTitle id="quick-example">A first experiment</SectionTitle>
      <p>Start with a known circuit, build your own network, or work visually in Jupyter.</p>
      <QuickExample />
      <Flow />
      <div className="catalog-heading">
        <div>
          <SectionTitle id="api-index">Explore the API</SectionTitle>
          <p>Classes and functions, organized by what you want to do.</p>
        </div>
        <label className="filter-input">
          <Search size={15} />
          <input
            type="search"
            aria-label="Filter API index"
            placeholder="Filter the index…"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          />
        </label>
      </div>
      {filter.trim() && (
        <p className="filter-summary" role="status">
          {filtered.length} matching entries{' '}
          <button onClick={() => setFilter('')}>Clear filter</button>
        </p>
      )}
      {reference.groups.map((group) => {
        const rows = filtered.filter((e) => e.group === group.id)
        if (!rows.length) return null
        return (
          <section className="api-category" key={group.id} aria-labelledby={group.id}>
            <div className="category-heading">
              <SectionTitle id={group.id}>{group.title}</SectionTitle>
              <span className="module-path">{group.module}</span>
            </div>
            <p>{group.description}</p>
            <div className="api-table">
              {rows.map((entry) => (
                <a href={symbolUrl(entry.id)} key={entry.id} className="api-row">
                  <span className="api-row-name">
                    <span
                      className={`kind-mark ${entry.kind}`}
                      title={entry.kind}
                      aria-label={entry.kind}
                    >
                      {entry.kind === 'class' ? 'C' : 'ƒ'}
                    </span>
                    <code>
                      {entry.name}
                      {entry.kind === 'function' ? '()' : ''}
                    </code>
                  </span>
                  <span className="api-row-description">{entry.summary}</span>
                  <ChevronRight size={14} aria-hidden="true" />
                </a>
              ))}
            </div>
          </section>
        )
      })}
      {filtered.length === 0 && (
        <div className="empty-index">
          <Search size={23} />
          <h3>No entries match “{filter}”</h3>
          <p>
            Try a symbol such as <code>Experiment</code>, or a task such as <code>stability</code>.
          </p>
          <button className="text-button" onClick={() => setFilter('')}>
            Show the complete index
          </button>
        </div>
      )}
      <Notice title="One experiment, several ways to work">
        <p>
          The Python API, Jupyter editor, and exported scripts share an experiment specification.
          Start visually, then keep the exact model and settings in your analysis.
        </p>
      </Notice>
    </>
  )
}

function detailToc(entry: Entry): TocItem[] {
  return [
    ...(entry.parameters.length ? [{ id: 'parameters', label: 'Parameters' }] : []),
    ...(entry.returns ? [{ id: 'returns', label: 'Returns' }] : []),
    ...(entry.attributes.length ? [{ id: 'attributes', label: 'Attributes' }] : []),
    ...(entries.some((e) => e.parent === entry.id)
      ? [{ id: 'members', label: 'Methods & properties' }]
      : []),
    ...(entry.notes.length ? [{ id: 'notes', label: 'Notes' }] : []),
    ...(entry.examples.length ? [{ id: 'examples', label: 'Examples' }] : []),
    ...(entry.seeAlso.length ? [{ id: 'see-also', label: 'See also' }] : []),
    { id: 'source', label: 'Source' },
  ]
}

function Detail({ entry }: { entry: Entry }) {
  const members = entries.filter((e) => e.parent === entry.id)
  const parent = entry.parent ? byId.get(entry.parent) : undefined
  const index = topLevel.findIndex((e) => e.id === (entry.parent || entry.id))
  return (
    <>
      <div className="detail-eyebrow">
        <span className={`type-label ${entry.kind}`}>{entry.kind}</span>
        <span>{entry.id.slice(0, entry.id.lastIndexOf('.'))}</span>
      </div>
      <div className="title-row">
        <h1 className="symbol-title">
          {parent ? (
            <>
              <span>{parent.name}.</span>
              <wbr />
              {entry.name}
            </>
          ) : (
            entry.name
          )}
        </h1>
        <a href="#source" className="source-link">
          <Code2 size={14} />
          Source
        </a>
      </div>
      <p className="lead detail-lead">{entry.summary}</p>
      <div className="signature">
        <code>
          <Highlight code={entry.signature} />
        </code>
        <CopyButton text={entry.signature} label="Copy signature" />
      </div>
      {entry.description && <p className="entry-description">{entry.description}</p>}
      {entry.extra && (
        <div className="dependency-note">
          <Info size={15} />
          <span>
            Requires the <code>{entry.extra}</code> extra.{' '}
            <a
              href={`?page=installation#${entry.extra === 'notebook' ? 'notebook-install' : 'optional-dependencies'}`}
            >
              Installation instructions <ArrowUpRight size={12} />
            </a>
          </span>
        </div>
      )}
      {parent && (
        <p className="parent-note">
          Member of <ApiLink id={parent.id} />.{' '}
          <a href={`${symbolUrl(parent.id)}#members`}>
            View all methods and properties <ArrowRight size={13} />
          </a>
        </p>
      )}
      {!!entry.parameters.length && (
        <section>
          <SectionTitle id="parameters">Parameters</SectionTitle>
          <div className="table-scroll">
            <table className="parameter-table">
              <thead>
                <tr>
                  <th scope="col">Parameter</th>
                  <th scope="col">Type and description</th>
                </tr>
              </thead>
              <tbody>
                {entry.parameters.map((p) => (
                  <tr key={p.name}>
                    <th scope="row">
                      <code>{p.name}</code>
                      {p.required && <span className="required-label">required</span>}
                    </th>
                    <td>
                      <div className="parameter-type">
                        <code>{p.type}</code>
                      </div>
                      <p>{p.description}</p>
                      {p.default !== null && (
                        <div className="parameter-default">
                          Default: <code>{p.default}</code>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
      {entry.returns && (
        <section>
          <SectionTitle id="returns">Returns</SectionTitle>
          <div className="return-value">
            <Inline>{entry.returns}</Inline>
          </div>
        </section>
      )}
      {!!entry.attributes.length && (
        <section>
          <SectionTitle id="attributes">Attributes</SectionTitle>
          <div className="table-scroll">
            <table className="parameter-table">
              <thead>
                <tr>
                  <th scope="col">Attribute</th>
                  <th scope="col">Type and description</th>
                </tr>
              </thead>
              <tbody>
                {entry.attributes.map(([name, type, description]) => (
                  <tr key={name}>
                    <th scope="row">
                      <code>{name}</code>
                    </th>
                    <td>
                      <div className="parameter-type">
                        <code>{type}</code>
                      </div>
                      <p>{description}</p>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
      {!!members.length && (
        <section>
          <SectionTitle id="members">Methods &amp; properties</SectionTitle>
          <div className="api-table member-table">
            {members.map((member) => (
              <a href={symbolUrl(member.id)} className="api-row" key={member.id}>
                <span className="api-row-name">
                  <code>
                    {member.name}
                    {member.kind === 'property' ? '' : '()'}
                  </code>
                </span>
                <span className="api-row-description">{member.summary}</span>
                <ChevronRight size={14} />
              </a>
            ))}
          </div>
        </section>
      )}
      {!!entry.notes.length && (
        <section>
          <SectionTitle id="notes">Notes</SectionTitle>
          <div className="notes">
            {entry.notes.map((note) => (
              <p key={note}>
                <Inline>{note}</Inline>
              </p>
            ))}
          </div>
        </section>
      )}
      {!!entry.examples.length && (
        <section>
          <SectionTitle id="examples">Examples</SectionTitle>
          {entry.examples.map((example) => (
            <div className="detail-example" key={example.title}>
              <h3>{example.title}</h3>
              <CodeBlock code={example.code} />
            </div>
          ))}
        </section>
      )}
      {!!entry.seeAlso.length && (
        <section>
          <SectionTitle id="see-also">See also</SectionTitle>
          <dl className="related-list">
            {entry.seeAlso.map((id) => (
              <div key={id}>
                <dt>
                  <ApiLink id={id} />
                </dt>
                <dd>{byId.get(id)!.summary}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}
      <section className="source-section">
        <SectionTitle id="source">Source</SectionTitle>
        <p className="source-path">
          <Code2 size={14} />
          <code>
            {entry.source.path}:{entry.source.line}
          </code>
        </p>
        <details className="source-details">
          <summary>
            View Python implementation <ChevronDown size={16} />
          </summary>
          <CodeBlock code={entry.source.code} title="Python source" />
        </details>
      </section>
      <div className="page-pagination">
        <a href={symbolUrl(topLevel[Math.max(0, index - 1)].id)}>
          <ArrowLeft size={16} />
          <span>
            <small>Previous API entry</small>
            <strong>{shortName(topLevel[Math.max(0, index - 1)])}</strong>
          </span>
        </a>
        <a
          href={index < topLevel.length - 1 ? symbolUrl(topLevel[index + 1].id) : '?page=reference'}
        >
          <span>
            <small>{index < topLevel.length - 1 ? 'Next API entry' : 'Back to'}</small>
            <strong>
              {index < topLevel.length - 1 ? shortName(topLevel[index + 1]) : 'API reference'}
            </strong>
          </span>
          <ArrowRight size={16} />
        </a>
      </div>
    </>
  )
}

function Installation() {
  return (
    <>
      <div className="page-eyebrow">GETTING STARTED</div>
      <h1>Installation</h1>
      <p className="lead">Set up the scientific core, then add the tools you need.</p>
      <div className="requirements">
        <span>Python {reference.python.replace('>=', '≥ ')}</span>
        <span>NumPy ≥ 1.26</span>
        <span>SciPy ≥ 1.12</span>
      </div>
      <SectionTitle id="core-install">Core package</SectionTitle>
      <p>
        Create an environment and install GRN Atlas from PyPI. The core
        includes network construction, simulation, and numerical analysis.
      </p>
      <CodeBlock
        title="Terminal"
        language="shell"
        code={
          'python -m venv .venv\n\n# macOS / Linux\nsource .venv/bin/activate\n\n# Windows PowerShell: .venv\\Scripts\\Activate.ps1\npython -m pip install grnatlas'
        }
      />
      <p>
        For editable development, use <code>python -m pip install -e ./python</code>. If you have a
        built wheel, install that local file with{' '}
        <code>python -m pip install path/to/grnatlas-0.1.0-py3-none-any.whl</code>.
      </p>
      <Notice title="Version 0.1.0 · alpha release">
        <p>
          Python 3.11–3.13 is tested. The public API may change before version 1.0. See the{' '}
          <a href="https://pypi.org/project/grnatlas/">PyPI project page</a> for distributions and
          dependency metadata.
        </p>
      </Notice>
      <SectionTitle id="optional-dependencies">Optional dependencies</SectionTitle>
      <p>Extras keep the core lightweight. Install only the integrations you use.</p>
      <div className="table-scroll">
        <table className="guide-table">
          <thead>
            <tr>
              <th>Extra</th>
              <th>Provides</th>
              <th>Install from PyPI</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>
                <code>plot</code>
              </td>
              <td>Matplotlib figures</td>
              <td>
                <code>python -m pip install 'grnatlas[plot]'</code>
              </td>
            </tr>
            <tr>
              <td>
                <code>notebook</code>
              </td>
              <td>Jupyter widget, notebook export, plotting</td>
              <td>
                <code>python -m pip install 'grnatlas[notebook]'</code>
              </td>
            </tr>
            <tr>
              <td>
                <code>sbml</code>
              </td>
              <td>SBML validation and interoperability</td>
              <td>
                <code>python -m pip install 'grnatlas[sbml]'</code>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <SectionTitle id="notebook-install">Jupyter editor</SectionTitle>
      <p>
        The wheel includes the editor assets, styles, and fonts. Install the notebook extra and
        JupyterLab in the environment used by your notebook kernel.
      </p>
      <CodeBlock
        title="Terminal"
        language="shell"
        code={
          "python -m pip install 'grnatlas[notebook]' jupyterlab\npython -m jupyterlab"
        }
      />
      <p>In a notebook cell, create and display the editor:</p>
      <CodeBlock code={'import grnatlas as ga\n\neditor = ga.editor()\neditor'} />
      <p>
        For a source checkout, build the editor assets first with <code>npm ci</code> and{' '}
        <code>npm run build:widget</code>, then install <code>'./python[notebook]'</code> with pip.
        Source builds require Node.js 24.
      </p>
      <p>
        Keep the Python kernel running to simulate and inspect results. For a ready-made circuit,
        pass <ApiLink id="grnatlas.preset">ga.preset("repressilator")</ApiLink> to{' '}
        <ApiLink id="grnatlas.editor">ga.editor()</ApiLink>.
      </p>
      <SectionTitle id="verify-install">Verify installation</SectionTitle>
      <CodeBlock
        code={
          'import grnatlas as ga\n\nresult = ga.preset("constitutive").run()\nprint(result.ids)           # (\'x\',)\nprint(result.values.shape)  # (1201, 1)'
        }
      />
      <SectionTitle id="citation">Cite GRN Atlas</SectionTitle>
      <p>
        Cite the version used in your analysis. The{' '}
        <a href="https://zenodo.org/records/25803145">Zenodo release archive</a> preserves
        the tested Python distributions, tagged source, documentation, and checksums.
      </p>
      <p>
        Sung, E. (2026). <em>GRN Atlas: modelling and simulation of gene regulatory networks</em>{' '}
        (Version 0.1.0) [Computer software]. Zenodo.{' '}
        <a href="https://doi.org/10.5281/zenodo.25803145">doi:10.5281/zenodo.25803145</a>.
      </p>
      <div className="next-guide">
        <span>Ready to build?</span>
        <a href="?page=quickstart">
          Your first experiment <ArrowRight size={16} />
        </a>
      </div>
    </>
  )
}

function Quickstart() {
  return (
    <>
      <div className="page-eyebrow">GETTING STARTED</div>
      <h1>Your first experiment</h1>
      <p className="lead">
        A short path from a circuit to a trajectory you can inspect, compare, and reproduce.
      </p>
      <Flow />
      <SectionTitle id="first-run">Run a preset</SectionTitle>
      <p>
        <ApiLink id="grnatlas.preset">ga.preset()</ApiLink> returns a complete experiment. Start
        with the repressilator: three genes connected in a cycle of repression.
      </p>
      <CodeBlock code={quickExamples[0].code} />
      <p>
        The <code>values</code> array is ordered as time × state. Use <code>result.ids</code> to
        identify its columns; external-input levels are stored separately in{' '}
        <code>result.inputs</code>.
      </p>
      <SectionTitle id="build-circuit">Build a circuit</SectionTitle>
      <p>
        A <ApiLink id="grnatlas.Network" /> is a mutable builder. Add genes and edges, then compile
        the network to capture a validated <ApiLink id="grnatlas.Model" />. An{' '}
        <ApiLink id="grnatlas.Experiment" /> supplies the duration, inputs, and numerical settings.
      </p>
      <CodeBlock code={byId.get('grnatlas.Network')!.examples[0].code} />
      <Notice title="Keep the original experiment">
        <p>
          Methods such as <code>with_settings()</code> and <code>with_parameters()</code> return new
          experiments. Save both versions when comparing a perturbation with its baseline.
        </p>
      </Notice>
      <SectionTitle id="inspect-results">Inspect the result</SectionTitle>
      <p>
        Select trajectories by stable state ID. If you installed the <code>plot</code> extra, use{' '}
        <ApiLink id="grnatlas.Result.plot">result.plot</ApiLink> for Matplotlib figures.
      </p>
      <CodeBlock
        code={
          '# Continue from the toggle-switch example above\na = result.series("a")\nfeatures = ga.analyse(result)\nprint(features.label, features.note)\n\n# Requires the plot extra\nax = result.plot.timeseries()\nax.set_title("Toggle switch")'
        }
      />
      <p>
        Read the interpretation alongside the label. A finite simulation can remain unresolved, and
        local stability does not prove a unique global attractor.
      </p>
      <SectionTitle id="save-experiment">Save and replay</SectionTitle>
      <p>
        Keep the experiment specification with your numerical output. JSON retains the model,
        initial conditions, input schedules, process, and solver settings.
      </p>
      <CodeBlock
        code={
          'experiment.save("toggle.json")\nresult.to_csv("toggle-trajectories.csv")\n\nrestored = ga.load("toggle.json")\nreplayed = restored.run()\n\n# Generate a standalone, readable Python script\nsource = experiment.to_python(style="builder")\nfrom pathlib import Path\nPath("toggle.py").write_text(source)'
        }
      />
      <div className="next-guide">
        <span>Continue exploring</span>
        <a href="?page=examples">
          Protocols, mechanisms, and studies <ArrowRight size={16} />
        </a>
      </div>
    </>
  )
}

function Examples() {
  const items = [
    {
      id: 'example-pulse',
      title: 'Time-varying inputs',
      symbol: 'grnatlas.Protocol',
      intro:
        'Apply a pulse to a feed-forward circuit. The protocol records the exact timing, and integration respects its discontinuities.',
      code: byId.get('grnatlas.Protocol')!.examples[0].code,
    },
    {
      id: 'example-occupancy',
      title: 'Cooperative binding',
      symbol: 'grnatlas.regulation.cooperative_pair',
      intro:
        'Replace a phenomenological gate with an explicit promoter-state model. Here only the jointly bound state is transcriptionally active.',
      code: byId.get('grnatlas.regulation.cooperative_pair')!.examples[0].code,
    },
    {
      id: 'example-stochastic',
      title: 'Stochastic replicates',
      symbol: 'grnatlas.Ensemble',
      intro:
        'Select Gillespie SSA with an explicit count scale, then run independent realizations with reproducible random streams.',
      code: byId.get('grnatlas.Ensemble')!.examples[0].code,
    },
    {
      id: 'example-sweep',
      title: 'Parameter studies',
      symbol: 'grnatlas.sweep',
      intro:
        'Sweep a stable parameter coordinate and retain each experiment for replay. Inspect model.parameters() to find available coordinates and their bounds.',
      code: byId.get('grnatlas.sweep')!.examples[0].code,
    },
    {
      id: 'example-editor',
      title: 'Interactive editing',
      symbol: 'grnatlas.editor',
      intro:
        'Open the same experiment in a live Jupyter notebook. Draw the circuit, edit its mechanisms, and explore interactive trajectories before exporting Python.',
      code: byId.get('grnatlas.editor')!.examples[1].code,
    },
  ]
  return (
    <>
      <div className="page-eyebrow">WORKED EXAMPLES</div>
      <h1>Explore the possibilities</h1>
      <p className="lead">
        Small, complete examples for common research workflows. Each starts from an explicit
        experiment.
      </p>
      <div className="example-directory">
        {items.map((item) => (
          <a href={`#${item.id}`} key={item.id}>
            <span>{item.title}</span>
            <ArrowDown size={14} />
          </a>
        ))}
      </div>
      {items.map((item) => (
        <section className="worked-example" key={item.id}>
          <SectionTitle id={item.id}>{item.title}</SectionTitle>
          <p>{item.intro}</p>
          <CodeBlock code={item.code} />
          <a className="read-reference" href={symbolUrl(item.symbol)}>
            Read the {shortName(byId.get(item.symbol)!)} reference <ArrowRight size={14} />
          </a>
        </section>
      ))}
    </>
  )
}

function SearchDialog({ close, navigate }: { close: () => void; navigate: (url: string) => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState(0)
  const results = searchEntries(query)
  const shown = results.slice(0, 20)
  useEffect(() => {
    dialog.current?.showModal()
    return () => dialog.current?.close()
  }, [])
  useEffect(() => {
    dialog.current
      ?.querySelector(`[data-result="${selected}"]`)
      ?.scrollIntoView({ block: 'nearest' })
  }, [selected])
  const open = (entry: Entry) => {
    navigate(symbolUrl(entry.id))
    close()
  }
  return (
    <dialog
      className="search-dialog"
      ref={dialog}
      onClose={close}
      onClick={(e) => {
        if (e.target === e.currentTarget) close()
      }}
      aria-label="Search the Python API"
    >
      <div className="search-input-row">
        <Search size={22} />
        <input
          autoFocus
          role="combobox"
          aria-label="Search the Python API"
          aria-expanded={shown.length > 0}
          aria-controls="search-results"
          aria-activedescendant={shown.length ? `search-result-${selected}` : undefined}
          placeholder="Search functions, classes, and methods…"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value)
            setSelected(0)
          }}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
              e.preventDefault()
              setSelected((i) =>
                Math.max(0, Math.min(shown.length - 1, i + (e.key === 'ArrowDown' ? 1 : -1))),
              )
            }
            if (e.key === 'Enter' && shown[selected]) {
              e.preventDefault()
              open(shown[selected])
            }
          }}
        />
        <button className="escape-button" onClick={close} aria-label="Close search">
          Esc
        </button>
      </div>
      <div className="search-heading" aria-live="polite">
        {query.trim()
          ? `${results.length} matching ${results.length === 1 ? 'entry' : 'entries'}${results.length > 20 ? ' · showing the first 20' : ''}`
          : 'Frequently used'}
      </div>
      <ul id="search-results" role="listbox" aria-label="API search results">
        {shown.map((entry, i) => (
          <li
            key={entry.id}
            id={`search-result-${i}`}
            data-result={i}
            role="option"
            aria-selected={selected === i}
            onMouseMove={() => setSelected(i)}
            onClick={() => open(entry)}
          >
            <span className={`kind-mark ${entry.kind}`}>
              {entry.kind === 'class' ? 'C' : entry.kind === 'property' ? 'P' : 'ƒ'}
            </span>
            <div>
              <strong>
                {shortName(entry)}
                <span>{entry.kind}</span>
              </strong>
              <p>{entry.summary}</p>
              <small>{entry.id}</small>
            </div>
            <ArrowRight size={16} />
          </li>
        ))}
      </ul>
      {shown.length === 0 && (
        <div className="empty-search">
          <Search size={28} />
          <h3>No API entries found</h3>
          <p>Try a class name such as “Experiment”, or a concept such as “stability”.</p>
        </div>
      )}
      <div className="search-footer">
        <span>
          <kbd>↑</kbd>
          <kbd>↓</kbd> to navigate
        </span>
        <span>
          <kbd>↵</kbd> to open
        </span>
        <span>Searches {entries.length} API entries</span>
      </div>
    </dialog>
  )
}

function Sidebar({ route, mobile, close }: { route: Route; mobile: boolean; close: () => void }) {
  const activeEntry = route.symbol ? byId.get(route.symbol) : undefined
  const [open, setOpen] = useState<Set<string>>(new Set())
  const navRef = useRef<HTMLElement>(null)
  useEffect(() => {
    if (activeEntry) setOpen((previous) => new Set([...previous, activeEntry.group]))
  }, [activeEntry])
  useEffect(() => {
    if (mobile) navRef.current?.querySelector<HTMLElement>('a')?.focus()
  }, [mobile])
  return (
    <aside
      className={`sidebar ${mobile ? 'is-open' : ''}`}
      role={mobile ? 'dialog' : undefined}
      aria-modal={mobile || undefined}
      aria-label="Documentation navigation"
      ref={navRef}
      onKeyDown={(event) => {
        if (!mobile) return
        if (event.key === 'Escape') {
          event.stopPropagation()
          close()
        }
        if (event.key === 'Tab') {
          const focusable = [
            ...(navRef.current?.querySelectorAll<HTMLElement>('a[href], button') || []),
          ].filter((el) => el.getClientRects().length)
          const first = focusable[0],
            last = focusable.at(-1)
          if (event.shiftKey && document.activeElement === first) {
            event.preventDefault()
            last?.focus()
          } else if (!event.shiftKey && document.activeElement === last) {
            event.preventDefault()
            first?.focus()
          }
        }
      }}
    >
      <div className="sidebar-mobile-heading">
        <strong>Documentation</strong>
        <button className="icon-button" onClick={close} aria-label="Close navigation">
          <X size={20} />
        </button>
      </div>
      <div className="sidebar-intro">
        <span className="sidebar-kicker">Documentation</span>
        <a className="sidebar-overview" href="?page=reference">
          <BookOpen size={17} />
          <span>
            GRN Atlas <small>{reference.version}</small>
          </span>
        </a>
      </div>
      <nav aria-label="Documentation">
        <div className="nav-label">Getting started</div>
        {['installation', 'quickstart', 'examples'].map((page) => (
          <a
            key={page}
            className="side-link"
            href={`?page=${page}`}
            aria-current={!route.symbol && route.page === page ? 'page' : undefined}
          >
            {guideNames[page]}
          </a>
        ))}
        <div className="nav-label reference-label">Python API</div>
        <a
          className="side-link index-link"
          href="?page=reference"
          aria-current={!route.symbol && route.page === 'reference' ? 'page' : undefined}
        >
          API overview
        </a>
        {reference.groups.map((group) => (
          <div className="nav-group" key={group.id}>
            <button
              className={`group-toggle ${activeEntry?.group === group.id ? 'contains-current' : ''}`}
              aria-expanded={open.has(group.id)}
              aria-controls={`nav-${group.id}`}
              onClick={() =>
                setOpen((previous) => {
                  const next = new Set(previous)
                  if (next.has(group.id)) next.delete(group.id)
                  else next.add(group.id)
                  return next
                })
              }
            >
              <span>{group.title}</span>
              <ChevronRight size={14} />
            </button>
            <div id={`nav-${group.id}`} hidden={!open.has(group.id)} className="group-links">
              {topLevel
                .filter((entry) => entry.group === group.id)
                .map((entry) => (
                  <a
                    key={entry.id}
                    href={symbolUrl(entry.id)}
                    className="side-symbol"
                    title={entry.id}
                    aria-current={
                      route.symbol === entry.id || activeEntry?.parent === entry.id
                        ? 'page'
                        : undefined
                    }
                  >
                    <code>{entry.name}</code>
                    {entry.kind === 'function' && <span>()</span>}
                  </a>
                ))}
            </div>
          </div>
        ))}
      </nav>
      <a className="simulator-link" href="../">
        <FlaskConical size={17} />
        <span>
          Web simulator<small>Explore a circuit in your browser</small>
        </span>
        <ArrowUpRight size={15} />
      </a>
      <div className="sidebar-meta">
        Open-source scientific software
        <br />
        <span>Python {reference.python.replace('>=', '≥ ')} · MIT license</span>
      </div>
    </aside>
  )
}

function OnThisPage({ items, routeKey }: { items: TocItem[]; routeKey: string }) {
  const [active, setActive] = useState(items[0]?.id || '')
  useEffect(() => {
    let frame = 0
    const update = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        let current = items[0]?.id || ''
        for (const item of items) {
          const el = document.getElementById(item.id)
          if (el && el.getBoundingClientRect().top <= 160) current = item.id
        }
        setActive(current)
      })
    }
    update()
    window.addEventListener('scroll', update, { passive: true })
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('scroll', update)
    }
  }, [routeKey, items.map((i) => i.id).join('|')])
  return (
    <aside className="toc">
      <div className="toc-heading">On this page</div>
      <nav aria-label="On this page">
        {items.map((item) => (
          <a
            href={`#${item.id}`}
            aria-current={active === item.id ? 'location' : undefined}
            key={item.id}
          >
            {item.label}
          </a>
        ))}
      </nav>
      <div className="toc-help">
        <span>New to GRN Atlas?</span>
        <a href="?page=quickstart">
          Start with a first experiment <ArrowUpRight size={13} />
        </a>
      </div>
      <a className="back-top" href="#main">
        Back to top ↑
      </a>
    </aside>
  )
}

function NotFound({ symbol }: { symbol: string | null }) {
  return (
    <>
      <div className="page-eyebrow">DOCUMENTATION</div>
      <h1>Entry not found</h1>
      <p className="lead">
        {symbol ? (
          <>
            The symbol <code>{symbol}</code> is not in this version of the API.
          </>
        ) : (
          'This documentation page does not exist.'
        )}
      </p>
      <p>Search by a class or function name, or return to the complete index.</p>
      <a className="primary-link" href="?page=reference">
        Browse the API reference <ArrowRight size={16} />
      </a>
    </>
  )
}

export function App() {
  const [route, setRoute] = useState(readRoute)
  const [searchOpen, setSearchOpen] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [dark, setDark] = useState(() => {
    try {
      return localStorage.getItem('grnatlas-docs-theme') === 'dark'
    } catch {
      return false
    }
  })
  const mainRef = useRef<HTMLElement>(null)
  const menuButton = useRef<HTMLButtonElement>(null)
  const entry = route.symbol ? byId.get(route.symbol) : undefined
  const routeKey = `${route.page}/${route.symbol || ''}`
  const toc = entry
    ? detailToc(entry)
    : route.symbol
      ? []
      : guideToc[route.page] || [
          { id: 'browse-topics', label: 'Browse by topic' },
          { id: 'quick-example', label: 'A first experiment' },
          { id: 'api-index', label: 'Explore the API' },
          ...reference.groups.map((group) => ({ id: group.id, label: group.title })),
        ]
  const navigate = (url: string) => {
    history.pushState({}, '', url)
    setRoute(readRoute())
    setMobileOpen(false)
    // Hash-only destinations are handled natively; a page change can have its own anchor.
    requestAnimationFrame(() => {
      if (location.hash)
        document.getElementById(decodeURIComponent(location.hash.slice(1)))?.scrollIntoView()
      else window.scrollTo(0, 0)
      mainRef.current?.focus({ preventScroll: true })
    })
  }
  const intercept = (event: MouseEvent) => {
    const anchor = (event.target as Element).closest('a')
    const href = anchor?.getAttribute('href')
    if (
      !href?.startsWith('?') ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    )
      return
    event.preventDefault()
    navigate(href)
  }
  const closeNav = () => {
    setMobileOpen(false)
    requestAnimationFrame(() => menuButton.current?.focus())
  }
  useEffect(() => {
    const pop = () => {
      setRoute(readRoute())
      setMobileOpen(false)
    }
    const key = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setSearchOpen((v) => !v)
      }
      if (event.key === 'Escape') {
        setMobileOpen(false)
      }
    }
    window.addEventListener('popstate', pop)
    window.addEventListener('keydown', key)
    return () => {
      window.removeEventListener('popstate', pop)
      window.removeEventListener('keydown', key)
    }
  }, [])
  useEffect(() => {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light'
    try {
      localStorage.setItem('grnatlas-docs-theme', dark ? 'dark' : 'light')
    } catch {
      /* Reading the docs does not require storage. */
    }
  }, [dark])
  useEffect(() => {
    document.body.style.overflow = mobileOpen ? 'hidden' : ''
    return () => {
      document.body.style.overflow = ''
    }
  }, [mobileOpen])
  useEffect(() => {
    document.title = `${entry ? shortName(entry) : route.symbol ? 'Entry not found' : guideNames[route.page] || 'Page not found'} — GRN Atlas`
    if (location.hash)
      requestAnimationFrame(() =>
        document.getElementById(decodeURIComponent(location.hash.slice(1)))?.scrollIntoView(),
      )
  }, [routeKey])
  return (
    <div className="docs-app" onClick={intercept}>
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <header className="docs-header" inert={mobileOpen}>
        <div className="header-inner">
          <button
            ref={menuButton}
            className="icon-button mobile-menu"
            aria-label="Open navigation"
            aria-expanded={mobileOpen}
            onClick={() => setMobileOpen(true)}
          >
            <Menu size={21} />
          </button>
          <a className="docs-brand" href="?page=reference">
            <img src={thinker} alt="" width="40" height="40" />
            <span>GRN Atlas</span>
            <span className="brand-divider" />
            <span className="brand-docs">Documentation</span>
          </a>
          <nav className="header-nav" aria-label="Main">
            <a
              href="?page=quickstart"
              aria-current={
                !route.symbol && ['installation', 'quickstart'].includes(route.page)
                  ? 'page'
                  : undefined
              }
            >
              User guide
            </a>
            <a
              href="?page=reference"
              aria-current={route.symbol || route.page === 'reference' ? 'page' : undefined}
            >
              API reference
            </a>
            <a
              href="?page=examples"
              aria-current={!route.symbol && route.page === 'examples' ? 'page' : undefined}
            >
              Examples
            </a>
          </nav>
          <div className="header-actions">
            <button
              className="search-trigger"
              onClick={() => setSearchOpen(true)}
              aria-label="Search documentation"
            >
              <Search size={16} />
              <span>Search docs</span>
              <kbd>{/Mac|iPhone|iPad/.test(navigator.platform) ? '⌘ K' : 'Ctrl K'}</kbd>
            </button>
            <button
              className="icon-button theme-toggle"
              aria-label={dark ? 'Use light theme' : 'Use dark theme'}
              onClick={() => setDark((v) => !v)}
            >
              {dark ? <Sun size={18} /> : <Moon size={18} />}
            </button>
            <a
              className="icon-button github-link"
              href="https://github.com/sthsci/GRN-Atlas"
              aria-label="GRN Atlas on GitHub"
            >
              <Github size={19} />
            </a>
          </div>
        </div>
      </header>
      <div className="docs-layout">
        <Sidebar route={route} mobile={mobileOpen} close={closeNav} />
        {mobileOpen && (
          <button
            className="nav-backdrop"
            aria-label="Close navigation overlay"
            onClick={closeNav}
          />
        )}
        <main ref={mainRef} inert={mobileOpen} tabIndex={-1} id="main" className="docs-main">
          <Breadcrumb page={route.page} entry={entry} />
          <article key={routeKey}>
            {entry ? (
              <Detail entry={entry} />
            ) : route.symbol ? (
              <NotFound symbol={route.symbol} />
            ) : route.page === 'installation' ? (
              <Installation />
            ) : route.page === 'quickstart' ? (
              <Quickstart />
            ) : route.page === 'examples' ? (
              <Examples />
            ) : route.page === 'reference' ? (
              <Overview />
            ) : (
              <NotFound symbol={null} />
            )}
          </article>
          <footer className="docs-footer">
            <div>
              <strong>GRN Atlas</strong>
              <span>Reproducible gene regulatory dynamics.</span>
            </div>
            <span>v{reference.version} · MIT license</span>
            <a href="https://pypi.org/project/grnatlas/">
              PyPI <ExternalLink size={12} />
            </a>
            <a href="https://doi.org/10.5281/zenodo.25803144">
              Zenodo <ExternalLink size={12} />
            </a>
            <a href="https://github.com/sthsci/GRN-Atlas">
              Project on GitHub <ExternalLink size={12} />
            </a>
          </footer>
        </main>
        <OnThisPage items={toc} routeKey={routeKey} />
      </div>
      {searchOpen && <SearchDialog close={() => setSearchOpen(false)} navigate={navigate} />}
    </div>
  )
}
