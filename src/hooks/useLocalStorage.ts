import { useState, useEffect, useCallback } from 'react'
import {
  readRaw,
  writeRaw,
  remove as removeStorageKey,
  type StorageKey,
} from '../utils/storage'

export interface UseLocalStorageOptions<T> {
  /** Serializer for writing to storage. Defaults to JSON.stringify. */
  serialize?: (value: T) => string
  /** Deserializer for reading from storage. Defaults to JSON.parse. */
  deserialize?: (value: string) => T
  /** Called when a read/write/remove operation fails (e.g. quota exceeded). */
  onError?: (error: Error) => void
}

export interface UseLocalStorageResult<T> {
  /** The current stored value */
  value: T
  /** Update the stored value */
  setValue: (value: T | ((prev: T) => T)) => void
  /** Remove the key from storage */
  remove: () => void
  /** Error message if a read/write operation failed, or null */
  error: string | null
}

/**
 * Returns true when the given error is a storage quota-exceeded error.
 */
export function isQuotaExceededError(e: unknown): boolean {
  if (!(e instanceof Error)) return false
  return (
    e.name === 'QuotaExceededError' ||
    e.name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
    (e as { code?: number }).code === 22 ||
    (e as { code?: number }).code === 1014
  )
}

/**
 * Syncs a state value with localStorage under a **registered** key from
 * `STORAGE_KEYS`. Direct `localStorage` access is banned by ESLint (#1135);
 * this hook routes all reads/writes through `utils/storage.ts` so the key
 * registry + `clearAllData()` stay the single source of truth.
 *
 * Handles read errors (e.g. corrupt data), write errors (e.g. quota exceeded),
 * and cross-tab synchronisation via the `storage` event.
 *
 * @param key - a `StorageKey` from `STORAGE_KEYS` (not an arbitrary string)
 * @param initialValue - Fallback value when no stored value exists or on read error
 * @param options - Optional serialize/deserialize overrides and error callback
 */
export function useLocalStorage<T>(
  key: StorageKey,
  initialValue: T,
  options: UseLocalStorageOptions<T> = {},
): UseLocalStorageResult<T> {
  const { serialize = JSON.stringify, deserialize = JSON.parse, onError } = options
  const [error, setError] = useState<string | null>(null)

  const reportError = useCallback(
    (e: unknown, fallback: string) => {
      const err = e instanceof Error ? e : new Error(fallback)
      const msg = isQuotaExceededError(e)
        ? 'Storage quota exceeded. Your changes were not saved.'
        : err.message || fallback
      setError(msg)
      onError?.(err)
    },
    [onError],
  )

  const read = useCallback((): T => {
    try {
      const raw = readRaw(key)
      if (raw === null) return initialValue
      return deserialize(raw) as T
    } catch (e) {
      reportError(e, 'Failed to read from storage')
      return initialValue
    }
  }, [key, initialValue, deserialize, reportError])

  const [value, setValueInternal] = useState<T>(read)

  // Sync on key change
  useEffect(() => {
    setValueInternal(read())
  }, [key, read])

  // Listen for cross-tab changes
  useEffect(() => {
    const handleStorage = (e: StorageEvent) => {
      if (e.key === key) {
        setValueInternal(read())
      }
    }
    window.addEventListener('storage', handleStorage)
    return () => window.removeEventListener('storage', handleStorage)
  }, [key, read])

  const setValue = useCallback(
    (next: T | ((prev: T) => T)) => {
      setError(null)
      setValueInternal((prev) => {
        const resolved = typeof next === 'function' ? (next as (prev: T) => T)(prev) : next
        try {
          const ok = writeRaw(key, serialize(resolved))
          if (!ok) reportError(new Error('Storage write did not land'), 'Failed to write to storage')
        } catch (e) {
          reportError(e, 'Failed to write to storage')
        }
        return resolved
      })
    },
    [key, serialize, reportError],
  )

  const remove = useCallback(() => {
    try {
      removeStorageKey(key)
      setValueInternal(initialValue)
    } catch (e) {
      reportError(e, 'Failed to remove from storage')
    }
  }, [key, initialValue, reportError])

  return { value, setValue, remove, error }
}
