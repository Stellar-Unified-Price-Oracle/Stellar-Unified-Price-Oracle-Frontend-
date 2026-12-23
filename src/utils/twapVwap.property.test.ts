import { describe, it, expect } from 'vitest'
import fc from 'fast-check'
import type { PriceHistoryEntry } from '../types'
import { TWAP_WINDOWS_MS, computeTwap, computeVwap, type VolumeObservation } from './twapVwap'

// Domain: real consensus prices span roughly 1e-8 to 1e12; timesteps are
// milliseconds. Constraining generators to this range keeps arithmetic in the
// regime the dashboard actually produces while still exercising wide magnitudes.
const positivePrices = fc
  .integer({ min: -8, max: 12 })
  .chain((exp) => fc.integer({ min: 1, max: 999_999 }).map((mantissa) => mantissa * 10 ** exp))

const positiveVolumes = fc.double({ min: 1e-3, max: 1e9, noNaN: true })
const timestampStep = fc.integer({ min: 1, max: 60 * 60_000 })
const BASE_TIME = 1_700_000_000_000

/** Equality up to floating-point relative error — prices legitimately span 20 orders of magnitude. */
function expectCloseRelative(actual: number, expected: number, epsilon = 1e-9): void {
  const scale = Math.max(Math.abs(actual), Math.abs(expected), 1)
  expect(Math.abs(actual - expected)).toBeLessThanOrEqual(epsilon * scale)
}

/** Strictly increasing timestamps with bounded spacing, as in a live price feed. */
const sortedTimestamps = fc
  .array(timestampStep, { minLength: 1, maxLength: 24 })
  .map((steps) => steps.reduce<number[]>((acc, step) => [...acc, (acc[acc.length - 1] ?? BASE_TIME) + step], []))

const historyArb: fc.Arbitrary<PriceHistoryEntry[]> = fc
  .tuple(sortedTimestamps, fc.array(positivePrices, { minLength: 1, maxLength: 24 }))
  .map(([timestamps, prices]) =>
    timestamps.map((timestamp, i) => ({
      timestamp,
      price: prices[i % prices.length],
      confidence: 0.9,
      sources: ['chainlink'],
    })),
  )

const windowMsArb = fc.constantFrom(...Object.values(TWAP_WINDOWS_MS))

const volumeObservationsArb: fc.Arbitrary<VolumeObservation[]> = fc
  .array(fc.tuple(positivePrices, positiveVolumes), { minLength: 1, maxLength: 20 })
  .map((pairs) => pairs.map(([price, volume]) => ({ price, volume })))

describe('computeTwap properties', () => {
  it('TWAP of a constant series equals the constant for every window', () => {
    fc.assert(
      fc.property(positivePrices, sortedTimestamps, windowMsArb, (constant, timestamps, windowMs) => {
        const history: PriceHistoryEntry[] = timestamps.map((timestamp) => ({
          timestamp,
          price: constant,
          confidence: 1,
          sources: ['chainlink'],
        }))
        const end = timestamps[timestamps.length - 1]
        const twap = computeTwap(history, windowMs, end)
        expect(twap).not.toBeNull()
        expectCloseRelative(twap as number, constant)
      }),
    )
  })

  it('returns the single observation for a one-point series', () => {
    fc.assert(
      fc.property(positivePrices, timestampStep, windowMsArb, (price, step, windowMs) => {
        const timestamp = BASE_TIME + step
        const twap = computeTwap([{ timestamp, price, confidence: 1, sources: ['chainlink'] }], windowMs, timestamp)
        expectCloseRelative(twap as number, price)
      }),
    )
  })

  it('stays within the min and max of observed prices (step-hold never invents values)', () => {
    fc.assert(
      fc.property(historyArb, windowMsArb, (history, windowMs) => {
        const end = history[history.length - 1].timestamp
        const twap = computeTwap(history, windowMs, end) as number
        const eligible = history.filter((e) => e.timestamp <= end).map((e) => e.price)
        const low = Math.min(...eligible)
        const high = Math.max(...eligible)
        expect(twap + 1e-9 * Math.max(Math.abs(twap), 1)).toBeGreaterThanOrEqual(low)
        expect(twap - 1e-9 * Math.max(Math.abs(twap), 1)).toBeLessThanOrEqual(high)
      }),
    )
  })

  it('is invariant under input permutation', () => {
    fc.assert(
      fc.property(historyArb, windowMsArb, fc.integer({ min: 1, max: 2 ** 31 - 1 }), (history, windowMs, seed) => {
        const end = history[history.length - 1].timestamp
        const expected = computeTwap(history, windowMs, end) as number
        const shuffled = [...history]
        // Deterministic Fisher–Yates using a seeded LCG (no Math.random in properties).
        let state = seed
        const next = (n: number): number => {
          state = (Math.imul(state, 1664525) + 1013904223) >>> 0
          return state % n
        }
        for (let i = shuffled.length - 1; i > 0; i -= 1) {
          const j = next(i + 1)
          const tmp = shuffled[i]
          shuffled[i] = shuffled[j]
          shuffled[j] = tmp
        }
        expectCloseRelative(computeTwap(shuffled, windowMs, end) as number, expected)
      }),
    )
  })

  it('shifts by the same offset when every price is shifted (affine equivariance)', () => {
    fc.assert(
      fc.property(historyArb, windowMsArb, positivePrices, (history, windowMs, offset) => {
        const end = history[history.length - 1].timestamp
        const base = computeTwap(history, windowMs, end) as number
        const shifted = computeTwap(
          history.map((e) => ({ ...e, price: e.price + offset })),
          windowMs,
          end,
        ) as number
        expectCloseRelative(shifted, base + offset)
      }),
    )
  })
})

describe('computeVwap properties', () => {
  it('VWAP of a constant-price series equals the constant', () => {
    fc.assert(
      fc.property(positivePrices, volumeObservationsArb, (constant, observations) => {
        const vwap = computeVwap(observations.map((o) => ({ ...o, price: constant })))
        expectCloseRelative(vwap as number, constant)
      }),
    )
  })

  it('stays within the min and max of observation prices', () => {
    fc.assert(
      fc.property(volumeObservationsArb, (observations) => {
        const vwap = computeVwap(observations) as number
        const low = Math.min(...observations.map((o) => o.price))
        const high = Math.max(...observations.map((o) => o.price))
        expect(vwap + 1e-9 * Math.max(Math.abs(vwap), 1)).toBeGreaterThanOrEqual(low)
        expect(vwap - 1e-9 * Math.max(Math.abs(vwap), 1)).toBeLessThanOrEqual(high)
      }),
    )
  })

  it('is invariant under uniform volume scaling', () => {
    fc.assert(
      fc.property(volumeObservationsArb, positiveVolumes, (observations, factor) => {
        const base = computeVwap(observations) as number
        const scaled = computeVwap(observations.map((o) => ({ ...o, volume: o.volume * factor }))) as number
        expectCloseRelative(scaled, base)
      }),
    )
  })

  it('is invariant under splitting an observation into equal-price parts', () => {
    fc.assert(
      fc.property(volumeObservationsArb, fc.double({ min: 0.1, max: 0.9, noNaN: true }), (observations, share) => {
        const base = computeVwap(observations) as number
        const split = observations.flatMap((o) => [
          { price: o.price, volume: o.volume * share },
          { price: o.price, volume: o.volume * (1 - share) },
        ])
        expectCloseRelative(computeVwap(split) as number, base)
      }),
    )
  })
})
