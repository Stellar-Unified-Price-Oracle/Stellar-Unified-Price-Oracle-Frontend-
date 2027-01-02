import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import type { PriceData } from '../types'
import {
  selectSortedPrices,
  selectSortedPricesByKey,
  selectAverageConfidence,
  selectTopMovers,
  makeSelectTopMovers,
  selectStaleAssets,
} from './priceSelectors'
import { createSelector } from './createSelector'

const mockPrices: PriceData[] = [
  { assetPair: 'ETH/USD', price: 3000, timestamp: Date.now() - 60_000, confidence: 0.95, sources: ['chainlink'] },
  { assetPair: 'BTC/USD', price: 50000, timestamp: Date.now() - 120_000, confidence: 0.99, sources: ['chainlink', 'redstone'] },
  { assetPair: 'XRP/USD', price: 0.5, timestamp: Date.now() - 10_000, confidence: 0.88, sources: ['band'] },
]

const stalePrices: PriceData[] = [
  { assetPair: 'OLD/USD', price: 1, timestamp: Date.now() - 10 * 60 * 1000, confidence: 0.5, sources: [] },
  { assetPair: 'FRESH/USD', price: 2, timestamp: Date.now() - 1000, confidence: 0.9, sources: [] },
]

describe('createSelector', () => {
  it('returns memoized result for same input reference', () => {
    const selector = createSelector<number[], number>(
      [(nums) => nums],
      (nums) => (nums as number[]).reduce((a, b) => a + b, 0),
    )
    const input = [1, 2, 3]
    const first = selector(input)
    const second = selector(input)
    expect(first).toBe(6)
    expect(second).toBe(6)
  })

  it('recomputes when input changes', () => {
    const selector = createSelector<number[], number>(
      [(nums) => nums],
      (nums) => (nums as number[]).reduce((a, b) => a + b, 0),
    )
    expect(selector([1, 2, 3])).toBe(6)
    expect(selector([4, 5, 6])).toBe(15)
  })
})

describe('selectSortedPrices', () => {
  it('returns prices sorted alphabetically by assetPair', () => {
    const result = selectSortedPrices(mockPrices)
    const pairs = result.map((p) => p.assetPair)
    expect(pairs).toEqual(['BTC/USD', 'ETH/USD', 'XRP/USD'])
  })

  it('does not mutate the original array', () => {
    const original = [...mockPrices]
    selectSortedPrices(mockPrices)
    expect(mockPrices).toEqual(original)
  })

  it('returns empty array for empty input', () => {
    expect(selectSortedPrices([])).toEqual([])
  })

  it('returns memoized result for same input reference', () => {
    const first = selectSortedPrices(mockPrices)
    const second = selectSortedPrices(mockPrices)
    expect(first).toBe(second)
  })
})

describe('selectSortedPricesByKey', () => {
  it('sorts by assetPair ascending (default column)', () => {
    const result = selectSortedPricesByKey(mockPrices, 'assetPair', 'asc')
    expect(result.map((p) => p.assetPair)).toEqual(['BTC/USD', 'ETH/USD', 'XRP/USD'])
  })

  it('sorts by assetPair descending', () => {
    const result = selectSortedPricesByKey(mockPrices, 'assetPair', 'desc')
    expect(result.map((p) => p.assetPair)).toEqual(['XRP/USD', 'ETH/USD', 'BTC/USD'])
  })

  it('sorts by price ascending', () => {
    const result = selectSortedPricesByKey(mockPrices, 'price', 'asc')
    expect(result.map((p) => p.price)).toEqual([0.5, 3000, 50000])
  })

  it('sorts by price descending', () => {
    const result = selectSortedPricesByKey(mockPrices, 'price', 'desc')
    expect(result.map((p) => p.price)).toEqual([50000, 3000, 0.5])
  })

  it('sorts by confidence descending', () => {
    const result = selectSortedPricesByKey(mockPrices, 'confidence', 'desc')
    expect(result.map((p) => p.confidence)).toEqual([0.99, 0.95, 0.88])
  })

  it('sorts by sources length ascending', () => {
    const result = selectSortedPricesByKey(mockPrices, 'sources', 'asc')
    expect(result.map((p) => p.sources.length)).toEqual([1, 1, 2])
  })

  it('sorts by timestamp descending (most recent first)', () => {
    const result = selectSortedPricesByKey(mockPrices, 'timestamp', 'desc')
    const timestamps = result.map((p) => p.timestamp)
    expect(timestamps).toEqual([...timestamps].sort((a, b) => b - a))
  })

  it('returns the SAME array identity for the same (items, key, dir) across calls — #1134', () => {
    // Reference-stability contract: Dashboard re-renders pass the same
    // `merged` array; the sorted result must not be a fresh allocation or
    // downstream memo() boundaries are defeated.
    const first = selectSortedPricesByKey(mockPrices, 'price', 'desc')
    const second = selectSortedPricesByKey(mockPrices, 'price', 'desc')
    expect(first).toBe(second)
  })

  it('returns a NEW array identity when the sort key changes — #1134', () => {
    const byPrice = selectSortedPricesByKey(mockPrices, 'price', 'desc')
    const byConfidence = selectSortedPricesByKey(mockPrices, 'confidence', 'desc')
    expect(byPrice).not.toBe(byConfidence)
  })

  it('returns a NEW array identity when the direction changes — #1134', () => {
    const asc = selectSortedPricesByKey(mockPrices, 'price', 'asc')
    const desc = selectSortedPricesByKey(mockPrices, 'price', 'desc')
    expect(asc).not.toBe(desc)
  })

  it('returns a NEW array identity when the input array changes — #1134', () => {
    const copy = [...mockPrices]
    const first = selectSortedPricesByKey(mockPrices, 'price', 'desc')
    const second = selectSortedPricesByKey(copy, 'price', 'desc')
    expect(first).not.toBe(second)
  })

  it('does not mutate the original array', () => {
    const original = [...mockPrices]
    selectSortedPricesByKey(mockPrices, 'price', 'desc')
    expect(mockPrices).toEqual(original)
  })
})

describe('selectAverageConfidence', () => {
  it('calculates average confidence', () => {
    const avg = selectAverageConfidence(mockPrices)
    const expected = (0.95 + 0.99 + 0.88) / 3
    expect(avg).toBe(expected)
  })

  it('returns 0 for empty array', () => {
    expect(selectAverageConfidence([])).toBe(0)
  })

  it('returns confidence of single price', () => {
    expect(selectAverageConfidence([mockPrices[0]])).toBe(0.95)
  })

  it('returns memoized result for same input reference', () => {
    const first = selectAverageConfidence(mockPrices)
    const second = selectAverageConfidence(mockPrices)
    expect(first).toBe(second)
  })
})

describe('selectTopMovers', () => {
  it('returns top N prices by confidence', () => {
    const result = selectTopMovers(mockPrices, 2)
    expect(result).toHaveLength(2)
    expect(result[0].assetPair).toBe('BTC/USD')
    expect(result[1].assetPair).toBe('ETH/USD')
  })

  it('returns all prices when count exceeds length', () => {
    const result = selectTopMovers(mockPrices, 10)
    expect(result).toHaveLength(3)
  })

  it('returns empty array for empty input', () => {
    expect(selectTopMovers([], 5)).toEqual([])
  })
})

describe('makeSelectTopMovers', () => {
  it('returns the same array identity across calls with the same input — #1134', () => {
    const selector = makeSelectTopMovers(2)
    const first = selector(mockPrices)
    const second = selector(mockPrices)
    expect(first).toBe(second)
    expect(first).toHaveLength(2)
  })

  it('recomputes when the input array changes — #1134', () => {
    const selector = makeSelectTopMovers(2)
    const first = selector(mockPrices)
    const second = selector([...mockPrices])
    expect(first).not.toBe(second)
    expect(second).toEqual(first)
  })

  it('two factories with different counts produce different outputs', () => {
    const top2 = makeSelectTopMovers(2)
    const top3 = makeSelectTopMovers(3)
    expect(top2(mockPrices)).toHaveLength(2)
    expect(top3(mockPrices)).toHaveLength(3)
  })
})

describe('selectStaleAssets', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('filters assets older than threshold', () => {
    const result = selectStaleAssets(stalePrices, 5 * 60 * 1000)
    expect(result).toHaveLength(1)
    expect(result[0].assetPair).toBe('OLD/USD')
  })

  it('uses default 5min threshold when not provided', () => {
    const result = selectStaleAssets(stalePrices)
    expect(result).toHaveLength(1)
    expect(result[0].assetPair).toBe('OLD/USD')
  })

  it('returns empty array when no assets are stale', () => {
    const fresh = stalePrices.map((p) => ({ ...p, timestamp: Date.now() }))
    const result = selectStaleAssets(fresh, 5 * 60 * 1000)
    expect(result).toEqual([])
  })

  it('returns empty array for empty input', () => {
    expect(selectStaleAssets([], 5 * 60 * 1000)).toEqual([])
  })

  it('returns the same array identity for the same (items, threshold, now) — #1134', () => {
    const now = Date.now()
    const first = selectStaleAssets(stalePrices, 5 * 60 * 1000, now)
    const second = selectStaleAssets(stalePrices, 5 * 60 * 1000, now)
    expect(first).toBe(second)
  })

  it('returns a new array identity when `now` changes — #1134', () => {
    const now1 = Date.now()
    const now2 = now1 + 60_000
    const first = selectStaleAssets(stalePrices, 5 * 60 * 1000, now1)
    const second = selectStaleAssets(stalePrices, 5 * 60 * 1000, now2)
    expect(first).not.toBe(second)
  })
})
