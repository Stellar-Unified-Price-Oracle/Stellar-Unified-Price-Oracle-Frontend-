import { describe, it, expect, vi, afterEach } from 'vitest'
import { cleanup, render, screen, fireEvent } from '@testing-library/react'
import PriceChangeHeatmap from './PriceChangeHeatmap'

afterEach(cleanup)

const PAIRS = [
  { symbol: 'BTC/USD', changePercent: 3.2 },
  { symbol: 'ETH/USD', changePercent: -1.5 },
  { symbol: 'XLM/USD', changePercent: 0 },
]

describe('PriceChangeHeatmap (#1148)', () => {
  it('renders a tile per pair with an accessible name including the pair and percentage', () => {
    render(<PriceChangeHeatmap pairs={PAIRS} />)
    const btc = screen.getByRole('gridcell', { name: /BTC\/USD.*\+3\.20%/ })
    expect(btc).toBeInTheDocument()
    const eth = screen.getByRole('gridcell', { name: /ETH\/USD.*-1\.50%/ })
    expect(eth).toBeInTheDocument()
    expect(screen.getByRole('gridcell', { name: /XLM\/USD.*0\.00%/ })).toBeInTheDocument()
  })

  it('calls onSelect with the clicked pair', () => {
    const onSelect = vi.fn()
    render(<PriceChangeHeatmap pairs={PAIRS} onSelect={onSelect} />)
    fireEvent.click(screen.getByRole('gridcell', { name: /BTC\/USD/ }))
    expect(onSelect).toHaveBeenCalledWith(PAIRS[0])
  })

  it('renders a table alternative for screen readers', () => {
    render(<PriceChangeHeatmap pairs={PAIRS} />)
    const table = screen.getByRole('table', { name: /Price change table fallback/i })
    expect(table).toBeInTheDocument()
    // Every pair appears in the table's rows.
    expect(table.querySelectorAll('tbody tr')).toHaveLength(PAIRS.length)
  })

  it('renders a colour legend', () => {
    render(<PriceChangeHeatmap pairs={PAIRS} />)
    expect(screen.getByRole('group', { name: /Colour scale legend/i })).toBeInTheDocument()
  })

  it('renders nothing harmful when pairs is empty', () => {
    render(<PriceChangeHeatmap pairs={[]} />)
    expect(screen.getByRole('grid')).toBeInTheDocument()
    expect(screen.getByRole('table')).toBeInTheDocument()
  })
})
