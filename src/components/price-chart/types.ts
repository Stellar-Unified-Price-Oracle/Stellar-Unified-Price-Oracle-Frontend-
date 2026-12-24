import type { PriceHistoryEntry } from '../../types'
import { formatTimestamp } from '../../utils/format'
import { getSourceTimestampState } from '../../utils/sourceTimestamps'

// ---------------------------------------------------------------------------
// #305 – Chart annotation types
// ---------------------------------------------------------------------------
export interface ChartAnnotation {
  /** Unique id for the annotation */
  id: string
  /** Unix timestamp (ms) of the event being annotated */
  timestamp: number
  /** Short label shown on the chart line */
  label: string
  /** Optional longer note shown in the tooltip */
  note?: string
  /** Hex colour for the reference line. Defaults to amber. */
  color?: string
  /** Quality annotations are API-derived and cannot be dismissed as user notes. */
  kind?: 'quality' | 'user'
}

function sourceTimestampSummary(entry: PriceHistoryEntry): string {
  if (entry.sources.length === 0) return 'No source contributors reported'
  return entry.sources
    .map((source) => {
      const sourceTimestamp = entry.sourceTimestamps?.find((item) => item.source === source)
      const state = getSourceTimestampState(sourceTimestamp, entry.timestamp)
      if (state === 'unavailable' || !sourceTimestamp) return `${source}: unavailable from API`
      return `${source}: ${formatTimestamp(sourceTimestamp.timestamp)}${state === 'stale' ? ' (stale)' : ''}`
    })
    .join('; ')
}

// ---------------------------------------------------------------------------
// #300 – Custom tooltip component

export interface ChartPoint {
  price: number
  timestamp: number
  confidence: number
  sources: string[]
  sourceTimestamps?: PriceHistoryEntry['sourceTimestamps']
  time: string
  idx: number
  rollingMedian: number
  rangeLow: number
  rangeHigh: number
  sampleCount: number
  [key: string]: unknown
}

export type TimeRange = '1h' | '24h' | '7d' | '30d' | '1y'

export const TIME_RANGES: { label: string; value: TimeRange }[] = [
  { label: '1H', value: '1h' },
  { label: '24H', value: '24h' },
  { label: '7D', value: '7d' },
  { label: '30D', value: '30d' },
  { label: '1Y', value: '1y' },
]

export function filterByRange(data: PriceHistoryEntry[], range: TimeRange): PriceHistoryEntry[] {
  const now = Date.now()
  const ms: Record<TimeRange, number> = {
    '1h': 3_600_000,
    '24h': 86_400_000,
    '7d': 7 * 86_400_000,
    '30d': 30 * 86_400_000,
    '1y': 365 * 86_400_000,
  }
  const cutoff = now - ms[range]
  const filtered = data.filter((d) => d.timestamp >= cutoff)
  return filtered.length > 0 ? filtered : data
}

// Normalise a series of prices to percentage change relative to first point.
export function normaliseToPercent(data: { price: number; timestamp: number }[]): { pct: number; timestamp: number }[] {
  if (data.length === 0) return []
  const base = data[0].price
  if (base === 0) return data.map((d) => ({ pct: 0, timestamp: d.timestamp }))
  return data.map((d) => ({ pct: ((d.price - base) / base) * 100, timestamp: d.timestamp }))
}

export interface OverlayPair {
  pair: string
  data: PriceHistoryEntry[]
}

export interface PriceChartProps {
  data: PriceHistoryEntry[]
  pair: string
  loading?: boolean
  loadingMore?: boolean
  hasMore?: boolean
  onLoadMore?: () => Promise<void>
  timeRange?: TimeRange
  onTimeRangeChange?: (range: TimeRange) => void
  /** IANA timezone identifier, 'UTC', or 'Local'. Defaults to 'UTC'. */
  timezone?: string
  /** Additional pairs to overlay on the same chart. */
  overlayPairs?: OverlayPair[]
  /** #305 – Optional chart annotations (events / user notes). */
  annotations?: ChartAnnotation[]
  /** #1153 – Whether rolling statistics (median line + low–high band) render. */
  rollingStats?: boolean
}

export const ROLLING_STAT_KEYS = new Set(['rollingMedian', 'rangeLow', 'rangeHigh', 'rangeBandBase', 'rangeBandWidth'])

export function sourceTimestampSummaryFor(entry: PriceHistoryEntry): string {
  return sourceTimestampSummary(entry)
}
