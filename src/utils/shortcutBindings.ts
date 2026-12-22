/**
 * Custom keyboard-shortcut bindings (#1024, finished in #1151).
 *
 * A binding maps a stable shortcut id (see the definitions in
 * `context/KeyboardShortcutsContext`) to a key string such as 'mod+k' or
 * 'g d'. Persistence goes through `utils/storage.ts` so the rebinding map is
 * covered by the storage inventory and `clearAllData`.
 */

import { readJson, writeJson, STORAGE_KEYS } from './storage'

/** Shortcut id → key combination ('mod+k', 'g d', '?', …). */
export type ShortcutBindings = Record<string, string>

export const DEFAULT_SHORTCUT_BINDINGS: ShortcutBindings = {
  'go-dashboard': 'g d',
  'go-api-docs': 'g a',
  'focus-search': '/',
  'clear-focus': 'escape',
  'view-cards': 'v c',
  'view-table': 'v t',
  'toggle-alerts': 'a',
  'toggle-filters': 'f',
  'toggle-shortcut-help': 'shift+?',
}

function isShortcutBindings(value: unknown): value is ShortcutBindings {
  if (typeof value !== 'object' || value === null) return false
  return Object.entries(value).every(
    ([id, keys]) => typeof id === 'string' && id.length > 0 && typeof keys === 'string' && keys.trim().length > 0,
  )
}

/** Lower-cases and trims a binding so '  G  D ' and 'g d' compare equal. */
export function normalizeShortcutKeys(keys: string): string {
  return keys
    .split('+')
    .map((part) => part.replace(/\s+/g, ' ').trim().toLowerCase())
    .filter((part) => part.length > 0)
    .join('+')
}

/** Reads persisted bindings. Absent or corrupt data yields an empty map. */
export function loadShortcutBindings(): ShortcutBindings {
  return readJson(STORAGE_KEYS.keyboardShortcuts, {}, isShortcutBindings)
}

/** Persists bindings. Returns `false` when storage is unavailable. */
export function saveShortcutBindings(bindings: ShortcutBindings): boolean {
  return writeJson(STORAGE_KEYS.keyboardShortcuts, bindings)
}

/**
 * Effective key string for a shortcut: the user's binding when present, the
 * definition's default otherwise.
 */
export function resolveShortcutKeys(id: string | undefined, defaultKeys: string, bindings: ShortcutBindings): string {
  if (!id) return defaultKeys
  const bound = bindings[id]
  return bound && bound.trim() ? bound : defaultKeys
}

/**
 * Finds key combinations bound to more than one shortcut. Keys are the
 * normalized combinations; values list the ids sharing them.
 */
export function findShortcutBindingConflicts(bindings: ShortcutBindings): Record<string, string[]> {
  const byKey: Record<string, string[]> = {}
  const effective: Record<string, string> = {}
  for (const [id, keys] of Object.entries(DEFAULT_SHORTCUT_BINDINGS)) effective[id] = keys
  for (const [id, keys] of Object.entries(bindings)) effective[id] = keys

  for (const [id, keys] of Object.entries(effective)) {
    const normalized = normalizeShortcutKeys(keys)
    if (!normalized) continue
    ;(byKey[normalized] ??= []).push(id)
  }

  const conflicts: Record<string, string[]> = {}
  for (const [key, ids] of Object.entries(byKey)) {
    if (ids.length > 1) conflicts[key] = ids
  }
  return conflicts
}

/** Human-readable summary of a conflict, for the rejection message. */
export function describeShortcutConflict(key: string, ids: string[]): string {
  return `"${key}" is already bound to ${ids.map((id) => id.replace(/-/g, ' ')).join(' and ')} — pick a different combination.`
}
