/**
 * SEP-40 generic price-feed client.
 *
 * SEP-40 defines a standard Soroban contract interface for on-chain price feeds.
 * Any compliant contract (Reflector, Band, or a user-deployed contract) can be
 * queried through this module without code changes — callers supply a contract ID
 * and an asset pair, and this module handles encoding, simulation, and decoding.
 *
 * ## SEP-40 entry points used here
 *
 * | Function     | Arguments            | Returns                       |
 * |--------------|----------------------|-------------------------------|
 * | `lastprice`  | asset: Asset         | Option<PriceData>             |
 * | `prices`     | asset: Asset, n: u32 | Option<Vec<PriceData>>        |
 * | `decimals`   | –                    | u32                           |
 * | `resolution` | –                    | u32                           |
 *
 * `PriceData` on-chain: `{ price: i128, timestamp: u64 }`.
 * `Asset` is either `{ Stellar(Address) }` or `{ Other(Symbol) }`.
 *
 * ## Simulation vs. transaction
 *
 * All reads use `simulateTransaction` (read-only, no ledger change, no fee).
 * The XDR encoding follows the pattern used by the Reflector contract and
 * confirmed against the SEP-40 spec.
 *
 * @see https://stellar.org/protocol/sep-40
 */

import {
  Contract,
  rpc,
  TransactionBuilder,
  Networks,
  nativeToScVal,
  scValToNative,
  xdr,
  Address,
  type TransactionSource,
} from '@stellar/stellar-sdk'
import type { OracleNetwork } from '../contractRegistry'

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

/**
 * On-chain price record as decoded from a SEP-40 `PriceData` struct.
 * `price` is the raw `i128` value from the contract — callers divide by
 * `10 ** decimals` to get the display-ready float.
 */
export interface Sep40PriceData {
  /** Raw scaled integer price (i128 decoded to bigint). */
  price: bigint
  /** Unix timestamp in seconds as published by the contract.
   *  `scValToNative` returns this as `bigint` when the contract encodes it as u64/i128.
   *  The SEP-40 on-chain field name is `timestamp`. */
  timestamp: number | bigint
}

/**
 * Decoded result of a `lastprice` or `prices` call, with the decimal scale
 * applied so the returned `price` is already the human-readable float.
 */
export interface Sep40PriceResult {
  /** Contract ID (`C…`) the data was read from. */
  contractId: string
  /** Number of decimal places used to scale the raw `i128` price. */
  decimals: number
  /** Display-ready price: `rawPrice / 10 ** decimals`. */
  price: number
  /** Unix timestamp in milliseconds (converted from the on-chain seconds value). */
  timestampMs: number
}

/**
 * A single entry in the history returned by `prices`.
 * Unlike `Sep40PriceResult` these are raw decoded entries — decimals have
 * already been applied.
 */
export interface Sep40HistoryEntry {
  price: number
  timestampMs: number
}

/** Asset representation accepted by SEP-40 contracts. */
export type Sep40Asset =
  | { type: 'Stellar'; address: string }   // classic Stellar asset via its contract address
  | { type: 'Other'; symbol: string }      // arbitrary symbol, e.g. "XLM", "BTC"

// ---------------------------------------------------------------------------
// Error types
// ---------------------------------------------------------------------------

/** Thrown when the supplied contract ID is not a valid Soroban contract address. */
export class InvalidContractIdError extends Error {
  readonly contractId: string
  constructor(contractId: string) {
    super(`Invalid SEP-40 contract ID: "${contractId}". Must be a valid Soroban StrKey (C…).`)
    this.name = 'InvalidContractIdError'
    this.contractId = contractId
  }
}

/** Thrown when the contract returns no data for the requested asset/record. */
export class Sep40NotFoundError extends Error {
  readonly contractId: string
  readonly asset: Sep40Asset
  constructor(contractId: string, asset: Sep40Asset) {
    const label = asset.type === 'Other' ? asset.symbol : asset.address
    super(`SEP-40 contract ${contractId} returned no price for asset "${label}".`)
    this.name = 'Sep40NotFoundError'
    this.contractId = contractId
    this.asset = asset
  }
}

/**
 * Thrown when the Soroban RPC simulation fails or returns an error result
 * (e.g. contract trap, insufficient budget). Wraps the underlying cause so
 * callers can inspect `cause.message` for a more specific diagnosis.
 */
export class Sep40SimulationError extends Error {
  readonly contractId: string
  readonly cause: unknown
  constructor(contractId: string, cause: unknown) {
    super(
      `SEP-40 simulation failed for contract ${contractId}: ` +
        (cause instanceof Error ? cause.message : String(cause)),
    )
    this.name = 'Sep40SimulationError'
    this.contractId = contractId
    this.cause = cause
  }
}

// ---------------------------------------------------------------------------
// RPC endpoint defaults (mirrors src/lib/stellar/onChainClient.ts)
// ---------------------------------------------------------------------------

const DEFAULT_SOROBAN_URLS: Record<OracleNetwork, string> = {
  mainnet: 'https://soroban-rpc.mainnet.stellar.gateway.fm',
  testnet: 'https://soroban-testnet.stellar.org',
  futurenet: 'https://rpc-futurenet.stellar.org',
}

const NETWORK_PASSPHRASES: Record<OracleNetwork, string> = {
  mainnet: Networks.PUBLIC,
  testnet: Networks.TESTNET,
  futurenet: Networks.FUTURENET,
}

/** Dummy Stellar account used as the transaction source for read-only simulations. */
const SIMULATION_SOURCE_ACCOUNT = 'GAAZI4TCR3TY5OJHCTJC2A4QSY6CJWJH5IAJTGKIN2ER7LBNVKOCCWN'
/** Arbitrary base fee; never paid because all calls are simulated. */
const BASE_FEE = '100'

// ---------------------------------------------------------------------------
// SEP-40 client
// ---------------------------------------------------------------------------

export interface Sep40ClientOptions {
  network: OracleNetwork
  sorobanUrl?: string
}



/**
 * Lightweight read-only client for SEP-40 compliant oracle contracts.
 *
 * All reads go through `simulateTransaction` — no ledger writes, no fee.
 *
 * ```ts
 * const client = new Sep40Client({ network: 'testnet' })
 * const result = await client.lastprice(contractId, { type: 'Other', symbol: 'XLM' })
 * ```
 */
export class Sep40Client {
  private readonly server: rpc.Server
  private readonly passphrase: string

  constructor(options: Sep40ClientOptions) {
    const url = options.sorobanUrl ?? DEFAULT_SOROBAN_URLS[options.network]
    this.server = new rpc.Server(url, { allowHttp: false })
    this.passphrase = NETWORK_PASSPHRASES[options.network]
  }

  // -------------------------------------------------------------------------
  // Public API
  // -------------------------------------------------------------------------

  /**
   * Reads the latest price for `asset` from the SEP-40 contract at `contractId`.
   *
   * @throws {InvalidContractIdError} if `contractId` is not a valid contract address.
   * @throws {Sep40NotFoundError} if the contract returns `None` for this asset.
   * @throws {Sep40SimulationError} if the RPC simulation fails.
   */
  async lastprice(contractId: string, asset: Sep40Asset): Promise<Sep40PriceResult> {
    const decimalCount = await this.decimals(contractId)
    const raw = await this.simulate<Sep40PriceData | null>(
      contractId,
      'lastprice',
      [encodeAsset(asset)],
    )
    if (raw === null) throw new Sep40NotFoundError(contractId, asset)
    return decodePriceResult(contractId, raw, decimalCount)
  }

  /**
   * Reads the most recent `n` prices for `asset` from the SEP-40 contract.
   * Returns entries ordered oldest → newest.
   *
   * @throws {InvalidContractIdError} if `contractId` is not a valid contract address.
   * @throws {Sep40NotFoundError} if the contract returns `None` for this asset.
   * @throws {Sep40SimulationError} if the RPC simulation fails.
   */
  async prices(contractId: string, asset: Sep40Asset, n: number): Promise<Sep40HistoryEntry[]> {
    const decimalCount = await this.decimals(contractId)
    const entries = await this.simulate<Sep40PriceData[] | null>(
      contractId,
      'prices',
      [encodeAsset(asset), nativeToScVal(n, { type: 'u32' })],
    )
    if (entries === null) throw new Sep40NotFoundError(contractId, asset)
    const divisor = 10 ** decimalCount
    return entries.map((e) => ({
      price: Number(e.price) / divisor,
      timestampMs: (typeof e.timestamp === 'bigint' ? Number(e.timestamp) : e.timestamp) * 1_000,
    }))
  }

  /**
   * Returns the number of decimal places the contract uses to scale its `i128`
   * price values. For example, `7` means divide the raw price by `10_000_000`.
   *
   * @throws {InvalidContractIdError} if `contractId` is not a valid contract address.
   * @throws {Sep40SimulationError} if the RPC simulation fails.
   */
  async decimals(contractId: string): Promise<number> {
    const value = await this.simulate<number>(contractId, 'decimals', [])
    return value
  }

  /**
   * Returns the resolution of the contract in seconds: the minimum interval
   * between successive price publications.
   *
   * @throws {InvalidContractIdError} if `contractId` is not a valid contract address.
   * @throws {Sep40SimulationError} if the RPC simulation fails.
   */
  async resolution(contractId: string): Promise<number> {
    const value = await this.simulate<number>(contractId, 'resolution', [])
    return value
  }

  // -------------------------------------------------------------------------
  // Internal simulation helper
  // -------------------------------------------------------------------------

  /**
   * Builds a minimal transaction for `fn(...args)` on `contractId`, sends it
   * to the RPC server as a simulation request, and decodes the return value
   * via `scValToNative`.
   *
   * The source account is a dummy account; it must exist on-chain for the
   * simulation to succeed on most networks.
   */
  private async simulate<T>(
    contractId: string,
    fn: string,
    args: xdr.ScVal[],
  ): Promise<T> {
    validateContractId(contractId)
    const contract = new Contract(contractId)

    let account: TransactionSource
    try {
      account = await this.server.getAccount(SIMULATION_SOURCE_ACCOUNT)
    } catch {
      // The simulation source account may not exist on all networks. Fall
      // back to a minimal stub with sequence 0 so the transaction can still
      // be built. The simulation itself does not deduct a fee or modify state.
      account = {
        accountId: () => SIMULATION_SOURCE_ACCOUNT,
        sequenceNumber: () => '0',
        incrementSequenceNumber: () => { /* noop */ },
      }
    }

    const tx = new TransactionBuilder(
      account,
      { fee: BASE_FEE, networkPassphrase: this.passphrase },
    )
      .addOperation(contract.call(fn, ...args))
      .setTimeout(30)
      .build()

    let result: rpc.Api.SimulateTransactionResponse
    try {
      result = await this.server.simulateTransaction(tx)
    } catch (err) {
      throw new Sep40SimulationError(contractId, err)
    }

    if (rpc.Api.isSimulationError(result)) {
      throw new Sep40SimulationError(contractId, new Error(result.error))
    }

    if (rpc.Api.isSimulationRestore(result)) {
      // Restore responses indicate a contract footprint needs restoring.
      // For read-only use we cannot proceed — surface a clear error.
      throw new Sep40SimulationError(
        contractId,
        new Error('Contract ledger entry needs restoration (simulateTransaction returned restore result).'),
      )
    }

    const success = result as rpc.Api.SimulateTransactionSuccessResponse
    if (!success.result) {
      throw new Sep40SimulationError(contractId, new Error('simulateTransaction returned no result'))
    }

    try {
      return scValToNative(success.result.retval) as T
    } catch (err) {
      throw new Sep40SimulationError(contractId, err)
    }
  }
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/**
 * Encodes a {@link Sep40Asset} as the XDR `ScVal` expected by SEP-40 contracts.
 *
 * SEP-40 defines `Asset` as:
 * ```
 * enum Asset {
 *   Stellar(Address),
 *   Other(Symbol),
 * }
 * ```
 * which maps to a Soroban enum variant: a single-entry map whose key is the
 * variant name. `nativeToScVal` auto-detects plain objects as `scvMap`, which
 * is the correct encoding — no explicit `type` option is needed.
 */
export function encodeAsset(asset: Sep40Asset): xdr.ScVal {
  if (asset.type === 'Stellar') {
    return nativeToScVal({ Stellar: new Address(asset.address) })
  }
  // 'Other' variant: the value is a Soroban Symbol
  return nativeToScVal({ Other: asset.symbol })
}

function validateContractId(contractId: string): void {
  // StrKey contract addresses start with 'C' and are 56 chars (base32 encoding).
  if (!/^C[A-Z2-7]{55}$/.test(contractId)) {
    throw new InvalidContractIdError(contractId)
  }
}

function decodePriceResult(
  contractId: string,
  raw: Sep40PriceData,
  decimalCount: number,
): Sep40PriceResult {
  const divisor = 10 ** decimalCount
  // `raw.timestampSeconds` may come back as a bigint from scValToNative when
  // the contract encodes it as u64 / i128. Convert explicitly before multiplying.
  const tsSeconds = typeof raw.timestamp === 'bigint'
    ? Number(raw.timestamp)
    : raw.timestamp
  return {
    contractId,
    decimals: decimalCount,
    price: Number(raw.price) / divisor,
    timestampMs: tsSeconds * 1_000,
  }
}

// ---------------------------------------------------------------------------
// Module-level singleton (lazy, one per network)
// ---------------------------------------------------------------------------

const clients = new Map<string, Sep40Client>()

/**
 * Returns a shared `Sep40Client` for the given network, constructing one on
 * first access. Pass `sorobanUrl` to override the default RPC endpoint.
 */
export function getSep40Client(options: Sep40ClientOptions): Sep40Client {
  const key = `${options.network}:${options.sorobanUrl ?? ''}`
  if (!clients.has(key)) {
    clients.set(key, new Sep40Client(options))
  }
  return clients.get(key)!
}

/** @internal — resets the client singleton cache for tests. */
export function _resetSep40ClientsForTests(): void {
  clients.clear()
}
