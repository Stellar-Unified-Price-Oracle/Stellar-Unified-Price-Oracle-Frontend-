import { describe, expect, it } from 'vitest'
import { compareAmmToOracle } from '../services/ammPoolPrice'
import { pairToAmmPoolQuery, parseAmmPoolRecord } from './useAmmPoolPrice'

describe('useAmmPoolPrice helpers', () => {
  it('maps supported pairs to a Horizon pool query', () => {
    expect(pairToAmmPoolQuery('XLM/USD')).toEqual({
      base: 'native',
      counter: expect.stringMatching(/^USDC:G/),
    })
    // Both separators and lower case are accepted.
    expect(pairToAmmPoolQuery('xlm-usdc')).not.toBeNull()
    // Pairs without a known pool map to null, which renders the "no pool" state.
    expect(pairToAmmPoolQuery('BTC/USD')).toBeNull()
  })

  it('extracts reserves from a Horizon liquidity-pool record', () => {
    const reserves = parseAmmPoolRecord({
      id: 'pool-1',
      total_shares: '1000',
      reserves: [
        { amount: '1000000', asset: 'native' },
        { amount: '120000', asset: 'USDC:GA5Z' },
      ],
    })
    expect(reserves).toEqual({
      poolId: 'pool-1',
      assetA: 'XLM',
      assetB: 'USDC',
      reserveA: 1_000_000,
      reserveB: 120_000,
      totalShares: 1000,
    })
  })

  it('rejects records without two usable reserves', () => {
    expect(parseAmmPoolRecord({ id: 'pool-1', reserves: [{ amount: '1', asset: 'native' }] })).toBeNull()
    expect(
      parseAmmPoolRecord({
        id: 'pool-1',
        reserves: [
          { amount: '0', asset: 'native' },
          { amount: '5', asset: 'USDC:GA5Z' },
        ],
      }),
    ).toBeNull()
  })

  it('derives the AMM price and its deviation from the consensus price', () => {
    const reserves = parseAmmPoolRecord({
      id: 'pool-1',
      reserves: [
        { amount: '1000000', asset: 'native' },
        { amount: '120000', asset: 'USDC:GA5Z' },
      ],
    })
    if (!reserves) throw new Error('reserves expected')
    const comparison = compareAmmToOracle(reserves, 0.12)
    expect(comparison.ammPrice).toBeCloseTo(0.12, 8)
    expect(comparison.deviationBps).toBe(0)
    expect(comparison.isDivergent).toBe(false)
  })
})
