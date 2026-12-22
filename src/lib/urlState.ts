/**
 * Deep-linkable chart state (#1017, surfaced in #1153).
 *
 * Chart range, interval, overlays, benchmark pair, and rolling-stat toggles are
 * encoded in the `/prices/:pair` search params, so a reload or a shared URL
 * reproduces exactly the view the sender saw. Every param is validated with
 * Zod; anything missing or malformed falls back to its default instead of
 * throwing, so hand-edited URLs degrade quietly.
 */
import { z } from 'zod'

export type ChartRange = '1h' | '24h' | '7d' | '30d' | '1y'
export type ChartInterval = '1m' | '5m' | '15m' | '1h' | '1d'
export type ChartIndicator = 'sma' | 'ema' | 'rsi'
export type RollingStatKey = 'median' | 'band'

export interface ChartUrlState {
  /** Pair the state was captured for; the route path stays authoritative. */
  pair: string | null
  range: ChartRange
  interval: ChartInterval
  /** Overlay pairs rendered alongside the primary series (benchmark included). */
  overlays: string[]
  /** Enabled technical indicators. */
  indicators: ChartIndicator[]
  /** Benchmark pair compared against the primary series, when one is active. */
  benchmark: string | null
  /** Rolling-stat toggles the chart honours ('median', 'band'). */
  rollingStats: RollingStatKey[]
  /** Whether the benchmark comparison is normalized to % change. */
  normalized: boolean
}

export const DEFAULT_CHART_RANGE: ChartRange = '7d'
export const DEFAULT_CHART_INTERVAL: ChartInterval = '1h'
export const DEFAULT_ROLLING_STATS: RollingStatKey[] = ['median', 'band']

const RANGE_VALUES = ['1h', '24h', '7d', '30d', '1y'] as const
const INTERVAL_VALUES = ['1m', '5m', '15m', '1h', '1d'] as const
const INDICATOR_VALUES = ['sma', 'ema', 'rsi'] as const
const ROLLING_STAT_VALUES = ['median', 'band'] as const

const RANGE_PARAM = 'range'
const INTERVAL_PARAM = 'interval'
const OVERLAYS_PARAM = 'overlays'
const INDICATORS_PARAM = 'indicators'
const BENCHMARK_PARAM = 'benchmark'
const STATS_PARAM = 'stats'
const NORMALIZED_PARAM = 'norm'
const PAIR_PARAM = 'pair'

const pairSchema = z.string().regex(/^[A-Z0-9]{2,10}\/[A-Z0-9]{2,10}$/)

const rangeSchema = z.enum(RANGE_VALUES)
const intervalSchema = z.enum(INTERVAL_VALUES)
const indicatorListSchema = csvEnumSchema(INDICATOR_VALUES)
const rollingStatListSchema = csvEnumSchema(ROLLING_STAT_VALUES)

function csvEnumSchema<T extends readonly string[]>(values: T) {
  const valueSet = new Set<string>(values)
  return z.string().transform((raw) =>
    raw
      .split(',')
      .map((item) => item.trim().toLowerCase())
      .filter((item) => item.length > 0 && valueSet.has(item)),
  )
}

function parseCsvPairs(raw: string | null): string[] {
  if (!raw) return []
  return raw
    .split(',')
    .map((item) => item.trim().toUpperCase())
    .filter((item) => pairSchema.safeParse(item).success)
}

/**
 * Reads chart state from the current URL (or the given search string).
 * Invalid or unknown values silently fall back to defaults.
 */
export function readChartStateFromUrl(search?: string): ChartUrlState {
  const source = search ?? (typeof window !== 'undefined' ? window.location.search : '')
  const params = new URLSearchParams(source)

  const parsedRange = rangeSchema.safeParse(params.get(RANGE_PARAM) ?? DEFAULT_CHART_RANGE)
  const parsedInterval = intervalSchema.safeParse(params.get(INTERVAL_PARAM) ?? DEFAULT_CHART_INTERVAL)

  const parsedIndicators = indicatorListSchema.safeParse(params.get(INDICATORS_PARAM) ?? '')
  const statsRaw = params.get(STATS_PARAM)
  const parsedStats = rollingStatListSchema.safeParse(statsRaw ?? '')
  // 'none' encodes "user turned every rolling stat off", which must not fall
  // back to the default list.
  const rollingStats: RollingStatKey[] =
    statsRaw === 'none'
      ? []
      : parsedStats.success && parsedStats.data.length > 0
        ? (parsedStats.data as RollingStatKey[])
        : [...DEFAULT_ROLLING_STATS]

  const benchmarkRaw = params.get(BENCHMARK_PARAM)
  const parsedBenchmark = benchmarkRaw ? pairSchema.safeParse(benchmarkRaw.toUpperCase()) : null

  const pairRaw = params.get(PAIR_PARAM)
  const parsedPair = pairRaw ? pairSchema.safeParse(pairRaw.toUpperCase()) : null

  return {
    pair: parsedPair?.success ? parsedPair.data : null,
    range: parsedRange.success ? parsedRange.data : DEFAULT_CHART_RANGE,
    interval: parsedInterval.success ? parsedInterval.data : DEFAULT_CHART_INTERVAL,
    overlays: parseCsvPairs(params.get(OVERLAYS_PARAM)),
    indicators: parsedIndicators.success ? (parsedIndicators.data as ChartIndicator[]) : [],
    benchmark: parsedBenchmark?.success ? parsedBenchmark.data : null,
    rollingStats,
    normalized: params.get(NORMALIZED_PARAM) === '1',
  }
}

function serializeCsv(values: string[]): string | null {
  const cleaned = values.map((v) => v.trim()).filter((v) => v.length > 0)
  return cleaned.length > 0 ? cleaned.join(',') : null
}

/**
 * Builds the search params encoding the given chart state. Default values are
 * omitted so shared URLs stay readable while still reproducing the view.
 */
export function buildChartSearchParams(state: ChartUrlState): URLSearchParams {
  const params = new URLSearchParams()

  if (state.pair) params.set(PAIR_PARAM, state.pair)
  if (state.range !== DEFAULT_CHART_RANGE) params.set(RANGE_PARAM, state.range)
  if (state.interval !== DEFAULT_CHART_INTERVAL) params.set(INTERVAL_PARAM, state.interval)

  const overlays = serializeCsv(state.overlays)
  if (overlays) params.set(OVERLAYS_PARAM, overlays)

  const indicators = serializeCsv(state.indicators)
  if (indicators) params.set(INDICATORS_PARAM, indicators)

  if (state.benchmark) params.set(BENCHMARK_PARAM, state.benchmark)

  const stats = serializeCsv(state.rollingStats)
  if (state.rollingStats.length === 0) params.set(STATS_PARAM, 'none')
  else if (stats && state.rollingStats.length < DEFAULT_ROLLING_STATS.length) params.set(STATS_PARAM, stats)

  if (state.normalized) params.set(NORMALIZED_PARAM, '1')

  return params
}
