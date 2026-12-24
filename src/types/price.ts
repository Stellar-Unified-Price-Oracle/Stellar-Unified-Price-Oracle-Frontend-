/**
 * Price-related types for the Stellar Unified Price Oracle.
 *
 * Required fields on {@link PriceData} must be present in API responses.
 * Optional fields are validated by the Zod schema in `src/api/schemas.ts`
 * (always in dev/test, sampled in production).
 */
import type { SourceName as RegisteredSourceName } from '../config/sourceRegistry'

/** Aggregated price snapshot for a single asset pair from all oracle sources. */
export interface PriceData {
  /** The asset pair (e.g. "BTC/USD", "XLM/USD"). */
  assetPair: string
  /** The aggregated price in the quote currency. */
  price: number
  /** Unix timestamp in milliseconds when the price was last updated. */
  timestamp: number
  /** Confidence score from 0.0 (none) to 1.0 (certain). */
  confidence: number
  /** List of oracle sources that contributed to this price. */
  sources: string[]
  /** Canonical units and output scale, when supplied by the API. */
  pairMetadata?: PairMetadata
  qualityFlags?: PriceQualityFlags
  /** Individual provider values, when included in the aggregate response. */
  sourcePrices?: Record<string, number>
  /** Decimal places used by each provider for the corresponding source price. */
  sourcePriceDecimals?: Record<string, number>
}

/** Canonical units and decimal scale used to interpret an asset pair's price. */
export interface PairMetadata {
  /** Unit of one base asset, e.g. an API-defined token amount. */
  baseUnit: string | null
  /** Unit in which the base asset price is quoted. */
  quoteUnit: string | null
  /** Number of decimal places in the canonical price scale. */
  priceScale: number | null
  /** API-reported canonical and observed provider symbols, when available. */
  feedSymbols?: Record<string, FeedSymbolMetadata>
}

export type FeedSymbolStatus = 'matched' | 'renamed' | 'unknown' | 'missing'

/** Provider symbol resolution against the canonical pair directory. */
export interface FeedSymbolMetadata {
  status: FeedSymbolStatus
  canonicalSymbol: string | null
  observedSymbol: string | null
}

// ---------------------------------------------------------------------------
// Aggregation breakdown (#459)
// ---------------------------------------------------------------------------

/**
 * Aggregation algorithm used to combine per-source prices into the final
 * aggregate. The oracle supports weighted mean, median, and outlier-excluded
 * weighted mean as documented in the Soroban oracle roadmap.
 */
export type AggregationMode = 'weighted_mean' | 'median' | 'outlier_excluded'

/** A single oracle source's contribution to the aggregated price. */
export interface SourceBreakdownItem {
  /** The oracle source identifier (e.g. 'chainlink'). */
  source: string
  /** The price reported by this source before aggregation. */
  price: number
  /**
   * Relative weight assigned to this source (0–1). All weights for a given
   * aggregation sum to 1.0.
   */
  weight: number
  /**
   * This source's weighted contribution to the final aggregate price
   * (`price * weight`).
   */
  contribution: number
  /**
   * Whether this source was excluded by the outlier-exclusion step when
   * `mode === 'outlier_excluded'`. Always `false` for other modes.
   */
  excluded: boolean
}

/**
 * Full aggregation breakdown for a single price snapshot: the per-source
 * items, the algorithm used, and its parameters.
 */
export interface AggregationBreakdown {
  /** The aggregated pair this breakdown belongs to. */
  assetPair: string
  /** The aggregation algorithm used. */
  mode: AggregationMode
  /**
   * Algorithm-specific parameters:
   * - `weighted_mean`: none (equal weights unless source count varies)
   * - `median`: none
   * - `outlier_excluded`: `{ zScoreThreshold: number }` — sources whose
   *   deviation from the mean exceeds this z-score are excluded.
   */
  params: Record<string, unknown>
  /** Per-source breakdown items, sorted descending by weight. */
  sources: SourceBreakdownItem[]
  /**
   * The final aggregate price, equal to the sum of all non-excluded
   * contributions (or the median, depending on `mode`).
   */
  aggregatePrice: number
}

/** Synchronisation state for a live price entry received via WebSocket. */
export type PriceSyncState = 'optimistic' | 'confirmed' | 'rollback' | 'synced'

/** A price entry enriched with its WebSocket synchronisation metadata. */
export interface LivePriceEntry {
  /** The price data. */
  data: PriceData
  /** Current sync state relative to the REST canonical source. */
  syncState: PriceSyncState
  /** Monotonically incrementing version used for flash animations. */
  flashVersion: number
}

// ---------------------------------------------------------------------------
// Move attribution types
// ---------------------------------------------------------------------------

/**
 * Price delta for a single oracle source on one WS tick.
 * `prevPrice` is `null` on the very first tick seen for that source.
 */
export interface SourceDelta {
  /** The oracle source identifier (e.g. "chainlink"). */
  source: string
  /** Source price on this tick (falls back to the aggregate when not reported). */
  price: number
  /** Whether `price` was explicitly reported for this source by the API. */
  priceIsObserved: boolean
  /** Source price on the previous tick, or `null` if this is the first observed tick. */
  prevPrice: number | null
  /** Absolute price change (price − prevPrice), or `null` on the first tick. */
  delta: number | null
  /** Percentage change, or `null` when prevPrice is null or zero. */
  deltaPercent: number | null
}

/**
 * Attribution record for a single WS price update tick.
 *
 * Bounded to {@link ATTRIBUTION_RING_BUFFER_SIZE} entries per asset pair inside
 * PriceContext — older entries are evicted when the buffer is full, so memory
 * footprint is O(pairs × ATTRIBUTION_RING_BUFFER_SIZE).
 */
export interface MoveAttribution {
  /** Asset pair this attribution record belongs to. */
  assetPair: string
  /** Unix timestamp (ms) of this tick. */
  timestamp: number
  /** Aggregate price for this tick. */
  price: number
  /** Confidence score reported by the API for this tick (0–1). */
  confidence: number
  /** Confidence score reported for the preceding tick, or `null` when unavailable. */
  previousConfidence: number | null
  /** Aggregate delta vs previous tick, or `null` on the first tick. */
  delta: number | null
  /** Aggregate delta as a percentage, or `null` when prevPrice is null or zero. */
  deltaPercent: number | null
  /** Per-source breakdown for this tick. */
  sources: SourceDelta[]
  /** The source(s) with the largest absolute delta — the "leader(s)" of this move. */
  leadingSources: string[]
}

/**
 * Maximum number of attribution records retained per asset pair in PriceContext.
 * At 50 entries × up to 4 pairs = 200 records in the worst case, well within
 * acceptable memory bounds (each record is ~300 bytes).
 */
export const ATTRIBUTION_RING_BUFFER_SIZE = 50

/** A single historical price data point. */
export interface PriceHistoryEntry {
  /** Price at this point in time. */
  price: number
  /** Unix timestamp in milliseconds. */
  timestamp: number
  /** Confidence score from 0.0 to 1.0. */
  confidence: number
  /** Oracle sources active at this point in time. */
  sources: string[]
  /**
   * Optional upstream contribution timestamps, keyed by oracle source.
   * The API must provide these; the frontend never substitutes the aggregate timestamp.
   */
  sourceTimestamps?: SourceTimestamp[]
  /**
   * #461 – Oracle sources that were excluded by the aggregator at this tick
   * (e.g. outlier rejection, confidence floor breach).
   * Present only when the API includes exclusion metadata.
   */
  excludedSources?: ExcludedSourceTick[]
  /** Optional upstream quality classifications; absence means unreported, not false. */
  qualityFlags?: PriceQualityFlags
  /**
   * Optional traded volume in base-asset units at this point in time, supplied
   * by the API when available. Used to compute VWAP; absence means volume is
   * unreported, not zero.
   */
  volume?: number
}

/** Quality classification flags for an aggregate price tick. */
export interface PriceQualityFlags {
  synthetic?: boolean
  stale?: boolean
  imputed?: boolean
}

/** Timestamp at which an oracle source contributed to the aggregate. */
export interface SourceTimestamp {
  source: string
  /** Unix timestamp in milliseconds. */
  timestamp: number
}

/** #461 – A single excluded source tick with its raw value and reason. */
export interface ExcludedSourceTick {
  /** Oracle source identifier (e.g. 'chainlink'). */
  source: string
  /** The raw price the source reported before exclusion. */
  reportedPrice: number
  /** Human-readable reason for exclusion. */
  reason: string
}

/** Paginated price history response for a single asset pair. */
export interface PriceHistoryResponse {
  /** The asset pair this history belongs to. */
  pair: string
  /** Ordered list of historical price entries (oldest first). */
  history: PriceHistoryEntry[]
}

/** Known oracle source identifiers, derived from the source registry. */
export type SourceName = RegisteredSourceName

/** Health status for a single oracle source. */
export interface SourceHealth {
  /** The oracle source identifier. */
  source: SourceName
  /** Current health status. */
  status: 'healthy' | 'degraded' | 'down'
  /** Unix timestamp in milliseconds of the last successful update, or null if never. */
  lastUpdate: number | null
  /** Latest measured latency in milliseconds, or null if not available. */
  latency: number | null
}

/** WebSocket subscribe message sent by the client. */
export interface WsSubscribeMessage {
  action: 'subscribe'
  /** Asset pairs to subscribe to. */
  assetPairs: string[]
}

/** WebSocket handshake message sent by the client on connect (#472). */
export interface WsHelloMessage {
  type: 'hello'
  /** The WS protocol version this client supports (see `api/version.ts`). */
  protocolVersion: number
}

/** WebSocket handshake response from the server confirming the protocol version (#472). */
export interface WsWelcomeMessage {
  type: 'welcome'
  /** The WS protocol version the server will serve. */
  protocolVersion: number
}

/** WebSocket unsubscribe message sent by the client. */
export interface WsUnsubscribeMessage {
  action: 'unsubscribe'
  /** Asset pairs to unsubscribe from. */
  assetPairs: string[]
}

/** Client request to pause inbound price updates under backpressure (#469). */
export interface WsPauseMessage {
  action: 'pause'
}

/** Client request to resume inbound price updates once backpressure clears (#469). */
export interface WsResumeMessage {
  action: 'resume'
}

/** Server ack confirming inbound updates have been paused for this connection (#469). */
export interface WsPausedMessage {
  type: 'paused'
}

/** Server ack confirming inbound updates have resumed for this connection (#469). */
export interface WsResumedMessage {
  type: 'resumed'
}

/** A real-time price update received via WebSocket. */
export interface WsPriceUpdate {
  type: 'price_update'
  /** The asset pair that was updated. */
  assetPair: string
  /** The new price. */
  price: number
  /** Unix timestamp in milliseconds. */
  timestamp: number
  /** Confidence score from 0.0 to 1.0. */
  confidence: number
  /** Oracle sources that contributed to this update. */
  sources: string[]
  /**
   * Optional per-source prices provided by the server.
   * When present, each key is a source name and the value is that source's
   * individual price. When absent, all sources are assumed to report the
   * same aggregate price (used for attribution delta computation).
   */
  sourcePrices?: Record<string, number>
  /** Optional upstream quality classifications for this tick. */
  qualityFlags?: PriceQualityFlags
}

/** Union of all possible WebSocket message types. */
export type WsMessage = WsPriceUpdate | WsWelcomeMessage | WsPausedMessage | WsResumedMessage

// ---------------------------------------------------------------------------
// Type guards
// ---------------------------------------------------------------------------

/**
 * Type guard that verifies an unknown value conforms to the {@link PriceData}
 * shape at runtime. All fields are checked to prevent implicit undefined access.
 */
export function isPriceData(value: unknown): value is PriceData {
  if (value == null || typeof value !== 'object') return false
  const obj = value as Record<string, unknown>
  const pairMetadata = obj.pairMetadata
  return (
    typeof obj.assetPair === 'string' &&
    typeof obj.price === 'number' &&
    !Number.isNaN(obj.price) &&
    typeof obj.timestamp === 'number' &&
    !Number.isNaN(obj.timestamp) &&
    typeof obj.confidence === 'number' &&
    !Number.isNaN(obj.confidence) &&
    Array.isArray(obj.sources) &&
    obj.sources.every((s: unknown) => typeof s === 'string') &&
    (pairMetadata === undefined || isPairMetadata(pairMetadata)) &&
    (obj.sourcePrices === undefined || isFiniteNumberRecord(obj.sourcePrices)) &&
    (obj.sourcePriceDecimals === undefined || isDecimalPlacesRecord(obj.sourcePriceDecimals))
  )
}

function isFiniteNumberRecord(value: unknown): value is Record<string, number> {
  if (value == null || typeof value !== 'object' || Array.isArray(value)) return false
  return Object.entries(value).every(
    ([key, number]) => key.length > 0 && typeof number === 'number' && Number.isFinite(number),
  )
}

function isDecimalPlacesRecord(value: unknown): value is Record<string, number> {
  if (value == null || typeof value !== 'object' || Array.isArray(value)) return false
  return Object.entries(value).every(
    ([key, number]) =>
      key.length > 0 && typeof number === 'number' && Number.isInteger(number) && number >= 0 && number <= 100,
  )
}

function isPairMetadata(value: unknown): value is PairMetadata {
  if (value == null || typeof value !== 'object') return false
  const metadata = value as Record<string, unknown>
  return (
    (metadata.baseUnit === null || (typeof metadata.baseUnit === 'string' && metadata.baseUnit.length > 0)) &&
    (metadata.quoteUnit === null || (typeof metadata.quoteUnit === 'string' && metadata.quoteUnit.length > 0)) &&
    (metadata.priceScale === null ||
      (typeof metadata.priceScale === 'number' &&
        Number.isInteger(metadata.priceScale) &&
        metadata.priceScale >= 0 &&
        metadata.priceScale <= 100)) &&
    (metadata.feedSymbols === undefined ||
      (metadata.feedSymbols != null &&
        typeof metadata.feedSymbols === 'object' &&
        !Array.isArray(metadata.feedSymbols) &&
        Object.values(metadata.feedSymbols).every(isFeedSymbolMetadata)))
  )
}

function isFeedSymbolMetadata(value: unknown): value is FeedSymbolMetadata {
  if (value == null || typeof value !== 'object') return false
  const symbol = value as Record<string, unknown>
  return (
    (symbol.status === 'matched' ||
      symbol.status === 'renamed' ||
      symbol.status === 'unknown' ||
      symbol.status === 'missing') &&
    (symbol.canonicalSymbol === null ||
      (typeof symbol.canonicalSymbol === 'string' && symbol.canonicalSymbol.length > 0)) &&
    (symbol.observedSymbol === null || (typeof symbol.observedSymbol === 'string' && symbol.observedSymbol.length > 0))
  )
}
