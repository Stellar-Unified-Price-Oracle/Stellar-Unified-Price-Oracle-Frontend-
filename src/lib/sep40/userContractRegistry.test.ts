/**
 * Tests for the user-registered SEP-40 contract registry.
 *
 * localStorage is backed by an in-memory store (see src/test/setup.ts).
 * Each test clears the registry to avoid cross-test contamination.
 */

import { describe, it, expect, beforeEach, vi } from 'vitest'
import {
  registerUserContract,
  unregisterUserContract,
  listUserContracts,
  isUserContractRegistered,
  getUserContractLabel,
  clearAllUserContracts,
  compareWithConsensus,
  InvalidSep40ContractIdError,
  UnregisteredContractError,
} from './userContractRegistry'
import { Sep40NotFoundError, Sep40SimulationError } from './sep40Client'

// Valid Soroban contract addresses (C + 55 base32 chars)
const CONTRACT_A = 'CA7FLK2OZGSPYFBYXDWCNMSWG7GRZSYDN4OASS4VJXGW3SX3G3GZASP6'
const CONTRACT_B = 'CCIIMAO7NGSL7YPKWVGO3QCNFPKMC4JP6BYQRSCOPRQKGQMVZHR5OZ7N'

// ---------------------------------------------------------------------------
// Mock Sep40Client so compareWithConsensus never hits the network
// ---------------------------------------------------------------------------

let mockLastprice: (() => Promise<unknown>) | null = null

vi.mock('./sep40Client', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./sep40Client')>()

  class MockSep40Client {
    async lastprice() {
      if (mockLastprice) return mockLastprice()
      return { contractId: CONTRACT_A, decimals: 7, price: 1.5, timestampMs: 1_700_000_000_000 }
    }
    async decimals() { return 7 }
    async resolution() { return 300 }
    async prices() { return [] }
  }

  return {
    ...actual,
    getSep40Client: () => new MockSep40Client(),
  }
})

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

beforeEach(() => {
  clearAllUserContracts()
  mockLastprice = null
})

describe('registerUserContract()', () => {
  it('stores a valid contract and makes it retrievable', () => {
    registerUserContract('testnet', CONTRACT_A, 'My Oracle')
    expect(isUserContractRegistered('testnet', CONTRACT_A)).toBe(true)
  })

  it('stores an empty label when none is provided', () => {
    registerUserContract('testnet', CONTRACT_A)
    expect(getUserContractLabel('testnet', CONTRACT_A)).toBe('')
  })

  it('stores the label correctly', () => {
    registerUserContract('testnet', CONTRACT_A, 'XLM Feed')
    expect(getUserContractLabel('testnet', CONTRACT_A)).toBe('XLM Feed')
  })

  it('throws InvalidSep40ContractIdError for a bad address', () => {
    expect(() => registerUserContract('testnet', 'NOT_A_CONTRACT')).toThrow(
      InvalidSep40ContractIdError,
    )
  })

  it('throws InvalidSep40ContractIdError for an empty string', () => {
    expect(() => registerUserContract('testnet', '')).toThrow(InvalidSep40ContractIdError)
  })

  it('stores contracts independently per network', () => {
    registerUserContract('testnet', CONTRACT_A, 'testnet-oracle')
    registerUserContract('mainnet', CONTRACT_A, 'mainnet-oracle')
    expect(getUserContractLabel('testnet', CONTRACT_A)).toBe('testnet-oracle')
    expect(getUserContractLabel('mainnet', CONTRACT_A)).toBe('mainnet-oracle')
  })

  it('allows overwriting the label of an existing entry', () => {
    registerUserContract('testnet', CONTRACT_A, 'old label')
    registerUserContract('testnet', CONTRACT_A, 'new label')
    expect(getUserContractLabel('testnet', CONTRACT_A)).toBe('new label')
  })
})

describe('unregisterUserContract()', () => {
  it('removes a registered contract', () => {
    registerUserContract('testnet', CONTRACT_A)
    unregisterUserContract('testnet', CONTRACT_A)
    expect(isUserContractRegistered('testnet', CONTRACT_A)).toBe(false)
  })

  it('succeeds silently when the contract was never registered', () => {
    expect(() => unregisterUserContract('testnet', CONTRACT_A)).not.toThrow()
  })

  it('does not affect contracts on other networks', () => {
    registerUserContract('testnet', CONTRACT_A)
    registerUserContract('mainnet', CONTRACT_A)
    unregisterUserContract('testnet', CONTRACT_A)
    expect(isUserContractRegistered('testnet', CONTRACT_A)).toBe(false)
    expect(isUserContractRegistered('mainnet', CONTRACT_A)).toBe(true)
  })
})

describe('listUserContracts()', () => {
  it('returns an empty array when nothing is registered', () => {
    expect(listUserContracts('testnet')).toEqual([])
  })

  it('returns all registered entries', () => {
    registerUserContract('testnet', CONTRACT_A, 'First')
    registerUserContract('testnet', CONTRACT_B, 'Second')
    const result = listUserContracts('testnet')
    expect(result).toHaveLength(2)
    expect(result).toContainEqual({ contractId: CONTRACT_A, label: 'First' })
    expect(result).toContainEqual({ contractId: CONTRACT_B, label: 'Second' })
  })

  it('only returns contracts for the requested network', () => {
    registerUserContract('testnet', CONTRACT_A)
    registerUserContract('mainnet', CONTRACT_B)
    expect(listUserContracts('testnet')).toHaveLength(1)
    expect(listUserContracts('mainnet')).toHaveLength(1)
    expect(listUserContracts('futurenet')).toHaveLength(0)
  })
})

describe('getUserContractLabel()', () => {
  it('returns null when the contract is not registered', () => {
    expect(getUserContractLabel('testnet', CONTRACT_A)).toBeNull()
  })
})

describe('clearAllUserContracts()', () => {
  it('removes all entries on all networks', () => {
    registerUserContract('testnet', CONTRACT_A)
    registerUserContract('mainnet', CONTRACT_B)
    clearAllUserContracts()
    expect(listUserContracts('testnet')).toHaveLength(0)
    expect(listUserContracts('mainnet')).toHaveLength(0)
  })
})

describe('compareWithConsensus()', () => {
  const asset = { type: 'Other' as const, symbol: 'XLM' }

  it('throws UnregisteredContractError when the contract is not in the registry', async () => {
    await expect(
      compareWithConsensus('testnet', CONTRACT_A, asset, 1.5),
    ).rejects.toThrow(UnregisteredContractError)
  })

  it('returns in-sync divergence when prices match', async () => {
    registerUserContract('testnet', CONTRACT_A)
    mockLastprice = async () => ({
      contractId: CONTRACT_A,
      decimals: 7,
      price: 1.5,
      timestampMs: 1_700_000_000_000,
    })

    const { divergence } = await compareWithConsensus('testnet', CONTRACT_A, asset, 1.5)
    expect(divergence.status).toBe('in-sync')
    expect(divergence.absoluteDelta).toBeCloseTo(0, 10)
    expect(divergence.percentageDelta).toBeCloseTo(0, 10)
  })

  it('returns warning status when divergence exceeds the warning threshold', async () => {
    registerUserContract('testnet', CONTRACT_A)
    // consensus: 1.52, on-chain: 1.50 → delta = 0.02, percent ≈ 1.33 %
    mockLastprice = async () => ({
      contractId: CONTRACT_A,
      decimals: 7,
      price: 1.5,
      timestampMs: 1_700_000_000_000,
    })

    const { divergence } = await compareWithConsensus('testnet', CONTRACT_A, asset, 1.52, 1, 5)
    expect(divergence.status).toBe('warning')
    expect(divergence.offChainPrice).toBe(1.52)
    expect(divergence.onChainPrice).toBe(1.5)
    expect(divergence.absoluteDelta).toBeCloseTo(0.02, 10)
  })

  it('returns breached status when divergence exceeds the breach threshold', async () => {
    registerUserContract('testnet', CONTRACT_A)
    // consensus: 1.6, on-chain: 1.5 → delta = 0.1, percent ≈ 6.67 %
    mockLastprice = async () => ({
      contractId: CONTRACT_A,
      decimals: 7,
      price: 1.5,
      timestampMs: 1_700_000_000_000,
    })

    const { divergence } = await compareWithConsensus('testnet', CONTRACT_A, asset, 1.6, 1, 5)
    expect(divergence.status).toBe('breached')
  })

  it('returns the onChain Sep40PriceResult alongside the divergence', async () => {
    registerUserContract('testnet', CONTRACT_A, 'My Feed')
    const onChainData = {
      contractId: CONTRACT_A,
      decimals: 7,
      price: 1.5,
      timestampMs: 1_700_000_000_000,
    }
    mockLastprice = async () => onChainData

    const { onChain } = await compareWithConsensus('testnet', CONTRACT_A, asset, 1.5)
    expect(onChain).toEqual(onChainData)
  })

  it('propagates Sep40NotFoundError from the client', async () => {
    registerUserContract('testnet', CONTRACT_A)
    mockLastprice = async () => {
      throw new Sep40NotFoundError(CONTRACT_A, asset)
    }

    await expect(
      compareWithConsensus('testnet', CONTRACT_A, asset, 1.5),
    ).rejects.toThrow(Sep40NotFoundError)
  })

  it('propagates Sep40SimulationError from the client', async () => {
    registerUserContract('testnet', CONTRACT_A)
    mockLastprice = async () => {
      throw new Sep40SimulationError(CONTRACT_A, new Error('RPC timeout'))
    }

    await expect(
      compareWithConsensus('testnet', CONTRACT_A, asset, 1.5),
    ).rejects.toThrow(Sep40SimulationError)
  })

  it('handles on-chain price of zero without dividing by zero', async () => {
    registerUserContract('testnet', CONTRACT_A)
    mockLastprice = async () => ({
      contractId: CONTRACT_A,
      decimals: 7,
      price: 0,
      timestampMs: 1_700_000_000_000,
    })

    const { divergence } = await compareWithConsensus('testnet', CONTRACT_A, asset, 1.5)
    expect(Number.isFinite(divergence.percentageDelta)).toBe(true)
    expect(divergence.percentageDelta).toBe(0)
  })
})
