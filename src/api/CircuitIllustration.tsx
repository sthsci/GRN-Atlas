/** A small, original cut-paper repressilator for the documentation masthead. */
export function CircuitIllustration() {
  return (
    <svg className="circuit-illustration" viewBox="0 0 260 218" aria-hidden="true">
      <defs>
        <pattern
          id="circuit-hatch"
          width="6"
          height="6"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(-35)"
        >
          <path d="M0 0V6 M3 0V6" stroke="currentColor" strokeWidth="0.45" />
        </pattern>
        <path
          id="circuit-cell"
          d="M-33-8C-31-27-15-36 3-34C22-35 37-20 36-3C39 15 24 32 7 34C-12 38-33 26-35 9Z"
        />
        <clipPath id="circuit-cell-clip">
          <use href="#circuit-cell" />
        </clipPath>
      </defs>
      <path className="circuit-paper" d="M20 52L193 14L244 160L71 207Z" />
      <path className="circuit-paper-edge" d="M20 52L71 207L244 160" />
      <g className="circuit-connections" fill="none" strokeWidth="1.8">
        <path d="M143 54C180 51 207 71 208 102" />
        <path d="M199 103L216 102" />
        <path d="M185 153C166 185 130 190 99 171" />
        <path d="M94 178L104 163" />
        <path d="M53 125C42 94 59 63 77 57" />
        <path d="M73 49L81 65" />
      </g>
      {[
        { x: 111, y: 52, label: 'x', tone: 'deep' },
        { x: 204, y: 135, label: 'y', tone: 'medium' },
        { x: 67, y: 153, label: 'z', tone: 'light' },
      ].map(({ x, y, label, tone }) => (
        <g key={label} transform={`translate(${x} ${y})`} className={`circuit-node ${tone}`}>
          <use href="#circuit-cell" className="circuit-shadow" transform="translate(4 6)" />
          <use href="#circuit-cell" className="circuit-fill" />
          <g clipPath="url(#circuit-cell-clip)">
            <path className="circuit-layer" d="M-40 20Q-9 20 3-8T40-19V42H-40Z" />
            <path d="M-40 30Q2 18 40 1V42H-40Z" fill="url(#circuit-hatch)" opacity="0.32" />
          </g>
          <text textAnchor="middle" y="6">
            {label}
          </text>
        </g>
      ))}
    </svg>
  )
}
