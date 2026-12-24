import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { ShortcutDefinition } from '../hooks/useKeyboardShortcuts'
import { KeyboardShortcutHelp } from './KeyboardShortcutHelp'

afterEach(() => cleanup())

const shortcuts: ShortcutDefinition[] = [
  { id: 'go-dashboard', keys: 'g d', description: 'Go to Dashboard', category: 'Navigation', handler: () => {} },
  { id: 'focus-search', keys: '/', description: 'Focus search bar', category: 'Search', handler: () => {} },
]

describe('KeyboardShortcutHelp rebinding (#1151)', () => {
  it('shows the effective binding, including a custom one that survived reload', () => {
    render(
      <KeyboardShortcutHelp
        shortcuts={shortcuts}
        onClose={vi.fn()}
        bindings={{ 'go-dashboard': 'g x' }}
        onRebind={vi.fn(() => true)}
      />,
    )
    expect(screen.getByRole('dialog', { name: 'Keyboard shortcuts' })).toBeInTheDocument()
    expect(screen.getAllByText('X').length).toBeGreaterThan(0)
  })

  it('rejects a conflicting binding with a message and keeps the overlay open', () => {
    const onRebind = vi.fn(() => false)
    render(
      <KeyboardShortcutHelp shortcuts={shortcuts} onClose={vi.fn()} bindings={{}} onRebind={onRebind} />,
    )

    fireEvent.click(screen.getByRole('button', { name: /^Rebind Focus search bar/ }))
    const input = screen.getByRole('textbox', { name: 'New key combination for Focus search bar' })
    fireEvent.change(input, { target: { value: 'g d' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))

    expect(onRebind).toHaveBeenCalledWith('focus-search', 'g d')
    expect(screen.getByRole('alert')).toHaveTextContent(/already bound to another shortcut/)
    expect(screen.getByRole('dialog', { name: 'Keyboard shortcuts' })).toBeInTheDocument()
  })

  it('applies an accepted binding and offers resetting to defaults', () => {
    const onRebind = vi.fn(() => true)
    const onReset = vi.fn()
    render(
      <KeyboardShortcutHelp shortcuts={shortcuts} onClose={vi.fn()} bindings={{}} onRebind={onRebind} onReset={onReset} />,
    )

    fireEvent.click(screen.getByRole('button', { name: /^Rebind Go to Dashboard/ }))
    fireEvent.change(screen.getByRole('textbox', { name: 'New key combination for Go to Dashboard' }), {
      target: { value: 'g x' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(onRebind).toHaveBeenCalledWith('go-dashboard', 'g x')
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Reset to defaults' }))
    expect(onReset).toHaveBeenCalledTimes(1)
  })
})
