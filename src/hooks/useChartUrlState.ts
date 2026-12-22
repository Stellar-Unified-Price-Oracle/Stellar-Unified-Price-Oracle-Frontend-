/**
 * Owns the deep-linkable chart state for `/prices/:pair` (#1017/#1153).
 *
 * Initial state comes from the URL (validated by `lib/urlState.ts`), with the
 * persisted benchmark pair as the fallback when the URL is silent. Every change
 * rewrites the search params via `history.replaceState` — no navigation, no
 * history entries — and the benchmark also round-trips through `utils/storage.ts`
 * so it survives a plain reload too.
 */
import { useCallback, useEffect, useState } from 'react'
import {
  buildChartSearchParams,
  readChartStateFromUrl,
  type ChartIndicator,
  type ChartRange,
  type ChartUrlState,
  type RollingStatKey,
} from '../lib/urlState'
import { readRaw, remove, writeRaw, STORAGE_KEYS } from '../utils/storage'

function readStoredBenchmark(): string | null {
  const stored = readRaw(STORAGE_KEYS.benchmarkPair)
  if (!stored) return null
  return /^[A-Z0-9]{2,10}\/[A-Z0-9]{2,10}$/.test(stored) ? stored : null
}

export interface ChartUrlStateApi {
  chartState: ChartUrlState
  setRange: (range: ChartRange) => void
  setIntervalParam: (interval: ChartUrlState['interval']) => void
  /** Sets (or clears) the benchmark pair and the overlay that renders it. */
  setBenchmark: (pair: string | null) => void
  setNormalized: (normalized: boolean) => void
  toggleIndicator: (indicator: ChartIndicator) => void
  toggleRollingStat: (key: RollingStatKey) => void
}

export function useChartUrlState(pair: string): ChartUrlStateApi {
  const [chartState, setChartState] = useState<ChartUrlState>(() => {
    const fromUrl = readChartStateFromUrl()
    const benchmark = fromUrl.benchmark ?? readStoredBenchmark()
    return {
      ...fromUrl,
      pair,
      benchmark,
      overlays: benchmark ? [benchmark] : fromUrl.overlays,
    }
  })

  // Keep the URL in sync with the current chart state so copying it reproduces
  // the view. replaceState avoids polluting browser history on every toggle.
  useEffect(() => {
    if (typeof window === 'undefined') return
    const params = buildChartSearchParams({ ...chartState, pair })
    const query = params.toString()
    window.history.replaceState(null, '', `${window.location.pathname}${query ? `?${query}` : ''}`)
  }, [chartState, pair])

  const setRange = useCallback((range: ChartRange) => {
    setChartState((prev) => (prev.range === range ? prev : { ...prev, range }))
  }, [])

  const setIntervalParam = useCallback((interval: ChartUrlState['interval']) => {
    setChartState((prev) => ({ ...prev, interval }))
  }, [])

  const setBenchmark = useCallback((benchmark: string | null) => {
    if (benchmark === null) remove(STORAGE_KEYS.benchmarkPair)
    else writeRaw(STORAGE_KEYS.benchmarkPair, benchmark)
    setChartState((prev) => ({ ...prev, benchmark, overlays: benchmark ? [benchmark] : [] }))
  }, [])

  const setNormalized = useCallback((normalized: boolean) => {
    setChartState((prev) => ({ ...prev, normalized }))
  }, [])

  const toggleIndicator = useCallback((indicator: ChartIndicator) => {
    setChartState((prev) => ({
      ...prev,
      indicators: prev.indicators.includes(indicator)
        ? prev.indicators.filter((i) => i !== indicator)
        : [...prev.indicators, indicator],
    }))
  }, [])

  const toggleRollingStat = useCallback((key: RollingStatKey) => {
    setChartState((prev) => ({
      ...prev,
      rollingStats: prev.rollingStats.includes(key)
        ? prev.rollingStats.filter((k) => k !== key)
        : [...prev.rollingStats, key],
    }))
  }, [])

  return { chartState, setRange, setIntervalParam, setBenchmark, setNormalized, toggleIndicator, toggleRollingStat }
}
