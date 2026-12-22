import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import DeveloperDashboard from './DeveloperDashboard'

/**
 * Tests for the DeveloperDashboard route component (#1149).
 *
 * Fetch is mocked at the boundary (`vi.stubGlobal('fetch', ...)`) rather than
 * through MSW — the component's data-fetching is a single `fetch(ENDPOINT)`
 * call and stubbing it directly keeps these tests fast and self-contained.
 */

const SAMPLE_RESPONSE = {
  days: [
    { date: '2024-06-01', requests: 1000, clientErrors: 10, serverErrors: 2 },
    { date: '2024-06-02', requests: 1200, clientErrors: 20, serverErrors: 1 },
    { date: '2024-06-03', requests: 800, clientErrors: 5, serverErrors: 0 },
  ],
  keys: [
    { keyId: 'k1', label: 'Production', requests: 2400, clientErrors: 30, serverErrors: 3, rateLimitHits: 4 },
    { keyId: 'k2', label: 'Staging', requests: 600, clientErrors: 5, serverErrors: 0, rateLimitHits: 0 },
  ],
}

function okJson(body: unknown): Response {
  return new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } })
}

function errResponse(status = 500): Response {
  return new Response('error', { status })
}

describe('DeveloperDashboard (#1149)', () => {
  let fetchSpy: ReturnType<typeof vi.spyOn>

  beforeEach(() => {
    fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(okJson(SAMPLE_RESPONSE))
  })

  afterEach(() => {
    fetchSpy.mockRestore()
  })

  it('renders the usage charts and per-key table from the API response', async () => {
    render(<DeveloperDashboard />)
    await waitFor(() => expect(screen.getByText(/Total requests/)).toBeInTheDocument())
    expect(screen.getByRole('heading', { name: /Requests per day/i })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /Error rate/i })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /Per API key/i })).toBeInTheDocument()
    expect(screen.getByText('Production')).toBeInTheDocument()
    expect(screen.getByText('Staging')).toBeInTheDocument()
    // 30-day window is selected by default — total should be the sum of `days`.
    expect(screen.getByTestId('usage-error-rate')).toHaveTextContent('2.06%')
  })

  it('shows an empty state when the API returns no days', async () => {
    fetchSpy.mockResolvedValue(okJson({ days: [], keys: [] }))
    render(<DeveloperDashboard />)
    await waitFor(() => expect(screen.getByText(/No usage data/i)).toBeInTheDocument())
  })

  it('shows an error state when the fetch rejects', async () => {
    fetchSpy.mockResolvedValue(errResponse(500))
    render(<DeveloperDashboard />)
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent(/error/i))
  })

  it('falls back to sample data with a visible badge when the endpoint fails', async () => {
    fetchSpy.mockResolvedValue(errResponse(404))
    render(<DeveloperDashboard />)
    await waitFor(() => expect(screen.getByText(/Sample data/i)).toBeInTheDocument())
    expect(screen.getByRole('heading', { name: /Requests per day/i })).toBeInTheDocument()
  })

  it('shows a fallback when the API returns an unexpected shape', async () => {
    fetchSpy.mockResolvedValue(okJson({ nope: true }))
    render(<DeveloperDashboard />)
    await waitFor(() => expect(screen.getByText(/Sample data/i)).toBeInTheDocument())
  })

  it('switches the visible window between 24 h, 7 d, and 30 d', async () => {
    const user = userEvent.setup()
    render(<DeveloperDashboard />)
    await waitFor(() => expect(screen.getByText(/Total requests/)).toBeInTheDocument())

    // Default is 30 d — all three days are visible.
    expect(screen.getByText(/2024-06-01/)).toBeInTheDocument()

    // Switch to 24 h — only the most recent day should be visible.
    await user.click(screen.getByRole('tab', { name: '24 h' }))
    expect(screen.queryByText(/2024-06-01/)).not.toBeInTheDocument()
    expect(screen.queryByText(/2024-06-02/)).not.toBeInTheDocument()
    expect(screen.getByText(/2024-06-03/)).toBeInTheDocument()

    // Switch to 7 d — all three days are visible again.
    await user.click(screen.getByRole('tab', { name: '7 d' }))
    expect(screen.getByText(/2024-06-01/)).toBeInTheDocument()
  })
})
