/**
 * Per-source freshness and availability buckets for 30-day uptime (#1195).
 *
 * Derives uptime percentage and SLA breach list from the priceHistory already
 * held in PriceContext — no additional storage needed.
 *
 * A "breach" is a 5-minute window where the source contributed no ticks.
 * Uptime = (non-breach windows / total windows over 30d) * 100.
 *
 * The ReliabilityLeaderboard already shows 30d uptime from computeSourceMetrics();
 * this hook provides the per-source breach list for a detail view.
 */
import { useMemo } from 'react'
import type { PriceHistoryEntry } from '../types'

const BUCKET_MS = 5 * 60 * 1000 // 5-minute buckets
const WINDOW_30D_MS = 30 * 24 * 60 * 60 * 1000

export interface SourceUptimeRecord {
  source: string
  uptimePct: number
  breachCount: number
  /** Start timestamps (ms) of each breached 5-minute bucket */
  breachTimestamps: number[]
}

/**
 * Compute per-source 30-day uptime from a PriceHistoryEntry array.
 * Pass the full priceHistory from PriceContext.
 */
export function useSourceUptimeHistory(
  priceHistory: PriceHistoryEntry[],
  nowMs = Date.now(),
): SourceUptimeRecord[] {
  return useMemo(() => {
    const windowStart = nowMs - WINDOW_30D_MS
    const recent = priceHistory.filter((e) => e.timestamp >= windowStart)
    if (recent.length === 0) return []

    // Collect sources
    const sourceSet = new Set<string>()
    for (const entry of recent) {
      if (entry.sources) {
        for (const s of entry.sources) sourceSet.add(s)
      }
    }

    const totalBuckets = Math.ceil(WINDOW_30D_MS / BUCKET_MS)

    return Array.from(sourceSet).map((source) => {
      // Which 5-min buckets have at least one tick from this source?
      const activeBuckets = new Set<number>()
      for (const entry of recent) {
        if (entry.sources?.includes(source)) {
          const bucket = Math.floor((entry.timestamp - windowStart) / BUCKET_MS)
          activeBuckets.add(bucket)
        }
      }
      const breachTimestamps: number[] = []
      for (let b = 0; b < totalBuckets; b++) {
        if (!activeBuckets.has(b)) {
          breachTimestamps.push(windowStart + b * BUCKET_MS)
        }
      }
      const breachCount = breachTimestamps.length
      const uptimePct = ((totalBuckets - breachCount) / totalBuckets) * 100
      return { source, uptimePct, breachCount, breachTimestamps }
    }).sort((a, b) => b.uptimePct - a.uptimePct)
  }, [priceHistory, nowMs])
}
