interface SparklineProps {
  values: number[]
  label?: string
}

export default function Sparkline({ values, label = 'Trend' }: SparklineProps) {
  if (values.length < 2) return null

  const width = 320
  const height = 42
  const pad = 6
  const min = Math.min(...values)
  const max = Math.max(...values)
  const span = max - min || 1

  const points = values.map((value, index) => {
    const x = (index / (values.length - 1)) * width
    const y = pad + (1 - (value - min) / span) * (height - pad * 2)
    return [x, y] as const
  })

  const line = points
    .map(([x, y], index) => `${index === 0 ? 'M' : 'L'}${x.toFixed(2)} ${y.toFixed(2)}`)
    .join(' ')
  const area = `${line} L${width} ${height} L0 ${height} Z`
  const [endX, endY] = points[points.length - 1]

  return (
    <svg
      className="spark"
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio="none"
      role="img"
      aria-label={label}
    >
      <path d={area} fill="rgba(194, 162, 104, 0.07)" />
      <path
        d={line}
        fill="none"
        stroke="var(--gold)"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
      />
      <circle cx={endX} cy={endY} r="2.4" fill="var(--gold-hi)" />
    </svg>
  )
}
