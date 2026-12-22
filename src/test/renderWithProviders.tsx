/**
 * Canonical provider pyramid for component tests (#1142).
 *
 * Wraps the component under test in the same provider stack it sees in
 * production, in the same order. Every component test that renders a subtree
 * containing alert/layout/dashboard chrome should use this helper instead of
 * hand-rolling its own wrapper — the acceptance criterion for #1142 is
 * "No test builds its own partial provider tree".
 *
 * ## What's in the pyramid (outer → inner)
 * 1. `MemoryRouter`     — react-router context (useLocation, Link, …)
 * 2. `ToastProvider`    — `useToast()` for notifications
 * 3. `PreferencesProvider` — `usePreferences()`, no router dependency since #1141
 * 4. `AlertsProvider`   — `useAlerts()`; requires ToastProvider above it (per #970)
 *
 * ## What's NOT in the pyramid
 * - `PriceProvider` / `WalletProvider` — these are per-test concerns. Tests that
 *   need them mock the context module directly (see `Layout.test.tsx`'s
 *   `vi.mock('../context/PriceContext', …)` and `vi.mock('../wallet/WalletContext', …)`),
 *   which keeps the helper free of real network/IndexedDB setup.
 * - Anything else (SettingsPanel, dialogs, etc.) — mocked at the test site.
 *
 * ## Usage
 * ```tsx
 * import { renderWithProviders } from '../test/renderWithProviders'
 *
 * it('renders the layout', () => {
 *   renderWithProviders(<Layout><div>Content</div></Layout>)
 *   expect(screen.getByText('Content')).toBeInTheDocument()
 * })
 *
 * // For routes that need an initial entry:
 * renderWithProviders(<Layout>…</Layout>, { initialEntries: ['/api-docs'] })
 * ```
 */
import type { ReactElement, ReactNode } from 'react'
import { render, type RenderResult } from '@testing-library/react'
import { MemoryRouter, type MemoryRouterProps } from 'react-router-dom'
import { ToastProvider } from '../context/ToastContext'
import { PreferencesProvider } from '../preferences/PreferencesContext'
import { AlertsProvider } from '../hooks/useAlerts'

export interface RenderWithProvidersOptions {
  /** Passed to the wrapping `<MemoryRouter>` (e.g. `initialEntries: ['/api-docs']`). */
  routerProps?: MemoryRouterProps
}

/**
 * Renders `ui` inside the canonical provider pyramid. Accepts optional
 * `<MemoryRouter>` props via `options.routerProps` for tests that need to start
 * at a specific route.
 */
export function renderWithProviders(
  ui: ReactElement,
  options: RenderWithProvidersOptions = {},
): RenderResult {
  return render(ui, {
    wrapper: ({ children }: { children: ReactNode }) => (
      <MemoryRouter {...options.routerProps}>
        <ToastProvider>
          <PreferencesProvider>
            <AlertsProvider>{children}</AlertsProvider>
          </PreferencesProvider>
        </ToastProvider>
      </MemoryRouter>
    ),
  })
}
