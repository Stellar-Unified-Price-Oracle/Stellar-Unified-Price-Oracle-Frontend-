import { afterEach, describe, expect, it } from 'vitest'
import {
  DEFAULT_SHORTCUT_BINDINGS,
  describeShortcutConflict,
  findShortcutBindingConflicts,
  loadShortcutBindings,
  normalizeShortcutKeys,
  resolveShortcutKeys,
  saveShortcutBindings,
} from './shortcutBindings'

afterEach(() => {
  localStorage.clear()
})

describe('shortcutBindings', () => {
  it('round-trips a rebind so it survives a reload', () => {
    expect(saveShortcutBindings({ 'go-dashboard': 'g x' })).toBe(true)
    expect(loadShortcutBindings()).toEqual({ 'go-dashboard': 'g x' })
  })

  it('falls back to an empty map on corrupt payloads', () => {
    localStorage.setItem('preferences.keyboardShortcuts', JSON.stringify({ 'go-dashboard': 7 }))
    expect(loadShortcutBindings()).toEqual({})
  })

  it('resolves a shortcut to its binding, or its default when unbound', () => {
    expect(resolveShortcutKeys('focus-search', '/', { 'focus-search': 'mod+p' })).toBe('mod+p')
    expect(resolveShortcutKeys('focus-search', '/', {})).toBe('/')
    expect(resolveShortcutKeys(undefined, 'g d', { 'go-dashboard': 'g x' })).toBe('g d')
  })

  it('normalizes whitespace and casing before comparing', () => {
    expect(normalizeShortcutKeys('  G   D ')).toBe('g d')
    expect(normalizeShortcutKeys('Shift+?')).toBe('shift+?')
  })

  it('detects conflicts across bindings and defaults', () => {
    // Rebinding two actions onto the same combination is a conflict…
    expect(findShortcutBindingConflicts({ 'go-dashboard': 'mod+p', 'focus-search': 'mod+p' })).toHaveProperty('mod+p')
    // …as is colliding with a still-default binding.
    expect(findShortcutBindingConflicts({ 'go-dashboard': '/' })).toHaveProperty('/')
    // Defaults alone never conflict.
    expect(findShortcutBindingConflicts({})).toEqual({})
    expect(Object.keys(DEFAULT_SHORTCUT_BINDINGS)).not.toHaveLength(0)
  })

  it('describes a conflict in a user-readable sentence', () => {
    const text = describeShortcutConflict('mod+p', ['go-dashboard', 'focus-search'])
    expect(text).toContain('"mod+p"')
    expect(text).toContain('go dashboard')
  })
})
