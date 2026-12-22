import { describe, expect, it } from 'vitest'
import {
  buildChartSearchParams,
  readChartStateFromUrl,
  DEFAULT_CHART_RANGE,
  DEFAULT_ROLLING_STATS,
} from './urlState'

describe('urlState', () => {
  it('falls back to defaults for an empty query', () => {
    const state = readChartStateFromUrl('')
    expect(state.range).toBe(DEFAULT_CHART_RANGE)
    expect(state.interval).toBe('1h')
    expect(state.overlays).toEqual([])
    expect(state.indicators).toEqual([])
    expect(state.benchmark).toBeNull()
    expect(state.rollingStats).toEqual(DEFAULT_ROLLING_STATS)
    expect(state.normalized).toBe(false)
  })

  it('reads every encoded field back', () => {
    const state = readChartStateFromUrl(
      '?range=30d&interval=15m&overlays=XLM/USD&indicators=sma,rsi&benchmark=BTC/USD&norm=1&stats=median',
    )
    expect(state.range).toBe('30d')
    expect(state.interval).toBe('15m')
    expect(state.overlays).toEqual(['XLM/USD'])
    expect(state.indicators).toEqual(['sma', 'rsi'])
    expect(state.benchmark).toBe('BTC/USD')
    expect(state.normalized).toBe(true)
    expect(state.rollingStats).toEqual(['median'])
  })

  it('drops invalid params instead of throwing', () => {
    const state = readChartStateFromUrl('?range=banana&interval=seconds&overlays=javascript:alert(1)&benchmark=nope&stats=median,quantum')
    expect(state.range).toBe(DEFAULT_CHART_RANGE)
    expect(state.interval).toBe('1h')
    expect(state.overlays).toEqual([])
    expect(state.benchmark).toBeNull()
    expect(state.rollingStats).toEqual(['median'])
  })

  it('keeps "all rolling stats off" distinct from the default', () => {
    expect(readChartStateFromUrl('?stats=none').rollingStats).toEqual([])
  })

  it('round-trips state through search params so the URL reproduces the view', () => {
    const state = {
      pair: 'XLM/USD' as const,
      range: '30d' as const,
      interval: '5m' as const,
      overlays: ['XLM/USD'],
      indicators: ['sma' as const],
      benchmark: 'BTC/USD',
      rollingStats: ['median' as const],
      normalized: true,
    }
    const params = buildChartSearchParams(state)
    expect(readChartStateFromUrl(`?${params.toString()}`)).toEqual(state)
  })

  it('omits defaults so shared URLs stay readable', () => {
    const params = buildChartSearchParams({
      pair: null,
      range: DEFAULT_CHART_RANGE,
      interval: '1h',
      overlays: [],
      indicators: [],
      benchmark: null,
      rollingStats: [...DEFAULT_ROLLING_STATS],
      normalized: false,
    })
    expect(params.toString()).toBe('')
  })
})
