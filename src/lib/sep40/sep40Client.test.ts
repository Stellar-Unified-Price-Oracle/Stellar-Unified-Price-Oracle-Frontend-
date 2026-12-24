/**
 * Tests for the SEP-40 generic price-feed client.
 *
 * The Soroban RPC server is never called in unit tests — SorobanRpc.Server and
 * TransactionBuilder are mocked at the module boundary. Each test configures
 * what `simulateTransaction` returns and asserts the decoded output.
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { nativeToScVal, xdr } from '@stellar/stellar-sdk'
import {
  Sep40Client,
  getSep40Client,
  _resetSep40ClientsForTests,
  encodeAsset,
  InvalidContractIdError,
  Sep40NotFoundError,
  Sep40SimulationError,
  type Sep40Asset,
} from './sep40Client'

// ---------------------------------------------------------------------------
// Known-valid testnet contract address (passes StrKey.isValidContract)
// ---------------------------------------------------------------------------
const VALID_CONTRACT = 'CA7FLK2OZGSPYFBYXDWCNMSWG7GRZSYDN4OASS4VJXGW3SX3G3GZASP6'

// ---------------------------------------------------------------------------
// SorobanRpc.Server + TransactionBuilder mock
// ---------------------------------------------------------------------------

let mockSimulateResult: unknown = null
let mockSimulateThrow: unknown = null

vi.mock('@stellar/stellar-sdk', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@stellar/stellar-sdk')>()

  // Minimal stub account that satisfies TransactionBuilder's type contract.
  const stubAccount = {
    accountId: () => 'GAAZI4TCR3TY5OJHCTJC2A4QSY6CJWJH5IAJTGKIN2ER7LBNVKOCCWN',
    sequenceNumber: () => '0',
    incrementSequenceNumber: () => { /* noop */ },
  }

  class MockSorobanRpcServer {
    async getAccount() {
      return stubAccount
    }
    async simulateTransaction() {
      if (mockSimulateThrow !== null) throw mockSimulateThrow
      return mockSimulateResult
    }
  }

  /**
   * Mock TransactionBuilder: skip the real Stellar transaction construction
   * entirely (which requires a valid on-chain account and StrKey decoding) and
   * return a minimal object whose only job is to be passed to simulateTransaction.
   */
  class MockTransactionBuilder {
    addOperation() { return this }
    setTimeout() { return this }
    build() { return { toXDR: () => '' } }
  }

  // Build the Api overrides separately — actual.rpc.Api may be a
  // namespace object that hasn't been assigned yet when this factory runs.
  const actualRpcApi = actual.rpc?.Api ?? {}
  const MockApi = {
    ...actualRpcApi,
    isSimulationError: (r: unknown) =>
      r != null && typeof r === 'object' && 'error' in (r as object),
    isSimulationRestore: (r: unknown) =>
      r != null && typeof r === 'object' && 'restorePreamble' in (r as object),
  }

  return {
    ...actual,
    TransactionBuilder: MockTransactionBuilder,
    rpc: {
      ...(actual.rpc ?? {}),
      Server: MockSorobanRpcServer,
      Api: MockApi,
    },
  }
})

// ---------------------------------------------------------------------------
// Helpers that build mock simulation responses
// ---------------------------------------------------------------------------

/** Builds a minimal success response from simulateTransaction. */
function successResponse(retval: xdr.ScVal): unknown {
  return { result: { retval } }
}

/** Builds an error response from simulateTransaction. */
function errorResponse(msg: string): unknown {
  return { error: msg }
}

/** Encodes a u32 ScVal (used for decimals / resolution). */
function u32Val(n: number): xdr.ScVal {
  return nativeToScVal(n, { type: 'u32' })
}

/** Encodes a SEP-40 PriceData struct as `nativeToScVal` would produce it
 * from `{ price: bigint, timestamp: bigint }`.
 */
function priceDataVal(price: bigint, timestampSeconds: bigint): xdr.ScVal {
  return nativeToScVal({ price, timestamp: timestampSeconds })
}

/** Encodes an `Option<PriceData>` as `Some(priceData)`. */
function somePriceVal(price: bigint, ts: bigint): xdr.ScVal {
  return priceDataVal(price, ts)
}

/** Encodes an `Option<PriceData>` as `None` (Soroban void). */
function noneVal(): xdr.ScVal {
  return xdr.ScVal.scvVoid()
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe('Sep40Client', () => {
  let client: Sep40Client

  beforeEach(() => {
    mockSimulateResult = null
    mockSimulateThrow = null
    _resetSep40ClientsForTests()
    client = new Sep40Client({ network: 'testnet' })
  })

  afterEach(() => {
    _resetSep40ClientsForTests()
  })

  // ---- decimals -----------------------------------------------------------

  describe('decimals()', () => {
    it('returns the u32 value returned by the contract', async () => {
      mockSimulateResult = successResponse(u32Val(7))
      const result = await client.decimals(VALID_CONTRACT)
      expect(result).toBe(7)
    })

    it('throws InvalidContractIdError for a bad contract ID', async () => {
      await expect(client.decimals('NOT_A_CONTRACT')).rejects.toThrow(InvalidContractIdError)
    })

    it('throws Sep40SimulationError when the RPC call throws', async () => {
      mockSimulateThrow = new Error('network error')
      await expect(client.decimals(VALID_CONTRACT)).rejects.toThrow(Sep40SimulationError)
    })

    it('throws Sep40SimulationError when the response is an error result', async () => {
      mockSimulateResult = errorResponse('contract trapped')
      await expect(client.decimals(VALID_CONTRACT)).rejects.toThrow(Sep40SimulationError)
    })

    it('throws Sep40SimulationError when the response has no result field', async () => {
      mockSimulateResult = {}
      await expect(client.decimals(VALID_CONTRACT)).rejects.toThrow(Sep40SimulationError)
    })
  })

  // ---- resolution ---------------------------------------------------------

  describe('resolution()', () => {
    it('returns the resolution period in seconds', async () => {
      mockSimulateResult = successResponse(u32Val(300))
      const result = await client.resolution(VALID_CONTRACT)
      expect(result).toBe(300)
    })
  })

  // ---- lastprice ----------------------------------------------------------

  describe('lastprice()', () => {
    const asset: Sep40Asset = { type: 'Other', symbol: 'XLM' }

    it('divides the raw price by 10^decimals and converts timestamp to ms', async () => {
      // First call → decimals (7), second call → lastprice
      let callCount = 0
      const server = (client as unknown as { server: { simulateTransaction: () => unknown } }).server
      const original = server.simulateTransaction.bind(server)
      server.simulateTransaction = async function () {
        callCount++
        if (callCount === 1) return successResponse(u32Val(7))
        return successResponse(somePriceVal(12_345_678n, 1_700_000_000n))
      }

      const result = await client.lastprice(VALID_CONTRACT, asset)
      expect(result.decimals).toBe(7)
      expect(result.price).toBeCloseTo(1.2345678, 7)
      expect(result.timestampMs).toBe(1_700_000_000_000)
      expect(result.contractId).toBe(VALID_CONTRACT)

      server.simulateTransaction = original
    })

    it('throws Sep40NotFoundError when the contract returns None (void)', async () => {
      let callCount = 0
      const server = (client as unknown as { server: { simulateTransaction: () => unknown } }).server
      const original = server.simulateTransaction.bind(server)
      server.simulateTransaction = async function () {
        callCount++
        if (callCount === 1) return successResponse(u32Val(7))
        return successResponse(noneVal())
      }
      await expect(client.lastprice(VALID_CONTRACT, asset)).rejects.toThrow(Sep40NotFoundError)
      server.simulateTransaction = original
    })

    it('throws InvalidContractIdError for a bad contract ID', async () => {
      await expect(client.lastprice('BAD', asset)).rejects.toThrow(InvalidContractIdError)
    })
  })

  // ---- prices -------------------------------------------------------------

  describe('prices()', () => {
    const asset: Sep40Asset = { type: 'Other', symbol: 'XLM' }

    it('returns a list of history entries, oldest first', async () => {
      let callCount = 0
      const server = (client as unknown as { server: { simulateTransaction: () => unknown } }).server
      const original = server.simulateTransaction.bind(server)
      server.simulateTransaction = async function () {
        callCount++
        if (callCount === 1) return successResponse(u32Val(7))
        const entries = nativeToScVal([
          { price: 10_000_000n, timestamp: 1_699_000_000n },
          { price: 12_000_000n, timestamp: 1_700_000_000n },
        ])
        return successResponse(entries)
      }

      const result = await client.prices(VALID_CONTRACT, asset, 2)
      expect(result).toHaveLength(2)
      expect(result[0].price).toBeCloseTo(1.0, 7)
      expect(result[0].timestampMs).toBe(1_699_000_000_000)
      expect(result[1].price).toBeCloseTo(1.2, 7)
      expect(result[1].timestampMs).toBe(1_700_000_000_000)

      server.simulateTransaction = original
    })

    it('throws Sep40NotFoundError when the contract returns None', async () => {
      let callCount = 0
      const server = (client as unknown as { server: { simulateTransaction: () => unknown } }).server
      const original = server.simulateTransaction.bind(server)
      server.simulateTransaction = async function () {
        callCount++
        if (callCount === 1) return successResponse(u32Val(7))
        return successResponse(noneVal())
      }
      await expect(client.prices(VALID_CONTRACT, asset, 5)).rejects.toThrow(Sep40NotFoundError)
      server.simulateTransaction = original
    })
  })
})

// ---------------------------------------------------------------------------
// encodeAsset
// ---------------------------------------------------------------------------

describe('encodeAsset()', () => {
  it('encodes an Other asset without throwing', () => {
    const asset: Sep40Asset = { type: 'Other', symbol: 'XLM' }
    expect(() => encodeAsset(asset)).not.toThrow()
  })

  it('encodes a Stellar asset without throwing', () => {
    const asset: Sep40Asset = {
      type: 'Stellar',
      address: VALID_CONTRACT,
    }
    expect(() => encodeAsset(asset)).not.toThrow()
  })
})

// ---------------------------------------------------------------------------
// getSep40Client singleton
// ---------------------------------------------------------------------------

describe('getSep40Client()', () => {
  beforeEach(() => _resetSep40ClientsForTests())
  afterEach(() => _resetSep40ClientsForTests())

  it('returns the same instance for the same network', () => {
    const a = getSep40Client({ network: 'testnet' })
    const b = getSep40Client({ network: 'testnet' })
    expect(a).toBe(b)
  })

  it('returns different instances for different networks', () => {
    const a = getSep40Client({ network: 'testnet' })
    const b = getSep40Client({ network: 'mainnet' })
    expect(a).not.toBe(b)
  })

  it('returns different instances for different sorobanUrls', () => {
    const a = getSep40Client({ network: 'testnet', sorobanUrl: 'https://rpc1.example.com' })
    const b = getSep40Client({ network: 'testnet', sorobanUrl: 'https://rpc2.example.com' })
    expect(a).not.toBe(b)
  })
})
