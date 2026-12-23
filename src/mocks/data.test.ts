import { describe, expect, it } from 'vitest'
import { mockPriceData } from './data'

describe('mockPriceData', () => {
  it('includes DIA in the default XLM/USD aggregate', () => {
    expect(mockPriceData('XLM/USD').sources).toContain('dia')
  })
})
