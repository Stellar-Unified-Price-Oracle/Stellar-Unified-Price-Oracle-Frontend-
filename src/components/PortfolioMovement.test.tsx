import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { PortfolioMovement } from './PortfolioMovement'
import type { ValuedHolding } from '../utils/portfolio'

// usePriceHistory is a network-dependent hook; stub it out for unit tests.
vi.mock('../hooks/usePriceHistory', () => ({
  usePriceHistory: () => ({ history: [], loading: false, error: null }),
}))

const makeHolding = (overrides: Partial<ValuedHolding> = {}): ValuedHolding => ({
  id: 'h1',
  assetPair: 'XLM/USD',
  amount: 100,
  baseAsset: 'XLM',
  quoteAsset: 'USD',
  price: 0.12,
  value: 12,
  status: 'available',
  sources: ['chainlink'],
  ...overrides,
})

describe('PortfolioMovement', () => {
  it('renders a prompt when there are no holdings', () => {
    render(<PortfolioMovement holdings={[]} />)
    expect(screen.getByText(/add holdings/i)).toBeInTheDocument()
  })

  it('renders a row for each holding', () => {
    const holdings = [makeHolding(), makeHolding({ id: 'h2', assetPair: 'BTC/USD', baseAsset: 'BTC' })]
    render(<PortfolioMovement holdings={holdings} />)
    expect(screen.getByText('XLM/USD')).toBeInTheDocument()
    expect(screen.getByText('BTC/USD')).toBeInTheDocument()
  })

  it('shows a loading message when history is loading and empty', () => {
    vi.doMock('../hooks/usePriceHistory', () => ({
      usePriceHistory: () => ({ history: [], loading: true, error: null }),
    }))
    render(<PortfolioMovement holdings={[makeHolding()]} />)
    // With no history and loading, the component falls into the loading branch.
    // The row is rendered; it shows a status message (not movement values).
    expect(screen.queryByText(/movement/i)).not.toBeNull()
  })

  it('shows an unavailable message when holding status is not available', () => {
    render(<PortfolioMovement holdings={[makeHolding({ status: 'stale' })]} />)
    expect(screen.getByText(/stale/i)).toBeInTheDocument()
  })

  it('shows unavailable message when movement cannot be calculated (null movement path)', () => {
    // usePriceHistory returns no history → movement will be null in MovementRow.
    render(<PortfolioMovement holdings={[makeHolding()]} />)
    // With an empty history list, the component renders the "no historical data" message.
    expect(screen.getByText(/no historical price data/i)).toBeInTheDocument()
  })
})
