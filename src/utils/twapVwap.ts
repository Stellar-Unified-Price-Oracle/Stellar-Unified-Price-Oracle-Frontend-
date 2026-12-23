import type { PriceHistoryEntry } from '../types'

/** Supported trailing TWAP windows. */
export const TWAP_WINDOWS = [
  { key: '5m', label: '5m', ms: 5 * 60_000 },
  { key: '1h', label: '1h', ms: 60 * 60_000 },
  { key: '24h', label: '24h', ms: 24 * 60 * 60_000 },
] as const

export type TwapWindowKey = (typeof TWAP_WINDOWS)[number]['key']

/** Millisecond length of each supported TWAP window, keyed by its label. */
export const TWAP_WINDOWS_MS: Record<TwapWindowKey, number> = {
  '5m': 5 * 60_000,
  '1h': 60 * 60_000,
  '24h': 24 * 60 * 60_000,
}

/** A price paired with a traded volume (base-asset units). */
export interface VolumeObservation {
  readonly price: number
  readonly volume: number
  /** Observation timestamp in milliseconds; enables window filtering when present. */
  readonly timestamp?: number
}

/** Where the volume data behind a VWAP came from. */
export type VwapSource = 'history' | 'sdex' | null

/** Time-weighted and volume-weighted averages for one asset pair. */
export interface PriceAverages {
  twap5m: number | null
  twap1h: number | null
  twap24h: number | null
  /** Volume-weighted average price, or null when no volume data is available. */
  vwap: number | null
  /** Provenance of the VWAP volume data. */
  vwapSource: VwapSource
}

export interface PriceAveragesOptions {
  /** End of the trailing windows in ms. Defaults to the latest history timestamp. */
  readonly endTimestamp?: number
  /** External volume observations (e.g. SDEX trade aggregations) used when history has no volume. */
  readonly volumeObservations?: readonly VolumeObservation[]
}

/**
 * Time-weighted average price over the trailing `[end - windowMs, end]` window.
 *
 * The price is treated as a step function that holds the most recently observed
 * consensus value: an observation before the window is carried in to the window
 * start, and each observation is held until the next one (including `end`).
 * Averaging is normalised by the covered span — from the window start when a
 * carry-in observation exists, otherwise from the first observation inside the
 * window — so sparse history never invents prices before the first tick.
 * A constant price series always yields that same constant, the key invariant
 * for settlement on TWAP.
 *
 * Invalid or non-finite entries are ignored, and input is never mutated.
 * Returns `null` when no finite observation exists at or before `end`.
 */
export function computeTwap(
  entries: readonly PriceHistoryEntry[],
  windowMs: number,
  endTimestamp?: number,
): number | null {
  if (!Number.isFinite(windowMs) || windowMs <= 0) {
    throw new RangeError('windowMs must be a positive finite number')
  }

  const sorted = entries
    .filter((e) => Number.isFinite(e.price) && Number.isFinite(e.timestamp))
    .sort((a, b) => a.timestamp - b.timestamp)
  if (sorted.length === 0) return null

  const end = endTimestamp ?? sorted[sorted.length - 1].timestamp
  if (!Number.isFinite(end)) return null
  const start = end - windowMs

  const inWindow: Array<{ timestamp: number; price: number }> = []
  let carryIn: number | null = null
  for (const entry of sorted) {
    if (entry.timestamp > end) break
    if (entry.timestamp < start) {
      carryIn = entry.price
    } else if (inWindow.length > 0 && inWindow[inWindow.length - 1].timestamp === entry.timestamp) {
      // Same-timestamp updates: the last observation wins.
      inWindow[inWindow.length - 1] = { timestamp: entry.timestamp, price: entry.price }
    } else {
      inWindow.push({ timestamp: entry.timestamp, price: entry.price })
    }
  }

  let prevPrice = carryIn ?? inWindow[0]?.price
  if (prevPrice === undefined) return null
  // Without a carry-in observation, do not extrapolate backwards before the
  // first in-window tick; divide by the span for which we actually have prices.
  const effectiveStart = carryIn !== null ? start : inWindow[0].timestamp
  const coveredMs = end - effectiveStart
  if (coveredMs <= 0) return prevPrice

  let prevTimestamp = effectiveStart
  let weightedSum = 0

  for (const point of inWindow) {
    const dt = point.timestamp - prevTimestamp
    if (dt > 0) weightedSum += prevPrice * dt
    prevPrice = point.price
    prevTimestamp = point.timestamp
  }
  const tailDt = end - prevTimestamp
  if (tailDt > 0) weightedSum += prevPrice * tailDt

  return weightedSum / coveredMs
}

/**
 * Volume-weighted average price: `Σ(price × volume) / Σ(volume)`.
 *
 * Observations with non-finite values or non-positive volume are ignored.
 * When `windowMs` is supplied, only observations with a timestamp inside the
 * trailing `[end - windowMs, end]` window are included (untimestamped
 * observations are still included). Returns `null` when total volume is zero.
 */
export function computeVwap(
  observations: readonly VolumeObservation[],
  windowMs?: number,
  endTimestamp?: number,
): number | null {
  if (windowMs !== undefined && (!Number.isFinite(windowMs) || windowMs <= 0)) {
    throw new RangeError('windowMs must be a positive finite number')
  }

  let weightedSum = 0
  let totalVolume = 0
  const end = endTimestamp ?? Number.POSITIVE_INFINITY
  const start = windowMs !== undefined ? end - windowMs : Number.NEGATIVE_INFINITY

  for (const obs of observations) {
    if (!Number.isFinite(obs.price) || obs.price < 0 || !Number.isFinite(obs.volume) || obs.volume <= 0) {
      continue
    }
    if (obs.timestamp !== undefined && (obs.timestamp < start || obs.timestamp > end)) continue
    weightedSum += obs.price * obs.volume
    totalVolume += obs.volume
  }

  return totalVolume > 0 ? weightedSum / totalVolume : null
}

/**
 * Compute TWAP over 5m / 1h / 24h and VWAP for a pair.
 *
 * VWAP prefers per-tick `volume` on price history entries (when the API
 * provides them), and falls back to external volume observations such as SDEX
 * trade-aggregation buckets. Both use the trailing 24h window.
 */
export function computePriceAverages(
  history: readonly PriceHistoryEntry[],
  options: PriceAveragesOptions = {},
): PriceAverages {
  const endTimestamp = options.endTimestamp ?? lastTimestamp(history)
  const vwapWindowMs = TWAP_WINDOWS_MS['24h']

  const historyVolumes: VolumeObservation[] = []
  for (const entry of history) {
    if (entry.volume === undefined) continue
    if (options.endTimestamp !== undefined && entry.timestamp > options.endTimestamp) continue
    historyVolumes.push({ price: entry.price, volume: entry.volume, timestamp: entry.timestamp })
  }

  const vwapFromHistory = historyVolumes.length > 0 ? computeVwap(historyVolumes, vwapWindowMs, endTimestamp) : null
  const vwapFromExternal =
    vwapFromHistory === null && options.volumeObservations !== undefined
      ? computeVwap(options.volumeObservations, vwapWindowMs, endTimestamp)
      : null

  return {
    twap5m: computeTwap(history, TWAP_WINDOWS_MS['5m'], endTimestamp),
    twap1h: computeTwap(history, TWAP_WINDOWS_MS['1h'], endTimestamp),
    twap24h: computeTwap(history, TWAP_WINDOWS_MS['24h'], endTimestamp),
    vwap: vwapFromHistory ?? vwapFromExternal,
    vwapSource: vwapFromHistory !== null ? 'history' : vwapFromExternal !== null ? 'sdex' : null,
  }
}

/** Latest finite timestamp in a history series, or `Date.now()` when empty. */
function lastTimestamp(history: readonly PriceHistoryEntry[]): number {
  let max = Number.NEGATIVE_INFINITY
  for (const entry of history) {
    if (Number.isFinite(entry.timestamp) && entry.timestamp > max) max = entry.timestamp
  }
  return max === Number.NEGATIVE_INFINITY ? Date.now() : max
}

/**
 * TWAP/VWAP fields for CSV/XLSX exports. Values are `null` when unavailable,
 * which `toCsv` and `buildXlsx` render as empty cells.
 */
export function averagePriceExportFields(
  history: readonly PriceHistoryEntry[],
  volumeObservations?: readonly VolumeObservation[],
): Pick<PriceAverages, 'twap5m' | 'twap1h' | 'twap24h' | 'vwap'> {
  const { twap5m, twap1h, twap24h, vwap } = computePriceAverages(history, { volumeObservations })
  return { twap5m, twap1h, twap24h, vwap }
}

/** Column order used when exporting TWAP/VWAP averages alongside the spot consensus. */
export const AVERAGE_PRICES_EXPORT_COLUMNS = [
  'assetPair',
  'timestamp',
  'consensusPrice',
  'twap5m',
  'twap1h',
  'twap24h',
  'vwap',
  'vwapSource',
] as const

export interface AveragePricesExportRow {
  assetPair: string
  timestamp: string
  consensusPrice: number
  twap5m: number | null
  twap1h: number | null
  twap24h: number | null
  vwap: number | null
  vwapSource: VwapSource
}

/** Builds a single export row containing the spot consensus and all averages. */
export function averagePricesExportRow(
  pair: string,
  consensusPrice: number,
  averages: PriceAverages,
  timestamp: number = Date.now(),
): AveragePricesExportRow {
  return {
    assetPair: pair,
    timestamp: new Date(timestamp).toISOString(),
    consensusPrice,
    ...averages,
  }
}
