import { describe, expect, it, vi, afterEach, beforeEach } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import { useOnChainComparison } from '../hooks/useOnChainComparison'
import { useSdexPrice } from '../hooks/useSdexPrice'
import { useAmmPoolPrice } from '../hooks/useAmmPoolPrice'
import { OnChainComparisonPanel } from './OnChainComparisonPanel'

vi.mock('../hooks/useOnChainComparison', () => ({ useOnChainComparison: vi.fn() }))
vi.mock('../hooks/useSdexPrice', () => ({ useSdexPrice: vi.fn() }))
vi.mock('../hooks/useAmmPoolPrice', () => ({ useAmmPoolPrice: vi.fn() }))

const baseSdex = {
  sdexMid: null,
  sdexVwap: null,
  volumeObservations: [],
  tradeCount: null,
  thinLiquidity: false,
  deviationPct: null,
  loading: false,
  error: null,
} as const

const baseAmm = {
  hasPool: false,
  poolId: null,
  reserves: null,
  ammPrice: null,
  deviationPct: null,
  deviationBps: null,
  isDivergent: null,
  loading: false,
  error: null,
} as const

beforeEach(() => {
  vi.mocked(useSdexPrice).mockReturnValue(baseSdex)
  vi.mocked(useAmmPoolPrice).mockReturnValue(baseAmm)
})

afterEach(() => {
  cleanup()
})

const registryEntry = {
  network: 'testnet' as const,
  asset: 'XLM',
  contractId: 'CA7FLK2OZGSPYFBYXDWCNMSWG7GRZSYDN4OASS4VJXGW3SX3G3GZASP6',
}

describe('OnChainComparisonPanel', () => {
  it('shows an explanatory state instead of crashing when the asset is unsupported', () => {
    vi.mocked(useOnChainComparison).mockReturnValue({
      supported: false,
      registryEntry: null,
      loading: false,
      error: null,
      divergence: null,
      onChainPublishedAt: null,
      onChainLedger: null,
      lagMs: null,
    })

    render(<OnChainComparisonPanel pair="BTC/USD" offChainPrice={65000} thresholdPercent={1} />)
    expect(screen.getByText(/No on-chain oracle contract is registered/)).toBeInTheDocument()
  })

  it('shows an alert when the on-chain fetch fails', () => {
    vi.mocked(useOnChainComparison).mockReturnValue({
      supported: true,
      registryEntry,
      loading: false,
      error: new Error('boom'),
      divergence: null,
      onChainPublishedAt: null,
      onChainLedger: null,
      lagMs: null,
    })

    render(<OnChainComparisonPanel pair="XLM/USD" offChainPrice={0.12} thresholdPercent={1} />)
    expect(screen.getByRole('alert')).toHaveTextContent('boom')
  })

  it('shows a loading placeholder while the on-chain price loads', () => {
    vi.mocked(useOnChainComparison).mockReturnValue({
      supported: true,
      registryEntry,
      loading: true,
      error: null,
      divergence: null,
      onChainPublishedAt: null,
      onChainLedger: null,
      lagMs: null,
    })

    render(<OnChainComparisonPanel pair="XLM/USD" offChainPrice={0.12} thresholdPercent={1} />)
    expect(screen.getByRole('status', { name: 'Loading on-chain comparison' })).toBeInTheDocument()
  })

  it('renders an in-sync status with no aria-live announcement', () => {
    vi.mocked(useOnChainComparison).mockReturnValue({
      supported: true,
      registryEntry,
      loading: false,
      error: null,
      divergence: {
        offChainPrice: 0.12,
        onChainPrice: 0.12,
        absoluteDelta: 0,
        percentageDelta: 0,
        status: 'in-sync',
      },
      onChainPublishedAt: Date.now() - 30_000,
      onChainLedger: 52_000_100,
      lagMs: 30_000,
    })

    render(<OnChainComparisonPanel pair="XLM/USD" offChainPrice={0.12} thresholdPercent={1} />)
    expect(screen.getByText('In sync')).toBeInTheDocument()
    expect(screen.getByRole('status', { hidden: true })).toHaveTextContent('')
  })

  it('announces via aria-live and shows a breached badge when the threshold is exceeded', () => {
    vi.mocked(useOnChainComparison).mockReturnValue({
      supported: true,
      registryEntry,
      loading: false,
      error: null,
      divergence: {
        offChainPrice: 0.13,
        onChainPrice: 0.12,
        absoluteDelta: 0.01,
        percentageDelta: 8.33,
        status: 'breached',
      },
      onChainPublishedAt: Date.now() - 30_000,
      onChainLedger: 52_000_100,
      lagMs: 30_000,
    })

    render(<OnChainComparisonPanel pair="XLM/USD" offChainPrice={0.13} thresholdPercent={1} />)
    expect(screen.getByText('Threshold breached')).toBeInTheDocument()
    const liveRegion = screen.getByRole('status', { hidden: true })
    expect(liveRegion).toHaveAttribute('aria-live', 'polite')
    expect(liveRegion.textContent).toMatch(/breached the configured threshold/)
    expect(screen.getByText(/8\.330%/)).toBeInTheDocument()
  })

  it('renders the active registry entry — network, contract, and asset', () => {
    vi.mocked(useOnChainComparison).mockReturnValue({
      supported: true,
      registryEntry,
      loading: false,
      error: null,
      divergence: {
        offChainPrice: 0.12,
        onChainPrice: 0.12,
        absoluteDelta: 0,
        percentageDelta: 0,
        status: 'in-sync',
      },
      onChainPublishedAt: Date.now() - 30_000,
      onChainLedger: 52_000_100,
      lagMs: 30_000,
    })

    render(<OnChainComparisonPanel pair="XLM/USD" offChainPrice={0.12} thresholdPercent={1} />)
    expect(screen.getByText('testnet')).toBeInTheDocument()
    expect(screen.getByText('52,000,100')).toBeInTheDocument()
  })

  it('shows the AMM pool price, reserves, and deviation when a pool exists', () => {
    vi.mocked(useOnChainComparison).mockReturnValue({
      supported: true,
      registryEntry,
      loading: false,
      error: null,
      divergence: {
        offChainPrice: 0.12,
        onChainPrice: 0.12,
        absoluteDelta: 0,
        percentageDelta: 0,
        status: 'in-sync',
      },
      onChainPublishedAt: Date.now() - 30_000,
      onChainLedger: 52_000_100,
      lagMs: 30_000,
    })
    vi.mocked(useAmmPoolPrice).mockReturnValue({
      ...baseAmm,
      hasPool: true,
      poolId: 'pool-1',
      reserves: { base: 1_000_000, quote: 120_000 },
      ammPrice: 0.12,
      deviationPct: 0,
      deviationBps: 0,
      isDivergent: false,
    })

    render(<OnChainComparisonPanel pair="XLM/USD" offChainPrice={0.12} thresholdPercent={1} />)
    expect(screen.getByText('AMM pool (Soroban)')).toBeInTheDocument()
    expect(screen.getByText(/AMM spot:/)).toBeInTheDocument()
    expect(screen.getByText(/Deviation from oracle:/)).toBeInTheDocument()
    expect(screen.getByText(/1\.00M XLM \/ 120\.0k USDC/)).toBeInTheDocument()
  })

  it('renders no AMM section for pairs without a pool', () => {
    vi.mocked(useOnChainComparison).mockReturnValue({
      supported: true,
      registryEntry,
      loading: false,
      error: null,
      divergence: {
        offChainPrice: 0.12,
        onChainPrice: 0.12,
        absoluteDelta: 0,
        percentageDelta: 0,
        status: 'in-sync',
      },
      onChainPublishedAt: Date.now() - 30_000,
      onChainLedger: 52_000_100,
      lagMs: 30_000,
    })
    vi.mocked(useAmmPoolPrice).mockReturnValue(baseAmm)

    render(<OnChainComparisonPanel pair="BTC/USD" offChainPrice={65000} thresholdPercent={1} />)
    expect(screen.queryByText('AMM pool (Soroban)')).not.toBeInTheDocument()
  })

  it('surfaces an AMM fetch failure without hiding the on-chain data', () => {
    vi.mocked(useOnChainComparison).mockReturnValue({
      supported: false,
      registryEntry: null,
      loading: false,
      error: null,
      divergence: null,
      onChainPublishedAt: null,
      onChainLedger: null,
      lagMs: null,
    })
    vi.mocked(useAmmPoolPrice).mockReturnValue({ ...baseAmm, error: new Error('pool fetch failed') })

    render(<OnChainComparisonPanel pair="XLM/USD" offChainPrice={0.12} thresholdPercent={1} />)
    expect(screen.getByText(/Unable to load AMM liquidity pool: pool fetch failed/)).toBeInTheDocument()
    expect(screen.getByText(/No on-chain oracle contract is registered/)).toBeInTheDocument()
  })
})
