// A stack of printed cross-sections. Each layer rotates a little further than the last.
const layers = Array.from({ length: 53 }, (_, i) => {
  const t = i / 52
  const radius = 65 - 21 * Math.sin(t * Math.PI) + 9 * Math.sin(2 * Math.PI * t)
  const points = Array.from({ length: 96 }, (_, j) => {
    const angle = (j * Math.PI) / 48
    const r = radius * (1 + 0.105 * Math.cos(5 * angle - 8 * t))
    const x = 88 + Math.cos(angle) * r
    const y = 152 - 119 * t + Math.sin(angle) * r * 0.32
    return x.toFixed(1) + ',' + y.toFixed(1)
  })
  return 'M' + points.join(' ') + 'Z'
})
export function LayerStudy() {
  return (
    <svg className="study" viewBox="0 0 176 188" aria-hidden="true">
      <defs>
        <linearGradient id="brass">
          <stop stopColor="#876445" />
          <stop offset=".31" stopColor="#ffe2b0" />
          <stop offset=".63" stopColor="#a77c4c" />
          <stop offset=".85" stopColor="#e6c289" />
          <stop offset="1" stopColor="#a08059" />
        </linearGradient>
      </defs>
      <g stroke="url(#brass)" strokeWidth=".88" fill="#1f201e">
        {layers.map((d, i) => (
          <path key={i} d={d} />
        ))}
      </g>
    </svg>
  )
}
