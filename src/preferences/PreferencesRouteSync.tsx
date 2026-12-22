import { useEffect, useRef } from 'react'
import { useLocation } from 'react-router-dom'
import { usePreferences } from './PreferencesContext'

/**
 * Clears the preferences undo history whenever the route changes.
 *
 * Split out of {@link PreferencesProvider} so the provider does not depend on
 * a Router being mounted around it (#1141). The provider used to call
 * `useLocation()` directly, which threw `useLocation() may be used only in the
 * context of a <Router>` in production (where `<PreferencesProvider>` wraps
 * `<BrowserRouter>`) and in every test that mounts an alerts subtree inside
 * `PreferencesProvider` without a `<MemoryRouter>`.
 *
 * Render this component **inside** both `<BrowserRouter>` and
 * `<PreferencesProvider>`, e.g.:
 *
 * ```tsx
 * <PreferencesProvider>
 *   <BrowserRouter>
 *     <PreferencesRouteSync />
 *     <App />
 *   </BrowserRouter>
 * </PreferencesProvider>
 * ```
 *
 * It renders nothing — the only reason it is a component and not a hook is
 * that it needs `usePreferences()`, which is only available below the provider.
 */
export function PreferencesRouteSync(): null {
  const location = useLocation()
  const { clearHistory } = usePreferences()
  const prevPathRef = useRef(location.pathname)

  useEffect(() => {
    if (prevPathRef.current !== location.pathname) {
      clearHistory()
      prevPathRef.current = location.pathname
    }
  }, [location.pathname, clearHistory])

  return null
}
