/**
 * useAmmPoolPrice — fetches Stellar AMM liquidity-pool reserves for a feed pair
 * from Horizon and compares the pool's implied spot price against the
 * consensus (off-chain aggregate) price (#1010, surfaced in #1152).
 *
 * The pure math lives in `services/ammPoolPrice.ts`; this hook only resolves
 * which pool to read and keeps the result fresh on the same cadence as the
 * on-chain comparison. Pairs without a known pool yield `hasPool: false`, which
 * the comparison panel renders as a graceful "no pool" state.
 */
import { useMemo } from 'react'
import { compareAmmToOracle, type AmmPriceComparison, type LiquidityPoolReserves } from '../services/ammPoolPrice'
import { useSwr } from './useSwr'

/** Re-fetch interval — same cadence as the on-chain and SDEX references. */
const AMM_REFRESH_MS = 15_000

/** Circle USDC issuer on mainnet; testnet demos use the same address. */
const USDC_ISSUER = 'GA5ZSEJYB37JRC5AVCIA5MOP4RHTM335X2KGX3IHOJAPP5RE34K4KZVN'

export interface AmmPoolPriceResult {
  /** `false` when the pair has no known AMM pool — nothing to compare. */
  hasPool: boolean
  poolId: string | null
  /** Pool reserves, base then quote, for display next to the price. */
  reserves: { base: number; quote: number } | null
  /** Implied constant-product spot price of the base asset in quote units. */
  ammPrice: number | null
  deviationPct: number | null
  deviationBps: number | null
  isDivergent: boolean | null
  loading: boolean
  error: Error | null
}

/** Horizon liquidity-pool record fields this hook reads. */
export interface HorizonLiquidityPoolRecord {
  id: string
  total_shares?: string
  reserves?: Array<{ amount: string; asset: string }>
}

/**
 * Maps a feed pair to the Horizon liquidity-pool query that finds its
 * constant-product pool. Only XLM/USD-style pairs have a pool today; other
 * pairs map to `null` so they render the "no pool" state instead of fetching.
 */
export function pairToAmmPoolQuery(pair: string): { base: string; counter: string } | null {
  const [base, quote] = pair.toUpperCase().replace(/-/g, '/').split('/')
  if (base === 'XLM' && (quote === 'USDC' || quote === 'USD')) {
    return { base: 'native', counter: `USDC:${USDC_ISSUER}` }
  }
  return null
}

/**
 * Extracts pool reserves from a Horizon liquidity-pool record. Returns `null`
 * when the record lacks the two reserves a constant-product price needs.
 */
export function parseAmmPoolRecord(record: HorizonLiquidityPoolRecord): LiquidityPoolReserves | null {
  const reserves = record.reserves ?? []
  const native = reserves.find((r) => r.asset === 'native')
  const counter = reserves.find((r) => r.asset !== 'native')
  const base = native ? Number(native.amount) : NaN
  const quote = counter ? Number(counter.amount) : NaN
  if (!Number.isFinite(base) || base <= 0 || !Number.isFinite(quote) || quote <= 0) return null
  return {
    poolId: record.id,
    assetA: 'XLM',
    assetB: 'USDC',
    reserveA: base,
    reserveB: quote,
    totalShares: record.total_shares ? Number(record.total_shares) : undefined,
  }
}

function horizonBaseUrl(): string {
  const env = import.meta.env.VITE_HORIZON_URL as string | undefined
  if (env) return env.replace(/\/$/, '')
  return 'https://horizon-testnet.stellar.org'
}

async function fetchAmmPool(pair: string, signal?: AbortSignal): Promise<LiquidityPoolReserves | null> {
  const query = pairToAmmPoolQuery(pair)
  if (!query) return null

  const params = new URLSearchParams()
  params.append('reserves', query.base)
  params.append('reserves', query.counter)
  params.set('liquidity', 'constant_product')
  params.set('limit', '5')
  params.set('order', 'desc')
  const res = await fetch(`${horizonBaseUrl()}/liquidity_pools?${params.toString()}`, { signal })
  if (!res.ok) throw new Error(`Horizon /liquidity_pools returned ${res.status}`)
  const json = (await res.json()) as { _embedded?: { records?: HorizonLiquidityPoolRecord[] } }
  const records = json._embedded?.records ?? []
  for (const record of records) {
    const reserves = parseAmmPoolRecord(record)
    if (reserves) return reserves
  }
  return null
}

/**
 * Reads the AMM pool implied price for a pair and its deviation from the
 * consensus price. `offChainPrice` may be undefined while the aggregate loads;
 * the pool price still resolves, deviation simply stays `null`.
 */
export function useAmmPoolPrice(pair: string, offChainPrice: number | undefined): AmmPoolPriceResult {
  const query = useMemo(() => pairToAmmPoolQuery(pair), [pair])
  const swrKey = query ? `amm:${pair}` : ''

  const { data, loading, error } = useSwr(swrKey, (signal) => fetchAmmPool(pair, signal), {
    enabled: query !== null,
    refreshInterval: AMM_REFRESH_MS,
    staleTime: 5_000,
    retryCount: 2,
  })

  const comparison: AmmPriceComparison | null = useMemo(() => {
    if (!data) return null
    if (offChainPrice === undefined || offChainPrice <= 0) return null
    try {
      return compareAmmToOracle(data, offChainPrice)
    } catch {
      return null
    }
  }, [data, offChainPrice])

  if (!query) {
    return {
      hasPool: false,
      poolId: null,
      reserves: null,
      ammPrice: null,
      deviationPct: null,
      deviationBps: null,
      isDivergent: null,
      loading: false,
      error: null,
    }
  }

  return {
    hasPool: data !== null,
    poolId: data?.poolId ?? null,
    reserves: data ? { base: data.reserveA, quote: data.reserveB } : null,
    ammPrice: comparison?.ammPrice ?? (data ? data.reserveB / data.reserveA : null),
    deviationPct: comparison?.deviationPercentage ?? null,
    deviationBps: comparison?.deviationBps ?? null,
    isDivergent: comparison?.isDivergent ?? null,
    loading,
    error,
  }
}
