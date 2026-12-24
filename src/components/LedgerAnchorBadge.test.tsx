import { describe, it, expect, afterEach } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import type { LedgerAnchor } from '../lib/chainTip'
import { LedgerAnchorBadge } from './LedgerAnchorBadge'

afterEach(cleanup)

function makeAnchor(overrides: Partial<LedgerAnchor> = {}): LedgerAnchor {
  return {
    sequence: 654321,
    ledgerHash: 'hash-abc',
    status: 'anchored',
    observedAt: 1_700_000_000_000,
    ...overrides,
  }
}

describe('LedgerAnchorBadge', () => {
  it('returns null when anchor is undefined', () => {
    const { container } = render(<LedgerAnchorBadge anchor={undefined} />)
    expect(container.firstChild).toBeNull()
  })

  it('renders a verified ledger link for confirmed anchor', () => {
    render(<LedgerAnchorBadge anchor={makeAnchor()} network="testnet" />)

    const badge = screen.getByTestId('ledger-anchor')
    expect(badge).toBeInTheDocument()
    expect(badge).toHaveAttribute('title', 'Ledger hash hash-abc')

    const link = screen.getByRole('link')
    expect(link).toHaveAttribute('href', 'https://stellar.expert/explorer/testnet/ledger/654321')
    expect(link).toHaveTextContent('Ledger #654321')
    expect(screen.queryByText(/reorged/)).toBeNull()
  })

  it('renders reorg warning when anchor status is reorged', () => {
    render(<LedgerAnchorBadge anchor={makeAnchor({ status: 'reorged', ledgerHash: 'hash-reorged' })} network="testnet" />)

    expect(screen.getByText('(reorged: re-verify)')).toBeInTheDocument()
    const link = screen.getByRole('link')
    expect(link).toHaveAttribute('href', 'https://stellar.expert/explorer/testnet/ledger/654321')
  })

  it('shows the ledger number and handles a missing ledger hash', () => {
    render(<LedgerAnchorBadge anchor={makeAnchor({ sequence: 98765, ledgerHash: undefined })} />)

    expect(screen.getByTestId('ledger-anchor')).toHaveAttribute('title', 'Ledger hash unavailable')
    expect(screen.getByRole('link')).toHaveTextContent('Ledger #98765')
  })
})
