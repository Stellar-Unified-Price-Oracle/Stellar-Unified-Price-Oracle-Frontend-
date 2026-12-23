import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { useKeyboardShortcuts, type ShortcutDefinition } from '../hooks/useKeyboardShortcuts'
import { KeyboardShortcutHelp } from '../components/KeyboardShortcutHelp'
import {
  loadShortcutBindings,
  normalizeShortcutKeys,
  resolveShortcutKeys,
  saveShortcutBindings,
  type ShortcutBindings,
} from '../utils/shortcutBindings'

interface KeyboardShortcutsContextValue {
  /** Whether the shortcut help overlay is open */
  helpOpen: boolean
  /** Open the help overlay */
  openHelp: () => void
  /** Close the help overlay */
  closeHelp: () => void
  /** All registered shortcuts (for display in the help overlay) */
  shortcuts: ShortcutDefinition[]
}

const KeyboardShortcutsContext = createContext<KeyboardShortcutsContextValue | null>(null)

export function useKeyboardShortcutsContext(): KeyboardShortcutsContextValue {
  const ctx = useContext(KeyboardShortcutsContext)
  if (!ctx) throw new Error('useKeyboardShortcutsContext must be used within a KeyboardShortcutsProvider')
  return ctx
}

/**
 * Provides app-wide keyboard shortcuts and a help overlay.
 * Must be rendered inside BrowserRouter so useNavigate works.
 */
export function KeyboardShortcutsProvider({ children }: { children: ReactNode }) {
  const navigate = useNavigate()
  const [helpOpen, setHelpOpen] = useState(false)
  // Custom bindings (#1151): loaded once, persisted on every accepted rebind.
  const [bindings, setBindings] = useState<ShortcutBindings>(() => loadShortcutBindings())

  const openHelp = useCallback(() => setHelpOpen(true), [])
  const closeHelp = useCallback(() => setHelpOpen(false), [])

  const shortcuts = useMemo<ShortcutDefinition[]>(
    () => [
      // ── Navigation ──────────────────────────────────────────────────
      {
        id: 'go-dashboard',
        keys: 'g d',
        description: 'Go to Dashboard',
        category: 'Navigation',
        handler: () => navigate('/dashboard'),
      },
      {
        id: 'go-api-docs',
        keys: 'g a',
        description: 'Go to API Docs',
        category: 'Navigation',
        handler: () => navigate('/api-docs'),
      },

      // ── Search / Focus ───────────────────────────────────────────────
      {
        id: 'focus-search',
        keys: '/',
        description: 'Focus search bar',
        category: 'Search',
        handler: () => {
          const searchInput = document.querySelector<HTMLInputElement>(
            'input[type="search"], input[placeholder*="Search"], input[placeholder*="search"]',
          )
          if (searchInput) {
            searchInput.focus()
            searchInput.select()
          }
        },
      },
      {
        id: 'clear-focus',
        keys: 'Escape',
        description: 'Clear focus / close modals',
        category: 'Search',
        handler: () => {
          const el = document.activeElement as HTMLElement | null
          if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA')) {
            el.blur()
          }
        },
        ignoreInputs: true,
      },

      // ── View toggles ─────────────────────────────────────────────────
      {
        id: 'view-cards',
        keys: 'v c',
        description: 'Switch to Card view',
        category: 'View',
        handler: () => {
          const btn = document.querySelector<HTMLButtonElement>('[aria-label="Card view"]')
          btn?.click()
        },
      },
      {
        id: 'view-table',
        keys: 'v t',
        description: 'Switch to Table view',
        category: 'View',
        handler: () => {
          const btn = document.querySelector<HTMLButtonElement>('[aria-label="Table view"]')
          btn?.click()
        },
      },

      // ── Panels ───────────────────────────────────────────────────────
      {
        id: 'toggle-alerts',
        keys: 'a',
        description: 'Toggle alerts panel',
        category: 'Panels',
        handler: () => {
          const btn = document.querySelector<HTMLButtonElement>('[aria-label*="alerts" i], [aria-label*="Alerts" i]')
          btn?.click()
        },
      },
      {
        id: 'toggle-filters',
        keys: 'f',
        description: 'Toggle filter panel',
        category: 'Panels',
        handler: () => {
          const btn = document.querySelector<HTMLButtonElement>('[aria-label*="filter" i], [aria-label*="Filter" i]')
          btn?.click()
        },
      },

      // ── Help ─────────────────────────────────────────────────────────
      {
        // '?' is a shifted character: real keyboards report it with
        // shiftKey=true, synthetic presses (e.g. Playwright's
        // keyboard.press('?')) without. The matcher tolerates either, and
        // registering with shift keeps the help overlay showing Shift+? keycaps.
        id: 'toggle-shortcut-help',
        keys: 'shift+?',
        description: 'Show keyboard shortcut help',
        category: 'Help',
        handler: () => setHelpOpen((prev) => !prev),
      },
    ],
    [navigate],
  )

  useKeyboardShortcuts(shortcuts, bindings)

  /**
   * Accepts a rebind unless the combination already resolves to another
   * shortcut. Rejections surface as a message in the help overlay rather than
   * silently overwriting the earlier binding.
   */
  const rebindShortcut = useCallback(
    (id: string, keys: string) => {
      const normalized = normalizeShortcutKeys(keys)
      if (!normalized) return false
      const conflict = shortcuts.some(
        (s) =>
          s.id !== undefined &&
          s.id !== id &&
          normalizeShortcutKeys(resolveShortcutKeys(s.id, s.keys, bindings)) === normalized,
      )
      if (conflict) return false
      const next = { ...bindings, [id]: normalized }
      setBindings(next)
      saveShortcutBindings(next)
      return true
    },
    [bindings, shortcuts],
  )

  const resetShortcutBindings = useCallback(() => {
    setBindings({})
    saveShortcutBindings({})
  }, [])

  const value = useMemo<KeyboardShortcutsContextValue>(
    () => ({ helpOpen, openHelp, closeHelp, shortcuts }),
    [helpOpen, openHelp, closeHelp, shortcuts],
  )

  return (
    <KeyboardShortcutsContext.Provider value={value}>
      {children}
      {helpOpen && (
        <KeyboardShortcutHelp
          shortcuts={shortcuts}
          onClose={closeHelp}
          bindings={bindings}
          onRebind={rebindShortcut}
          onReset={resetShortcutBindings}
        />
      )}
    </KeyboardShortcutsContext.Provider>
  )
}
