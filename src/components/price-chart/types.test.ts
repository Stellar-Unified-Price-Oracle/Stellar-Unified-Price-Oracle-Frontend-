import { describe, expect, it, vi, afterEach } from 'vitest'
import { filterByRange, normaliseToPercent, ROLLING_STAT_KEYS, TIME_RANGES } from './types'

afterEach(() => vi.restoreAllMocks())

describe('price-chart types helpers', () => {
  it('exposes the five time ranges in order', () => {
    expect(TIME_RANGES.map((range) => range.value)).toEqual(['1h', '24h', '7d', '30d', '1y'])
  })

  it('filters history to the selected range and falls back to all data', () => {
    vi.spyOn(Date, 'now').mockReturnValue(10 * 86_400_000)
    const data = [
      { price: 1, timestamp: 0, confidence: 1, sources: [] },
      { price: 2, timestamp: 9.5 * 86_400_000, confidence: 1, sources: [] },
    ]
    expect(filterByRange(data, '24h')).toEqual([data[1]])
    expect(filterByRange([data[0]], '1h')).toEqual([data[0]])
  })

  it('normalises prices to percentage change from the first point', () => {
    expect(normaliseToPercent([])).toEqual([])
    expect(
      normaliseToPercent([
        { price: 200, timestamp: 1 },
        { price: 250, timestamp: 2 },
      ]),
    ).toEqual([
      { pct: 0, timestamp: 1 },
      { pct: 25, timestamp: 2 },
    ])
    expect(normaliseToPercent([{ price: 0, timestamp: 1 }])).toEqual([{ pct: 0, timestamp: 1 }])
  })

  it('identifies rolling-stat series keys for the tooltip', () => {
    expect(ROLLING_STAT_KEYS.has('rollingMedian')).toBe(true)
    expect(ROLLING_STAT_KEYS.has('price')).toBe(false)
  })
})
