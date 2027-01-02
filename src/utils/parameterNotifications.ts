/**
 * @file Parameter watch & subscription notifications helper (#852).
 *
 * Provides persistence and change detection for system parameter watch subscriptions.
 */
import type { ParameterRecord } from '../types'
import { STORAGE_KEYS, readRaw, writeRaw } from './storage'

export const WATCHED_PARAMS_STORAGE_KEY = STORAGE_KEYS.watchedParameters
export const WATCHED_SNAPSHOTS_STORAGE_KEY = STORAGE_KEYS.watchedParameterSnapshots

export interface ParameterSnapshot {
  lastChangedAt: number | null
  currentValue: string
  label: string
}

export interface WatchedParameterChange {
  key: string
  label: string
  previousValue: string
  newValue: string
  changedAt: number | null
  detectedAt: number
}

function safeGetItem(key: typeof STORAGE_KEYS.watchedParameters | typeof STORAGE_KEYS.watchedParameterSnapshots): string | null {
  return readRaw(key)
}

function safeSetItem(
  key: typeof STORAGE_KEYS.watchedParameters | typeof STORAGE_KEYS.watchedParameterSnapshots,
  value: string,
): void {
  writeRaw(key, value)
}

/**
 * Loads the list of watched parameter keys from persistent storage.
 */
export function getStoredWatchedKeys(): string[] {
  const raw = safeGetItem(STORAGE_KEYS.watchedParameters)
  if (!raw) return []
  try {
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed.filter((k): k is string => typeof k === 'string') : []
  } catch {
    return []
  }
}

/**
 * Persists the list of watched parameter keys to storage.
 */
export function setStoredWatchedKeys(keys: string[]): void {
  safeSetItem(STORAGE_KEYS.watchedParameters, JSON.stringify(Array.from(new Set(keys))))
}

/**
 * Loads cached parameter snapshots from persistent storage.
 */
export function getStoredSnapshots(): Record<string, ParameterSnapshot> {
  const raw = safeGetItem(STORAGE_KEYS.watchedParameterSnapshots)
  if (!raw) return {}
  try {
    const parsed = JSON.parse(raw)
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {}
  } catch {
    return {}
  }
}

/**
 * Persists parameter snapshots to storage.
 */
export function setStoredSnapshots(snapshots: Record<string, ParameterSnapshot>): void {
  safeSetItem(STORAGE_KEYS.watchedParameterSnapshots, JSON.stringify(snapshots))
}

/**
 * Compares current parameter records against stored snapshots for all watched parameters.
 */
export function detectWatchedChanges(
  records: readonly ParameterRecord[],
  watchedKeys: ReadonlySet<string>,
  previousSnapshots: Record<string, ParameterSnapshot>,
  detectedAt: number = Date.now(),
): {
  changes: WatchedParameterChange[]
  updatedSnapshots: Record<string, ParameterSnapshot>
} {
  const changes: WatchedParameterChange[] = []
  const updatedSnapshots: Record<string, ParameterSnapshot> = { ...previousSnapshots }

  for (const record of records) {
    if (!watchedKeys.has(record.key)) {
      continue
    }

    const prev = previousSnapshots[record.key]
    const currentSnapshot: ParameterSnapshot = {
      lastChangedAt: record.lastChangedAt,
      currentValue: record.currentValue,
      label: record.label,
    }

    if (prev) {
      const valueChanged = prev.currentValue !== record.currentValue
      const timeChanged =
        record.lastChangedAt !== null &&
        prev.lastChangedAt !== null &&
        record.lastChangedAt > prev.lastChangedAt

      if (valueChanged || timeChanged) {
        changes.push({
          key: record.key,
          label: record.label,
          previousValue: prev.currentValue,
          newValue: record.currentValue,
          changedAt: record.lastChangedAt,
          detectedAt,
        })
      }
    }

    updatedSnapshots[record.key] = currentSnapshot
  }

  return { changes, updatedSnapshots }
}
