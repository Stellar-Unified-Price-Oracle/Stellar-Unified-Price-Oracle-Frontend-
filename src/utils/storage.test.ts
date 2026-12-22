import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { idbCache } from '../hooks/useIndexedDB'
import {
  STORAGE_KEYS,
  SESSION_STORAGE_KEYS,
  STORAGE_INVENTORY,
  clearAllData,
  readJson,
  readRaw,
  readRawResult,
  readSessionRaw,
  remove,
  removeSession,
  writeJson,
  writeRaw,
  writeSessionRaw,
} from './storage'

beforeEach(() => {
  localStorage.clear()
  sessionStorage.clear()
  idbCache._reset()
  idbCache._disableSyncQueue()
  vi.clearAllMocks()
})

afterEach(() => {
  idbCache._reset()
  vi.restoreAllMocks()
})

describe('readRaw / writeRaw', () => {
  it('round-trips a string', () => {
    writeRaw(STORAGE_KEYS.analyticsOptOut, '1')
    expect(readRaw(STORAGE_KEYS.analyticsOptOut)).toBe('1')
  })

  it('returns null for an absent key', () => {
    expect(readRaw(STORAGE_KEYS.analyticsOptOut)).toBeNull()
  })

  it('returns null instead of throwing when storage is unavailable', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('SecurityError')
    })
    expect(readRaw(STORAGE_KEYS.theme)).toBeNull()
    expect(readRawResult(STORAGE_KEYS.theme)).toEqual({ available: false, value: null })
  })

  it('distinguishes an absent key from unavailable storage', () => {
    expect(readRawResult(STORAGE_KEYS.theme)).toEqual({ available: true, value: null })
  })

  it('swallows write failures', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('QuotaExceededError')
    })
    expect(() => writeRaw(STORAGE_KEYS.theme, 'dark')).not.toThrow()
  })
})

describe('readJson / writeJson', () => {
  it('round-trips a value', () => {
    writeJson(STORAGE_KEYS.alerts, [{ id: 'a' }])
    expect(readJson(STORAGE_KEYS.alerts, [])).toEqual([{ id: 'a' }])
  })

  it('falls back when the key is absent', () => {
    expect(readJson(STORAGE_KEYS.alerts, ['fallback'])).toEqual(['fallback'])
  })

  it('falls back on malformed JSON rather than throwing', () => {
    writeRaw(STORAGE_KEYS.alerts, '{not json')
    expect(readJson(STORAGE_KEYS.alerts, [])).toEqual([])
  })

  it('falls back when the validator rejects the parsed shape', () => {
    writeJson(STORAGE_KEYS.alerts, { nope: true })
    const isArray = (v: unknown): v is string[] => Array.isArray(v)
    expect(readJson(STORAGE_KEYS.alerts, ['fallback'], isArray)).toEqual(['fallback'])
  })

  it('accepts values the validator approves', () => {
    writeJson(STORAGE_KEYS.alerts, ['ok'])
    const isArray = (v: unknown): v is string[] => Array.isArray(v)
    expect(readJson(STORAGE_KEYS.alerts, [], isArray)).toEqual(['ok'])
  })
})

describe('remove', () => {
  it('deletes a single key', () => {
    writeRaw(STORAGE_KEYS.theme, 'dark')
    remove(STORAGE_KEYS.theme)
    expect(readRaw(STORAGE_KEYS.theme)).toBeNull()
  })
})

describe('sessionStorage helpers', () => {
  it('round-trips a session string', () => {
    writeSessionRaw(SESSION_STORAGE_KEYS.wsLeaderTabId, 'tab-123')
    expect(readSessionRaw(SESSION_STORAGE_KEYS.wsLeaderTabId)).toBe('tab-123')
  })

  it('returns null for an absent session key', () => {
    expect(readSessionRaw(SESSION_STORAGE_KEYS.wsLeaderTabId)).toBeNull()
  })

  it('removeSession deletes a single session key', () => {
    writeSessionRaw(SESSION_STORAGE_KEYS.apiVersionWarningDismissed, '1.2.3')
    removeSession(SESSION_STORAGE_KEYS.apiVersionWarningDismissed)
    expect(readSessionRaw(SESSION_STORAGE_KEYS.apiVersionWarningDismissed)).toBeNull()
  })
})

describe('clearAllData', () => {
  it('removes every registered localStorage key', async () => {
    for (const key of Object.values(STORAGE_KEYS)) writeRaw(key, 'x')

    await clearAllData()

    for (const key of Object.values(STORAGE_KEYS)) {
      expect(readRaw(key)).toBeNull()
    }
  })

  it('removes every key listed in STORAGE_INVENTORY.localStorage', async () => {
    for (const entry of STORAGE_INVENTORY.localStorage) {
      writeRaw(entry.key, 'x')
    }

    await clearAllData()

    for (const entry of STORAGE_INVENTORY.localStorage) {
      expect(readRaw(entry.key)).toBeNull()
    }
  })

  it('does NOT touch sessionStorage (tab-scoped, cleared on tab close)', async () => {
    writeSessionRaw(SESSION_STORAGE_KEYS.wsLeaderTabId, 'tab-123')
    await clearAllData()
    expect(readSessionRaw(SESSION_STORAGE_KEYS.wsLeaderTabId)).toBe('tab-123')
  })

  it('leaves keys the app does not own alone', async () => {
    localStorage.setItem('unrelated-third-party-key', 'keep me')
    await clearAllData()
    expect(localStorage.getItem('unrelated-third-party-key')).toBe('keep me')
  })

  it('clears the IndexedDB caches', async () => {
    await idbCache.set('prices', 'btc', { price: 50000 })
    await idbCache.set('history', 'btc:123', { points: [1, 2] })
    await idbCache.set('preferences', 'preferences', { theme: 'dark' })

    await clearAllData()

    expect(await idbCache.get('prices', 'btc')).toBeNull()
    expect(await idbCache.get('history', 'btc:123')).toBeNull()
    expect(await idbCache.get('preferences', 'preferences')).toBeNull()
  })
})

describe('inventory drift guards', () => {
  it('every STORAGE_KEYS value appears in STORAGE_INVENTORY.localStorage', () => {
    const inventoried = new Set(STORAGE_INVENTORY.localStorage.map((e) => e.key))
    const missing = Object.values(STORAGE_KEYS).filter((k) => !inventoried.has(k))
    expect(missing).toEqual([])
  })

  it('every STORAGE_INVENTORY.localStorage entry exists in STORAGE_KEYS', () => {
    const registered = new Set<string>(Object.values(STORAGE_KEYS))
    const extra = STORAGE_INVENTORY.localStorage.map((e) => e.key).filter((k) => !registered.has(k))
    expect(extra).toEqual([])
  })

  it('every SESSION_STORAGE_KEYS value appears in STORAGE_INVENTORY.sessionStorage', () => {
    const inventoried = new Set(STORAGE_INVENTORY.sessionStorage.map((e) => e.key))
    const missing = Object.values(SESSION_STORAGE_KEYS).filter((k) => !inventoried.has(k))
    expect(missing).toEqual([])
  })

  it('every STORAGE_INVENTORY.sessionStorage entry exists in SESSION_STORAGE_KEYS', () => {
    const registered = new Set<string>(Object.values(SESSION_STORAGE_KEYS))
    const extra = STORAGE_INVENTORY.sessionStorage.map((e) => e.key).filter((k) => !registered.has(k))
    expect(extra).toEqual([])
  })
})

describe('storage policy', () => {
  it('registers no token/secret/credential-shaped localStorage keys', () => {
    // Guards against a token/secret/credential key being added without review.
    // Note: sessionStorage is exempt for `botSecrets` (session-only, cleared on
    // tab close — documented in DATA_INVENTORY and enforced by the storage policy).
    const forbidden = /token|secret|password|credential|apikey|api_key|session|auth/i
    for (const key of Object.values(STORAGE_KEYS)) {
      expect(key).not.toMatch(forbidden)
    }
  })
})
