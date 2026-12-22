import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { cleanup, render, renderHook, act, screen } from '@testing-library/react'
import { MemoryRouter, Link } from 'react-router-dom'
import type { ReactNode } from 'react'
import { PreferencesProvider, usePreferences } from './PreferencesContext'
import { PreferencesRouteSync } from './PreferencesRouteSync'
import { DEFAULT_PREFERENCES } from './constants'

vi.mock('../hooks/useIndexedDB', () => ({
  idbCache: {
    get: vi.fn().mockResolvedValue(null),
    set: vi.fn().mockResolvedValue(undefined),
    delete: vi.fn().mockResolvedValue(undefined),
    clear: vi.fn().mockResolvedValue(undefined),
    subscribe: vi.fn().mockReturnValue(() => {}),
    fetchWithCache: vi.fn().mockResolvedValue(null),
  },
}))

/**
 * Router-free wrapper. The provider no longer depends on useLocation(), so
 * it can be mounted standalone — which is the contract #1141 asks for.
 * Every test below (except the PreferencesRouteSync block) uses this wrapper
 * and asserts the provider is router-agnostic.
 */
function routerFreeWrapper({ children }: { children: ReactNode }) {
  return <PreferencesProvider>{children}</PreferencesProvider>
}

/**
 * Wrapper used by the PreferencesRouteSync block, which needs a router for
 * `useLocation()` to work.
 */
function routerWrapper({ children }: { children: ReactNode }) {
  return (
    <MemoryRouter initialEntries={['/']}>
      <PreferencesProvider>
        <PreferencesRouteSync />
        {children}
      </PreferencesProvider>
    </MemoryRouter>
  )
}

afterEach(cleanup)
beforeEach(() => {
  vi.clearAllMocks()
})

describe('PreferencesProvider / usePreferences — no Router required (#1141)', () => {
  it('provides default preferences without a router', () => {
    const { result } = renderHook(() => usePreferences(), { wrapper: routerFreeWrapper })
    expect(result.current.preferences).toEqual(DEFAULT_PREFERENCES)
  })

  it('updatePreference works without a router', () => {
    const { result } = renderHook(() => usePreferences(), { wrapper: routerFreeWrapper })

    act(() => result.current.updatePreference('refreshInterval', 30000))
    expect(result.current.preferences.refreshInterval).toBe(30000)
    expect(result.current.preferences.chartTimeRange).toBe(DEFAULT_PREFERENCES.chartTimeRange)
  })

  it('undo reverts the last preference change without a router', () => {
    const { result } = renderHook(() => usePreferences(), { wrapper: routerFreeWrapper })

    act(() => result.current.updatePreference('refreshInterval', 30000))
    expect(result.current.preferences.refreshInterval).toBe(30000)
    expect(result.current.canUndo).toBe(true)

    act(() => result.current.undo())
    expect(result.current.preferences.refreshInterval).toBe(DEFAULT_PREFERENCES.refreshInterval)
    expect(result.current.canUndo).toBe(false)
    expect(result.current.canRedo).toBe(true)
  })

  it('redo reapplies the last undone preference change without a router', () => {
    const { result } = renderHook(() => usePreferences(), { wrapper: routerFreeWrapper })

    act(() => result.current.updatePreference('refreshInterval', 30000))
    act(() => result.current.undo())
    act(() => result.current.redo())
    expect(result.current.preferences.refreshInterval).toBe(30000)
  })

  it('updatePreference with same value does nothing without a router', () => {
    const { result } = renderHook(() => usePreferences(), { wrapper: routerFreeWrapper })

    act(() => result.current.updatePreference('refreshInterval', DEFAULT_PREFERENCES.refreshInterval))
    expect(result.current.canUndo).toBe(false)
  })

  it('clearHistory clears the undo stack without a router', () => {
    const { result } = renderHook(() => usePreferences(), { wrapper: routerFreeWrapper })

    act(() => result.current.updatePreference('refreshInterval', 30000))
    act(() => result.current.updatePreference('chartTimeRange', '7d'))
    act(() => result.current.clearHistory())
    expect(result.current.canUndo).toBe(false)
    expect(result.current.canRedo).toBe(false)
  })

  it('supports multiple preference changes without a router', () => {
    const { result } = renderHook(() => usePreferences(), { wrapper: routerFreeWrapper })

    act(() => result.current.updatePreference('refreshInterval', 5000))
    act(() => result.current.updatePreference('chartTimeRange', '7d'))
    act(() => result.current.updatePreference('staleThresholdMinutes', 15))

    expect(result.current.preferences).toEqual({
      ...DEFAULT_PREFERENCES,
      refreshInterval: 5000,
      chartTimeRange: '7d',
      staleThresholdMinutes: 15,
      dashboardView: 'card',
      cardOrder: [],
    })

    act(() => result.current.undo())
    expect(result.current.preferences.staleThresholdMinutes).toBe(DEFAULT_PREFERENCES.staleThresholdMinutes)

    act(() => result.current.undo())
    expect(result.current.preferences.chartTimeRange).toBe(DEFAULT_PREFERENCES.chartTimeRange)

    act(() => result.current.undo())
    expect(result.current.preferences.refreshInterval).toBe(DEFAULT_PREFERENCES.refreshInterval)
    expect(result.current.canUndo).toBe(false)
  })

  it('renders children within provider without a router', () => {
    render(
      <PreferencesProvider>
        <div data-testid="child">Hello</div>
      </PreferencesProvider>,
    )
    expect(screen.getByTestId('child')).toHaveTextContent('Hello')
  })

  it('throws when usePreferences is used without provider', () => {
    expect(() => renderHook(() => usePreferences())).toThrow(
      'usePreferences must be used within a PreferencesProvider',
    )
  })
})

describe('PreferencesRouteSync — clears undo history on route change (#1141)', () => {
  it('clears the undo stack when navigating to a new route', () => {
    function NavTest() {
      const prefs = usePreferences()
      return (
        <div>
          <Link to="/other">Navigate</Link>
          <button onClick={() => prefs.updatePreference('refreshInterval', 5000)} data-testid="change">
            Change
          </button>
          <span data-testid="canUndo">{String(prefs.canUndo)}</span>
        </div>
      )
    }

    render(
      <MemoryRouter initialEntries={['/']}>
        <PreferencesProvider>
          <PreferencesRouteSync />
          <NavTest />
        </PreferencesProvider>
      </MemoryRouter>,
    )

    expect(screen.getByTestId('canUndo').textContent).toBe('false')
    act(() => screen.getByTestId('change').click())
    expect(screen.getByTestId('canUndo').textContent).toBe('true')

    // Navigate to /other and assert the undo stack was cleared.
    act(() => screen.getByText('Navigate').click())
    expect(screen.getByTestId('canUndo').textContent).toBe('false')
  })
})
