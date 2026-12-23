import { useEffect, useRef, useState, type ReactElement } from 'react'
import { createPortal } from 'react-dom'
import type { ShortcutDefinition } from '../hooks/useKeyboardShortcuts'
import type { ShortcutBindings } from '../utils/shortcutBindings'
import { normalizeShortcutKeys, resolveShortcutKeys } from '../utils/shortcutBindings'

interface KeyboardShortcutHelpProps {
  shortcuts: ShortcutDefinition[]
  onClose: () => void
  /** Persisted custom bindings (id → keys), applied over each shortcut's default. */
  bindings?: ShortcutBindings
  /** Attempts a rebind; returns `false` when the combination is rejected. */
  onRebind?: (id: string, keys: string) => boolean
  /** Clears every custom binding. */
  onReset?: () => void
}

function formatKeys(keys: string): string[] {
  return keys.split('+').map((k) => {
    switch (k.toLowerCase().trim()) {
      case 'ctrl':
        return 'Ctrl'
      case 'shift':
        return 'Shift'
      case 'alt':
        return 'Alt'
      case 'meta':
      case 'cmd':
      case 'mod':
        return '⌘'
      case 'escape':
        return 'Esc'
      case 'arrowup':
        return '↑'
      case 'arrowdown':
        return '↓'
      case 'arrowleft':
        return '←'
      case 'arrowright':
        return '→'
      case ' ':
        return 'Space'
      default:
        return k.toUpperCase().trim()
    }
  })
}

function KeyChip({ keys }: { keys: string }) {
  // Handle sequences like 'g d'
  const parts = keys.trim().split(' ')
  return (
    <span className="flex items-center gap-1">
      {parts.map((part, i) => (
        <span key={i} className="flex items-center gap-0.5">
          {i > 0 && <span className="text-gray-500 text-xs mx-0.5">then</span>}
          {formatKeys(part).map((k, j) => (
            <kbd
              key={j}
              className="inline-flex items-center justify-center min-w-[1.5rem] px-1.5 py-0.5 text-xs font-mono font-medium bg-gray-800 border border-gray-600 rounded text-gray-200 shadow-sm"
            >
              {k}
            </kbd>
          ))}
        </span>
      ))}
    </span>
  )
}

export function KeyboardShortcutHelp({
  shortcuts,
  onClose,
  bindings = {},
  onRebind,
  onReset,
}: KeyboardShortcutHelpProps): ReactElement {
  const overlayRef = useRef<HTMLDivElement>(null)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [draft, setDraft] = useState('')
  const [rejection, setRejection] = useState<string | null>(null)

  // Close on Escape or click-outside
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        e.preventDefault()
        onClose()
      }
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [onClose])

  // Focus the overlay when it mounts
  useEffect(() => {
    overlayRef.current?.focus()
  }, [])

  const grouped = shortcuts.reduce<Record<string, ShortcutDefinition[]>>((acc, s) => {
    const cat = s.category ?? 'General'
    if (!acc[cat]) acc[cat] = []
    acc[cat].push(s)
    return acc
  }, {})

  const startEditing = (id: string, keys: string) => {
    setRejection(null)
    setEditingId(id)
    setDraft(keys)
  }

  const applyDraft = (id: string) => {
    const keys = normalizeShortcutKeys(draft)
    if (!keys || !onRebind) {
      setEditingId(null)
      return
    }
    if (!onRebind(id, keys)) {
      setRejection(`Rejected: "${keys}" is already bound to another shortcut — pick a different combination.`)
      return
    }
    setRejection(null)
    setEditingId(null)
    setDraft('')
  }

  return createPortal(
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Keyboard shortcuts"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" aria-hidden="true" />

      {/* Panel */}
      <div
        ref={overlayRef}
        tabIndex={-1}
        className="relative bg-gray-900 border border-gray-700 rounded-2xl shadow-2xl w-full max-w-lg max-h-[80vh] overflow-y-auto outline-none"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-800 sticky top-0 bg-gray-900 rounded-t-2xl">
          <div className="flex items-center gap-2">
            <svg
              className="w-5 h-5 text-cyan-400"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
            </svg>
            <h2 className="text-base font-semibold text-white">Keyboard Shortcuts</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close keyboard shortcuts"
            className="p-1.5 rounded-lg text-gray-400 hover:text-white hover:bg-gray-800 transition-colors"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Content */}
        <div className="p-5 space-y-5">
          {rejection && (
            <p role="alert" className="text-xs text-red-400 border border-red-800 rounded px-2 py-1.5">
              {rejection}
            </p>
          )}
          {Object.entries(grouped).map(([category, items]) => (
            <section key={category}>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-gray-500 mb-2">{category}</h3>
              <ul className="space-y-1">
                {items.map((s, i) => {
                  const keys = resolveShortcutKeys(s.id, s.keys, bindings)
                  return (
                    <li
                      key={i}
                      className="flex items-center justify-between gap-4 py-1.5 px-2 rounded-lg hover:bg-gray-800/50"
                    >
                      <span className="text-sm text-gray-300">{s.description}</span>
                      {editingId === s.id ? (
                        <span className="flex items-center gap-1">
                          <input
                            autoFocus
                            value={draft}
                            onChange={(e) => setDraft(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault()
                                applyDraft(s.id as string)
                              }
                              if (e.key === 'Escape') {
                                setEditingId(null)
                                setDraft('')
                              }
                            }}
                            aria-label={`New key combination for ${s.description}`}
                            className="w-32 bg-gray-800 border border-gray-600 rounded px-2 py-0.5 text-xs font-mono text-gray-100"
                          />
                          <button
                            type="button"
                            onClick={() => applyDraft(s.id as string)}
                            className="text-xs text-cyan-400 hover:text-cyan-300"
                          >
                            Save
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingId(null)
                              setDraft('')
                            }}
                            className="text-xs text-gray-400 hover:text-gray-200"
                          >
                            Cancel
                          </button>
                        </span>
                      ) : (
                        <span className="flex items-center gap-2">
                          <KeyChip keys={keys} />
                          {s.id && onRebind && (
                            <button
                              type="button"
                              onClick={() => startEditing(s.id as string, keys)}
                              aria-label={`Rebind ${s.description}, currently ${keys}`}
                              className="text-[10px] uppercase tracking-wide text-gray-500 hover:text-gray-300 border border-gray-700 rounded px-1"
                            >
                              Edit
                            </button>
                          )}
                        </span>
                      )}
                    </li>
                  )
                })}
              </ul>
            </section>
          ))}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-gray-800 flex flex-wrap items-center justify-between gap-2 text-xs text-gray-500 rounded-b-2xl">
          <span>
            Press{' '}
            <kbd className="inline-flex px-1 py-0.5 bg-gray-800 border border-gray-600 rounded text-gray-300 font-mono">
              ?
            </kbd>{' '}
            to toggle this help
          </span>
          {onReset && (
            <button type="button" onClick={onReset} className="underline underline-offset-2 hover:text-gray-300">
              Reset to defaults
            </button>
          )}
        </div>
      </div>
    </div>,
    document.body,
  )
}
