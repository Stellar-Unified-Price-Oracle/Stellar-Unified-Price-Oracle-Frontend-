import { describe, it, expect, vi, beforeAll } from 'vitest'
import { waitFor } from '@testing-library/react'

// Boot smoke test (#1080): imports the real entry point and asserts that it
// mounts content into #root. A default/named-export mismatch between main.tsx
// and App.tsx renders `undefined` here and leaves the page blank in production,
// so the entry itself is under test — not a re-implementation of it.
//
// Network-touching modules the app wires up during boot are stubbed so jsdom
// never leaves the test sandbox.

vi.mock('./api/rest', () => ({
  fetchAllPrices: vi.fn(async () => []),
  fetchPricesBatched: vi.fn(async () => []),
}))

vi.mock('./api/realtimeClient', () => ({
  RealtimeClient: class {
    connect() {
      return () => {}
    }
    disconnect() {}
  },
}))

vi.mock('./hooks/useAnalytics', () => ({
  trackEvent: vi.fn(),
  initAnalytics: vi.fn(),
  useAnalytics: () => ({ trackEvent: vi.fn() }),
}))

beforeAll(() => {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => ({ ok: true, status: 200, json: async () => ({}) })),
  )
})

describe('application entry point', () => {
  it('exports App as a named export the entry can consume', async () => {
    const appModule = await import('./App')
    expect(typeof appModule.App).toBe('function')
  })

  it('renders content into #root when the entry module runs', async () => {
    // index.html provides #root in the real app; jsdom starts with an empty body.
    const root = document.createElement('div')
    root.id = 'root'
    document.body.appendChild(root)

    vi.stubEnv('VITE_API_URL', '/api')
    vi.stubEnv('VITE_WS_URL', 'ws://localhost:3000')
    vi.stubEnv('VITE_USE_MOCK', 'false')

    await import('./main')

    await waitFor(
      () => {
        expect(root.childElementCount).toBeGreaterThan(0)
      },
      { timeout: 5000 },
    )
    // The configuration-error fallback renders a <main role="alert">; a healthy
    // boot renders the routed app shell instead.
    expect(root.querySelector('main[role="alert"]')).toBeNull()
  })
})
