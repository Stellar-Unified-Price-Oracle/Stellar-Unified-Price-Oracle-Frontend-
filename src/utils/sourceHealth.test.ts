import { describe, expect, it } from 'vitest'
import type { PriceData } from '../types'
import { deriveSourceHealths } from './sourceHealth'

describe('deriveSourceHealths', () => {
  it('includes DIA and marks it healthy when it contributes to a price', () => {
    const prices: PriceData[] = [
      { assetPair: 'XLM/USD', price: 0.12, timestamp: 900, confidence: 0.95, sources: ['dia'] },
    ]

    expect(deriveSourceHealths(prices, 1_000).find(({ source }) => source === 'dia')).toEqual({
      source: 'dia',
      status: 'healthy',
      lastUpdate: 900,
      latency: 100,
    })
  })
})
