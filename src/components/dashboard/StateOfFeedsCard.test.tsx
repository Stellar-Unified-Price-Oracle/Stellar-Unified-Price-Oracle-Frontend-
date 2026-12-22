import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest'
import { cleanup, render, screen, fireEvent } from '@testing-library/react'
import { StateOfFeedsCard } from './StateOfFeedsCard'

// Minimal mocks — the card pulls from two contexts and storage.
const mockPrices: Array<{ assetPair: string; price: number; timestamp: number; sources: string[] }> = []
const mockAttribution: Map<string, Array<{ price: number }>> = new Map()
const mockAlertHistory: Array<{ id: string; assetPair: string; price: number; triggeredAt: number }> = []

vi.mock('../../context/PriceContext', () => ({
  usePriceContext: () => ({
    prices: mockPrices,
    attributionHistory: mockAttribution,
  }),
}))

vi.mock('../../hooks/useAlerts', () => ({
  useAlerts: () => ({
    alertHistory: mockAlertHistory,
  }),
}))

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (_key: string, fallback?: string) => fallback ?? _key,
  }),
}))

const NOW = new Date('2024-06-15T12:00:00Z')

function resetMocks() {
  mockPrices.length = 0
  mockAttribution.clear()
  mockAlertHistory.length = 0
  localStorage.clear()
}

beforeEach(resetMocks)
afterEach(cleanup)

describe('StateOfFeedsCard (#1147)', () => {
  it('renders the card header', () => {
    render(<StateOfFeedsCard now={NOW} />)
    expect(screen.getByTestId('state-of-feeds-card')).toBeInTheDocument()
  })

  it('shows a loading state when there are no prices yet', () => {
    render(<StateOfFeedsCard now={NOW} />)
    expect(screen.getByTestId('state-of-feeds-loading')).toBeInTheDocument()
  })

  it('shows an empty state when there is data but nothing to report', () => {
    mockPrices.push({ assetPair: 'BTC/USD', price: 50000, timestamp: NOW.getTime(), sources: ['chainlink'] })
    render(<StateOfFeedsCard now={NOW} />)
    // Only one attribution entry -> no mover, only one source -> no degraded, no alerts
    expect(screen.getByTestId('state-of-feeds-empty')).toBeInTheDocument()
  })

  it('shows the biggest mover derived from attributionHistory', () => {
    mockPrices.push({ assetPair: 'BTC/USD', price: 50000, timestamp: NOW.getTime(), sources: ['chainlink'] })
    mockAttribution.set('BTC/USD', [{ price: 45000 }, { price: 50000 }])
    render(<StateOfFeedsCard now={NOW} />)
    expect(screen.getByTestId('state-of-feeds-movers')).toHaveTextContent(/BTC\/USD/)
    expect(screen.getByTestId('state-of-feeds-movers')).toHaveTextContent(/\+11\.11%/)
  })

  it('shows a degraded source when a known source is missing', () => {
    mockPrices.push({ assetPair: 'BTC/USD', price: 50000, timestamp: NOW.getTime(), sources: ['chainlink'] })
    render(<StateOfFeedsCard now={NOW} />)
    // redstone / band / reflector are missing
    expect(screen.getByTestId('state-of-feeds-degraded')).toHaveTextContent(/redstone/)
  })

  it('shows alerts fired today, excludes older ones', () => {
    mockPrices.push({ assetPair: 'BTC/USD', price: 50000, timestamp: NOW.getTime(), sources: ['chainlink', 'redstone', 'band', 'reflector'] })
    mockAlertHistory.push(
      { id: 'a1', assetPair: 'BTC/USD', price: 50000, triggeredAt: NOW.getTime() - 60_000 },
      { id: 'a2', assetPair: 'BTC/USD', price: 49000, triggeredAt: NOW.getTime() - 3 * 24 * 60 * 60 * 1000 },
    )
    render(<StateOfFeedsCard now={NOW} />)
    const alerts = screen.getByTestId('state-of-feeds-alerts')
    expect(alerts).toHaveTextContent(/BTC\/USD/)
    // Older alert is not shown
    expect(alerts).not.toHaveTextContent(/\$49000/)
  })

  it('dismisses the card and persists the dismissal', () => {
    mockPrices.push({ assetPair: 'BTC/USD', price: 50000, timestamp: NOW.getTime(), sources: ['chainlink'] })
    mockAttribution.set('BTC/USD', [{ price: 45000 }, { price: 50000 }])
    const { rerender } = render(<StateOfFeedsCard now={NOW} />)
    fireEvent.click(screen.getByTestId('state-of-feeds-dismiss'))
    expect(screen.queryByTestId('state-of-feeds-card')).not.toBeInTheDocument()
    // Persisted under the registered key
    const raw = localStorage.getItem('state-of-feeds-dismissed')
    expect(raw).toContain(NOW.toISOString().slice(0, 10))
    // Re-render — stays dismissed (reads from storage)
    rerender(<StateOfFeedsCard now={NOW} />)
    expect(screen.queryByTestId('state-of-feeds-card')).not.toBeInTheDocument()
  })

  it('is shown again the next day', () => {
    mockPrices.push({ assetPair: 'BTC/USD', price: 50000, timestamp: NOW.getTime(), sources: ['chainlink'] })
    mockAttribution.set('BTC/USD', [{ price: 45000 }, { price: 50000 }])
    localStorage.setItem('state-of-feeds-dismissed', JSON.stringify({ date: '2024-06-14' }))
    render(<StateOfFeedsCard now={NOW} />)
    expect(screen.getByTestId('state-of-feeds-card')).toBeInTheDocument()
  })
})
