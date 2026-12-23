import { describe, expect, it } from 'vitest'
import type { PriceHistoryEntry } from '../types'
import {
  AVERAGE_PRICES_EXPORT_COLUMNS,
  TWAP_WINDOWS_MS,
  averagePriceExportFields,
  averagePricesExportRow,
  computePriceAverages,
  computeTwap,
  computeVwap,
} from './twapVwap'

const T0 = 1_700_000_000_000
const MINUTE = 60_000

function entry(timestamp: number, price: number, volume?: number): PriceHistoryEntry {
  return { timestamp, price, confidence: 0.95, sources: ['chainlink'], ...(volume !== undefined ? { volume } : {}) }
}

describe('computeTwap', () => {
  it('returns null for empty history or when all observations are after end', () => {
    expect(computeTwap([], TWAP_WINDOWS_MS['5m'], T0)).toBeNull()
    expect(computeTwap([entry(T0 + MINUTE, 100)], TWAP_WINDOWS_MS['5m'], T0)).toBeNull()
  })

  it('throws for a non-positive window', () => {
    expect(() => computeTwap([entry(T0, 100)], 0, T0)).toThrow(RangeError)
    expect(() => computeTwap([entry(T0, 100)], -1, T0)).toThrow(RangeError)
  })

  it('returns the constant for a constant series across every window', () => {
    const history = Array.from({ length: 30 }, (_, i) => entry(T0 + i * MINUTE, 42))
    for (const windowMs of Object.values(TWAP_WINDOWS_MS)) {
      expect(computeTwap(history, windowMs, T0 + 29 * MINUTE)).toBeCloseTo(42, 10)
    }
  })

  it('weights price by the time it was held (step-function integral)', () => {
    // 5m window ending at T0 + 5m: 100 held for the first 2m, 200 held for the last 3m.
    const history = [entry(T0, 100), entry(T0 + 2 * MINUTE, 200)]
    expect(computeTwap(history, TWAP_WINDOWS_MS['5m'], T0 + 5 * MINUTE)).toBeCloseTo(160, 10)
  })

  it('carries the last observation before the window into the window start', () => {
    const history = [entry(T0 - 60 * MINUTE, 50), entry(T0 + 4 * MINUTE, 150)]
    // 50 held from T0 to T0+4m, 150 held for the last 1m => (50*4 + 150)/5 = 70
    expect(computeTwap(history, TWAP_WINDOWS_MS['5m'], T0 + 5 * MINUTE)).toBeCloseTo(70, 10)
  })

  it('is order-independent, deduplicates timestamps (last wins), and ignores invalid or future entries', () => {
    const history = [
      entry(T0 + 5 * MINUTE, Number.NaN),
      entry(T0 + 4 * MINUTE, 300),
      entry(T0 + 4 * MINUTE, 100), // later duplicate wins
      entry(T0, 100),
      { ...entry(T0 + 1, 1e9), price: Number.POSITIVE_INFINITY },
      entry(T0 + 6 * MINUTE, 9999), // after end
    ]
    expect(computeTwap(history, TWAP_WINDOWS_MS['5m'], T0 + 5 * MINUTE)).toBeCloseTo(100, 10)
  })

  it('defaults end to the latest history timestamp', () => {
    const history = [entry(T0, 100), entry(T0 + 5 * MINUTE, 200)]
    expect(computeTwap(history, TWAP_WINDOWS_MS['5m'])).toBeCloseTo(100, 10)
  })
})

describe('computeVwap', () => {
  it('weights by volume', () => {
    const vwap = computeVwap([
      { price: 100, volume: 1 },
      { price: 200, volume: 3 },
    ])
    expect(vwap).toBeCloseTo(175, 10)
  })

  it('returns null when there is no usable volume', () => {
    expect(computeVwap([])).toBeNull()
    expect(computeVwap([{ price: 100, volume: 0 }])).toBeNull()
    expect(computeVwap([{ price: 100, volume: -5 }])).toBeNull()
    expect(computeVwap([{ price: Number.NaN, volume: 5 }])).toBeNull()
  })

  it('ignores observations outside the trailing window but keeps untimestamped ones', () => {
    const end = T0 + 24 * 60 * MINUTE
    const vwap = computeVwap(
      [
        { price: 1, volume: 100, timestamp: T0 - MINUTE },
        { price: 100, volume: 1, timestamp: end - MINUTE },
        { price: 300, volume: 1 }, // untimestamped, always included
        { price: 999, volume: 100, timestamp: end + MINUTE },
      ],
      TWAP_WINDOWS_MS['24h'],
      end,
    )
    expect(vwap).toBeCloseTo(200, 10)
  })
})

describe('computePriceAverages', () => {
  it('computes all TWAP windows and leaves VWAP null without volume', () => {
    const history = [entry(T0, 100), entry(T0 + 2 * MINUTE, 200)]
    const averages = computePriceAverages(history, { endTimestamp: T0 + 5 * MINUTE })
    // Only 5m of history exists, so every window normalises over that covered span.
    expect(averages.twap5m).toBeCloseTo(160, 10)
    expect(averages.twap1h).toBeCloseTo(160, 10)
    expect(averages.twap24h).toBeCloseTo(160, 10)
    expect(averages.vwap).toBeNull()
    expect(averages.vwapSource).toBeNull()
  })

  it('distinguishes 5m / 1h / 24h windows when history covers them', () => {
    const history = [
      entry(T0, 100),
      entry(T0 + 2 * MINUTE, 200),
      entry(T0 + 55 * MINUTE, 300),
      entry(T0 + 60 * MINUTE, 400),
    ]
    const averages = computePriceAverages(history)
    // 5m window starts at T0+55m with 200 carried in, 300 from T0+55m to end.
    expect(averages.twap5m).toBeCloseTo(300, 10)
    // 1h window: 100*2 + 200*53 + 300*5 = 12300, over 60m.
    expect(averages.twap1h).toBeCloseTo(205, 10)
    expect(averages.twap24h).toBeCloseTo(205, 10)
  })

  it('prefers volume on history entries over external volume observations', () => {
    const history = [entry(T0, 100, 1), entry(T0 + MINUTE, 300, 3)]
    const averages = computePriceAverages(history, {
      volumeObservations: [{ price: 999, volume: 10, timestamp: T0 + MINUTE }],
    })
    expect(averages.vwap).toBeCloseTo(250, 10)
    expect(averages.vwapSource).toBe('history')
  })

  it('falls back to SDEX volume observations when history has no volume', () => {
    const history = [entry(T0, 100), entry(T0 + MINUTE, 200)]
    const averages = computePriceAverages(history, {
      volumeObservations: [
        { price: 100, volume: 1, timestamp: T0 },
        { price: 200, volume: 3, timestamp: T0 + MINUTE },
      ],
    })
    expect(averages.vwap).toBeCloseTo(175, 10)
    expect(averages.vwapSource).toBe('sdex')
  })
})

describe('average export helpers', () => {
  it('returns TWAP/VWAP fields with null when unavailable', () => {
    expect(averagePriceExportFields([entry(T0, 100)], [])).toEqual({
      twap5m: 100,
      twap1h: 100,
      twap24h: 100,
      vwap: null,
    })
  })

  it('builds a single export row with ISO timestamp and consensus price', () => {
    const averages = computePriceAverages([entry(T0, 100, 2)])
    const row = averagePricesExportRow('BTC/USD', 101, averages, T0)
    expect(AVERAGE_PRICES_EXPORT_COLUMNS).toContain('twap24h')
    expect(row).toMatchObject({
      assetPair: 'BTC/USD',
      timestamp: new Date(T0).toISOString(),
      consensusPrice: 101,
      twap5m: 100,
      twap1h: 100,
      twap24h: 100,
      vwap: 100,
      vwapSource: 'history',
    })
  })
})
