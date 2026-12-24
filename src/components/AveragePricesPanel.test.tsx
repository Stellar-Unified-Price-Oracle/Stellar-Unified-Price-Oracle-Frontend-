import { describe, it, expect, vi, beforeEach } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import type { PriceHistoryEntry } from '../types'
import { downloadFile } from '../utils/export'
import { AveragePricesPanel } from './AveragePricesPanel'

vi.mock('../utils/export', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../utils/export')>()),
  downloadFile: vi.fn(),
}))

const T0 = 1_700_000_000_000
const MINUTE = 60_000

const history: PriceHistoryEntry[] = [
  { timestamp: T0, price: 100, confidence: 0.95, sources: ['chainlink'], volume: 2 },
  { timestamp: T0 + 2 * MINUTE, price: 200, confidence: 0.95, sources: ['chainlink'], volume: 6 },
]

describe('AveragePricesPanel', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('renders TWAP 5m/1h/24h and VWAP computed from history', () => {
    render(<AveragePricesPanel pair="BTC/USD" consensusPrice={150} history={history} />)

    expect(screen.getByRole('region', { name: 'Time and volume weighted average prices' })).toBeInTheDocument()
    // History covers 2m ending at the second tick: 100 held throughout; VWAP = 175.
    expect(screen.getByTestId('average-twap-5m')).toHaveTextContent('$100.0000')
    expect(screen.getByTestId('average-twap-1h')).toHaveTextContent('$100.0000')
    expect(screen.getByTestId('average-twap-24h')).toHaveTextContent('$100.0000')
    expect(screen.getByTestId('average-vwap')).toHaveTextContent('$175.0000')
    expect(screen.getByTestId('average-vwap')).toHaveTextContent('+16.67% vs consensus')
  })

  it('shows an explicit unavailable state when no volume data exists', () => {
    const noVolume = history.map(({ volume: _volume, ...rest }) => rest)
    render(<AveragePricesPanel pair="BTC/USD" consensusPrice={150} history={noVolume} />)

    expect(screen.getByTestId('average-vwap')).toHaveTextContent('No volume data')
  })

  it('uses SDEX volume observations when history has no volume', () => {
    const noVolume = history.map(({ volume: _volume, ...rest }) => rest)
    render(
      <AveragePricesPanel
        pair="XLM/USD"
        consensusPrice={150}
        history={noVolume}
        volumeObservations={[
          { price: 100, volume: 1, timestamp: T0 },
          { price: 200, volume: 3, timestamp: T0 + MINUTE },
        ]}
      />,
    )

    expect(screen.getByTestId('average-vwap')).toHaveTextContent('VWAP (SDEX)')
    expect(screen.getByTestId('average-vwap')).toHaveTextContent('$175.0000')
  })

  it('exports TWAP/VWAP alongside the consensus price as CSV and JSON', () => {
    render(<AveragePricesPanel pair="BTC/USD" consensusPrice={150} history={history} />)

    fireEvent.click(screen.getByRole('button', { name: 'Export average prices for BTC/USD as CSV' }))
    expect(downloadFile).toHaveBeenCalledTimes(1)
    const [csv, csvFilename, csvMime] = vi.mocked(downloadFile).mock.calls[0]
    expect(csvFilename).toMatch(/^BTC-USD-averages_.*\.csv$/)
    expect(csvMime).toBe('text/csv')
    expect(csv).toContain('consensusPrice,twap5m,twap1h,twap24h,vwap,vwapSource')
    expect(csv).toContain('150,100,100,100,175,history')

    fireEvent.click(screen.getByRole('button', { name: 'Export average prices for BTC/USD as JSON' }))
    expect(downloadFile).toHaveBeenCalledTimes(2)
    const [json, jsonFilename, jsonMime] = vi.mocked(downloadFile).mock.calls[1]
    expect(jsonFilename).toMatch(/^BTC-USD-averages_.*\.json$/)
    expect(jsonMime).toBe('application/json')
    expect(JSON.parse(json)[0]).toMatchObject({
      assetPair: 'BTC/USD',
      consensusPrice: 150,
      twap5m: 100,
      twap1h: 100,
      twap24h: 100,
      vwap: 175,
      vwapSource: 'history',
    })
  })
})
