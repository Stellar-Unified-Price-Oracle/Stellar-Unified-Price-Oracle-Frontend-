/**
 * User-registered SEP-40 contract IDs.
 *
 * Lets users register any SEP-40-compliant contract address per network
 * without code changes. The registry is persisted to `localStorage` via
 * `utils/storage.ts` so entries survive page reloads, and validated with
 * `StrKey.isValidContract` before storage to give clear errors up front.
 *
 * ## Comparison against consensus price
 *
 * `compareWithConsensus` runs a `lastprice` call on the user's contract and
 * returns a `PriceDivergence` record (the same shape used by the built-in
 * on-chain comparison UI), so the existing divergence display components work
 * without modification.
 */

import { StrKey } from '@stellar/stellar-sdk'
import type { PriceDivergence } from '../../types/onchain'
import type { OracleNetwork } from '../contractRegistry'
import { readJson, writeJson, STORAGE_KEYS } from '../../utils/storage'
import { getSep40Client } from './sep40Client'
import type { Sep40Asset, Sep40PriceResult } from './sep40Client'

// ---------------------------------------------------------------------------
// Error types
// ---------------------------------------------------------------------------

/** Thrown when a contract ID fails StrKey validation. */
export class InvalidSep40ContractIdError extends Error {
  readonly contractId: string
  constructor(contractId: string) {
    super(
      `"${contractId}" is not a valid Soroban contract address. ` +
        `A contract address starts with 'C' and is 56 characters (base32).`,
    )
    this.name = 'InvalidSep40ContractIdError'
    this.contractId = contractId
  }
}

/** Thrown when a lookup targets a contract ID that has not been registered. */
export class UnregisteredContractError extends Error {
  readonly network: OracleNetwork
  readonly contractId: string
  constructor(network: OracleNetwork, contractId: string) {
    super(`Contract "${contractId}" is not registered on ${network}.`)
    this.name = 'UnregisteredContractError'
    this.network = network
    this.contractId = contractId
  }
}

// ---------------------------------------------------------------------------
// Storage shape
// ---------------------------------------------------------------------------

/**
 * Per-network map of contractId → optional user-supplied label.
 * Persisted to `localStorage` under `STORAGE_KEYS.sep40UserContracts`.
 */
type UserContractStore = Partial<Record<OracleNetwork, Record<string, string>>>

function readStore(): UserContractStore {
  return readJson<UserContractStore>(STORAGE_KEYS.sep40UserContracts, {}, isUserContractStore)
}

function writeStore(store: UserContractStore): boolean {
  return writeJson(STORAGE_KEYS.sep40UserContracts, store)
}

function isUserContractStore(value: unknown): value is UserContractStore {
  if (value == null || typeof value !== 'object' || Array.isArray(value)) return false
  const obj = value as Record<string, unknown>
  const networks: OracleNetwork[] = ['mainnet', 'testnet', 'futurenet']
  for (const net of networks) {
    const entry = obj[net]
    if (entry === undefined) continue
    if (entry == null || typeof entry !== 'object' || Array.isArray(entry)) return false
    for (const [k, v] of Object.entries(entry as Record<string, unknown>)) {
      if (typeof k !== 'string' || typeof v !== 'string') return false
    }
  }
  return true
}

// ---------------------------------------------------------------------------
// Registry operations
// ---------------------------------------------------------------------------

/**
 * Registers a SEP-40 contract ID for a network.
 *
 * @param network - Which Stellar network the contract lives on.
 * @param contractId - Soroban contract address (`C…`).
 * @param label - Optional human-readable label (e.g. "My Reflector fork").
 * @throws {InvalidSep40ContractIdError} if `contractId` fails StrKey validation.
 * @returns `true` when the entry was saved; `false` when localStorage is unavailable.
 */
export function registerUserContract(
  network: OracleNetwork,
  contractId: string,
  label = '',
): boolean {
  if (!StrKey.isValidContract(contractId)) {
    throw new InvalidSep40ContractIdError(contractId)
  }
  const store = readStore()
  const networkMap = store[network] ?? {}
  networkMap[contractId] = label
  store[network] = networkMap
  return writeStore(store)
}

/**
 * Removes a registered contract.
 * Silently succeeds if the contract was never registered.
 *
 * @returns `true` when the updated store was saved; `false` on a storage failure.
 */
export function unregisterUserContract(network: OracleNetwork, contractId: string): boolean {
  const store = readStore()
  const networkMap = store[network]
  if (!networkMap) return true
  delete networkMap[contractId]
  store[network] = networkMap
  return writeStore(store)
}

/**
 * Returns all registered contract IDs for a network, in registration order.
 */
export function listUserContracts(network: OracleNetwork): Array<{ contractId: string; label: string }> {
  const store = readStore()
  const networkMap = store[network] ?? {}
  return Object.entries(networkMap).map(([contractId, label]) => ({ contractId, label }))
}

/**
 * Returns `true` if `contractId` is registered on `network`.
 */
export function isUserContractRegistered(network: OracleNetwork, contractId: string): boolean {
  const store = readStore()
  return contractId in (store[network] ?? {})
}

/**
 * Returns the user-supplied label for `contractId`, or `null` when not registered.
 */
export function getUserContractLabel(network: OracleNetwork, contractId: string): string | null {
  const store = readStore()
  const networkMap = store[network]
  if (!networkMap || !(contractId in networkMap)) return null
  return networkMap[contractId]
}

/** Removes every registered contract on every network. */
export function clearAllUserContracts(): boolean {
  return writeStore({})
}

// ---------------------------------------------------------------------------
// Consensus comparison
// ---------------------------------------------------------------------------

/**
 * Reads `lastprice` from a user-registered SEP-40 contract and compares it
 * against the supplied `consensusPrice`, returning a `PriceDivergence` record.
 *
 * The divergence shape matches what the built-in on-chain comparison UI
 * renders, so no additional components are needed.
 *
 * @param network - Which network to query.
 * @param contractId - Registered SEP-40 contract address.
 * @param asset - Asset descriptor (e.g. `{ type: 'Other', symbol: 'XLM' }`).
 * @param consensusPrice - The off-chain aggregated price to compare against.
 * @param divergenceThresholdPct - Percentage delta at which status escalates to `'warning'`.
 * @param breachThresholdPct - Percentage delta at which status escalates to `'breached'`.
 * @param sorobanUrl - Optional RPC URL override.
 * @throws {UnregisteredContractError} if `contractId` is not in the registry.
 * @throws {Sep40NotFoundError} if the contract returns no price for the asset.
 * @throws {Sep40SimulationError} if the RPC simulation fails.
 */
export async function compareWithConsensus(
  network: OracleNetwork,
  contractId: string,
  asset: Sep40Asset,
  consensusPrice: number,
  divergenceThresholdPct = 1,
  breachThresholdPct = 5,
  sorobanUrl?: string,
): Promise<{ onChain: Sep40PriceResult; divergence: PriceDivergence }> {
  if (!isUserContractRegistered(network, contractId)) {
    throw new UnregisteredContractError(network, contractId)
  }

  const client = getSep40Client({ network, sorobanUrl })
  const onChain = await client.lastprice(contractId, asset)

  const absoluteDelta = consensusPrice - onChain.price
  const percentageDelta = onChain.price !== 0 ? (absoluteDelta / onChain.price) * 100 : 0
  const absPercent = Math.abs(percentageDelta)

  const status =
    absPercent >= breachThresholdPct
      ? 'breached'
      : absPercent >= divergenceThresholdPct
        ? 'warning'
        : 'in-sync'

  const divergence: PriceDivergence = {
    offChainPrice: consensusPrice,
    onChainPrice: onChain.price,
    absoluteDelta,
    percentageDelta,
    status,
  }

  return { onChain, divergence }
}
