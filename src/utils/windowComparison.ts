/**
 * #1157 — Compare two time windows for one pair.
 *
 * Pure, unit-tested calculator backing the "Compare windows" panel on the
 * PriceDetail page. Window B is aligned to window A by index (start-aligned),
 * so both series can be overlaid on a shared relative-time axis.
 */

export interface WindowPoint {
  timestamp: number
  price: number
  /** Optional per-source prices at this tick, used for source agreement. */
  sourcePrices?: Record<string, number>
}

export interface WindowStats {
  /** Number of observations in the window. */
  count: number
  /** Simple return over the window: (last - first) / first. */
  returnPct: number
  /** Annualised-free realised volatility: stdev of simple period returns. */
  volatilityPct: number
  /** Largest peak-to-trough decline, as a positive percentage. */
  maxDrawdownPct: number
  /** Mean pairwise agreement across sources, 0..1 (1 = perfect agreement). */
  sourceAgreement: number
}

export interface WindowComparison {
  windowA: WindowStats
  windowB: WindowStats
  /** Window B points re-based to window A's first price, aligned by index. */
  alignedB: Array<{ index: number; timestamp: number; price: number }>
  /** Window A points, unchanged, for the shared overlay axis. */
  alignedA: Array<{ index: number; timestamp: number; price: number }>
}

const EMPTY_STATS: WindowStats = {
  count: 0,
  returnPct: 0,
  volatilityPct: 0,
  maxDrawdownPct: 0,
  sourceAgreement: 0,
}

function sortByTimestamp(points: WindowPoint[]): WindowPoint[] {
  return [...points].sort((a, b) => a.timestamp - b.timestamp)
}

/** Simple return as a percentage; 0 when there is nothing to compare. */
export function computeReturnPct(points: WindowPoint[]): number {
  if (points.length < 2) return 0
  const first = points[0].price
  const last = points[points.length - 1].price
  if (!Number.isFinite(first) || first === 0) return 0
  return ((last - first) / first) * 100
}

/** Population standard deviation of simple period returns, as a percentage. */
export function computeVolatilityPct(points: WindowPoint[]): number {
  if (points.length < 3) return 0
  const returns: number[] = []
  for (let i = 1; i < points.length; i += 1) {
    const prev = points[i - 1].price
    if (!Number.isFinite(prev) || prev === 0) continue
    returns.push((points[i].price - prev) / prev)
  }
  if (returns.length < 2) return 0
  const mean = returns.reduce((sum, r) => sum + r, 0) / returns.length
  const variance = returns.reduce((sum, r) => sum + (r - mean) ** 2, 0) / returns.length
  return Math.sqrt(variance) * 100
}

/** Largest peak-to-trough decline as a positive percentage. */
export function computeMaxDrawdownPct(points: WindowPoint[]): number {
  if (points.length < 2) return 0
  let peak = points[0].price
  let maxDrawdown = 0
  for (const point of points) {
    if (point.price > peak) peak = point.price
    if (peak > 0) {
      const drawdown = ((peak - point.price) / peak) * 100
      if (drawdown > maxDrawdown) maxDrawdown = drawdown
    }
  }
  return maxDrawdown
}

/**
 * Mean pairwise source agreement, 0..1. For each tick with two or more
 * sources, agreement is 1 - (max - min) / mean, clamped to [0, 1].
 */
export function computeSourceAgreement(points: WindowPoint[]): number {
  const scores: number[] = []
  for (const point of points) {
    const values = Object.values(point.sourcePrices ?? {}).filter((v) => Number.isFinite(v))
    if (values.length < 2) continue
    const min = Math.min(...values)
    const max = Math.max(...values)
    const mean = values.reduce((sum, v) => sum + v, 0) / values.length
    if (mean <= 0) continue
    const score = 1 - (max - min) / mean
    scores.push(Math.min(1, Math.max(0, score)))
  }
  if (scores.length === 0) return 0
  return scores.reduce((sum, s) => sum + s, 0) / scores.length
}

export function computeWindowStats(points: WindowPoint[]): WindowStats {
  if (points.length === 0) return { ...EMPTY_STATS }
  const sorted = sortByTimestamp(points)
  return {
    count: sorted.length,
    returnPct: computeReturnPct(sorted),
    volatilityPct: computeVolatilityPct(sorted),
    maxDrawdownPct: computeMaxDrawdownPct(sorted),
    sourceAgreement: computeSourceAgreement(sorted),
  }
}

/**
 * Compare two windows for one pair. Window B is aligned to window A by index
 * (start-aligned) and re-based to window A's first price so both series share
 * one overlay axis.
 */
export function compareWindows(windowA: WindowPoint[], windowB: WindowPoint[]): WindowComparison {
  const a = sortByTimestamp(windowA)
  const b = sortByTimestamp(windowB)

  const baseA = a[0]?.price ?? 0
  const baseB = b[0]?.price ?? 0

  const alignedA = a.map((point, index) => ({
    index,
    timestamp: point.timestamp,
    price: point.price,
  }))

  const alignedB = b.map((point, index) => ({
    index,
    timestamp: point.timestamp,
    price: baseB > 0 ? (point.price / baseB) * baseA : point.price,
  }))

  return {
    windowA: computeWindowStats(a),
    windowB: computeWindowStats(b),
    alignedA,
    alignedB,
  }
}
