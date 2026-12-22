import { render, screen } from '@testing-library/react'
import { describe, it, expect, vi } from 'vitest'
import { AuthProvider, useAuth, useOptionalAuth, isAuthorized } from './AuthContext'

vi.mock('./authApi', () => ({
  checkSession: vi.fn(async () => ({ state: 'unauthenticated' })),
  fetchSession: vi.fn(async () => null),
  exchangeCode: vi.fn(),
  signOut: vi.fn().mockResolvedValue(undefined),
  signOutEverywhere: vi.fn().mockResolvedValue(undefined),
}))

// ── useOptionalAuth ───────────────────────────────────────────────────────

describe('useOptionalAuth', () => {
  it('returns null when rendered outside AuthProvider', () => {
    function Probe() {
      const auth = useOptionalAuth()
      return <div data-testid="value">{auth === null ? 'null' : 'present'}</div>
    }

    render(<Probe />)
    expect(screen.getByTestId('value').textContent).toBe('null')
  })

  it('returns context when rendered inside AuthProvider', () => {
    function Probe() {
      const auth = useOptionalAuth()
      return <div data-testid="value">{auth === null ? 'null' : 'present'}</div>
    }

    render(
      <AuthProvider>
        <Probe />
      </AuthProvider>,
    )
    expect(screen.getByTestId('value').textContent).toBe('present')
  })
})

// ── isAuthorized / AuthUser.scopes ────────────────────────────────────────

describe('isAuthorized', () => {
  const BASE_USER = {
    id: 'u1',
    name: 'Dev',
    email: null,
    avatarUrl: null,
    provider: 'github' as const,
  }

  it('denies null user', () => {
    expect(isAuthorized(null, '/webhooks')).toBe(false)
  })

  it('denies a user without the required scope', () => {
    const user = { ...BASE_USER, scopes: ['wallet:read'] }
    expect(isAuthorized(user, '/webhooks')).toBe(false)
  })

  it('allows a user with the required scope (developer:read for /webhooks)', () => {
    const user = { ...BASE_USER, scopes: ['developer:read'] }
    expect(isAuthorized(user, '/webhooks')).toBe(true)
  })

  it('denies a user for an unknown route (fail-closed)', () => {
    const user = { ...BASE_USER, scopes: ['developer:read', 'admin'] }
    expect(isAuthorized(user, '/unknown-route')).toBe(false)
  })
})

// ── AuthContextValue exposes scopes ───────────────────────────────────────

describe('AuthContextValue.scopes', () => {
  it('provides an empty scopes array when unauthenticated', () => {
    function Probe() {
      const { scopes } = useAuth()
      return <div data-testid="scopes">{JSON.stringify(scopes)}</div>
    }

    render(
      <AuthProvider>
        <Probe />
      </AuthProvider>,
    )
    expect(screen.getByTestId('scopes').textContent).toBe('[]')
  })
})
