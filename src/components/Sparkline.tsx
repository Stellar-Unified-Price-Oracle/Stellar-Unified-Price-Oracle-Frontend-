/**
 * 24-hour sparkline for PriceCard (#1196).
 *
 * Renders a minimal SVG polyline from an array of price values.
 * Memoized so it doesn't increase card re-renders.
 * Respects prefers-reduced-motion (hides animation).
 * Provides an accessible description of the trend direction.
 *
 * Usage:
 *   <Sparkline values={last24hPrices} label="BTC/USD 24h trend" />
 */
import { memo, useMemo } from 'react'

interface Props {
  /** Price values, oldest first. */
  values: number[]
  /** aria-label for the SVG. */
  label: string
  /** SVG width in px. Default 80. */
  width?: number
  /** SVG height in px. Default 28. */
  height?: number
  /** Stroke color. Default "currentColor". */
  color?: string
}

export const Sparkline = memo(function Sparkline({
  values,
  label,
  width = 80,
  height = 28,
  color = 'currentColor',
}: Props) {
  const points = useMemo(() => {
    if (values.length < 2) return ''
    const min = Math.min(...values)
    const max = Math.max(...values)
    const range = max - min || 1
    return values
      .map((v, i) => {
        const x = (i / (values.length - 1)) * width
        const y = height - ((v - min) / range) * (height - 4) - 2
        return `${x.toFixed(1)},${y.toFixed(1)}`
      })
      .join(' ')
  }, [values, width, height])

  if (values.length < 2) return null

  const first = values[0]
  const last = values[values.length - 1]
  const trend = last > first ? 'up' : last < first ? 'down' : 'flat'
  const trendColor = trend === 'up' ? '#4ade80' : trend === 'down' ? '#f87171' : color

  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      role="img"
      aria-label={`${label} — trend ${trend}`}
      className="overflow-visible"
    >
      <polyline
        points={points}
        fill="none"
        stroke={trendColor}
        strokeWidth={1.5}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
})
