/**
 * Property tests for `durableWrites.ts` (#1145).
 *
 * ## The property
 *
 * "The last successful write always wins."
 *
 * If the outbox contains a queued retry for key K, and a fresh write to K
 * succeeds before that retry runs, the fresh value must survive — the stale
 * queued write must not clobber it.
 *
 * ## The two cases covered
 *
 * 1. **Supersede path** — a successful write to K clears any pending entry for
 *    K (via `clearPending` + the `superseded` set). The queued retry, when it
 *    eventually runs, is discarded. The fresh value survives.
 * 2. **Replay path** — when the fresh write itself fails, the outbox replays.
 *    If storage has recovered by then, the replayed value lands. If storage
 *    has not recovered, the outbox keeps the *most recent* failed value —
 *    enqueue overwrites by key, so an older failed payload never beats a newer
 *    one.
 *
 * Both properties run against the real `durableWrites` module with a mocked
 * `localStorage` — no property relies on internal state (no `pending` access),
 * only on the observable behaviour of `persistDurable`, `flushPendingWrites`,
 * `getPendingWrites`, and `readRaw`.
 *
 * ## Statelessness
 *
 * Vitest's `beforeEach` runs once per `it`, **not** once per generated
 * iteration. Every property body therefore calls `_resetDurableWrites()`,
 * clears storage, and clears `idbCache` at the top — otherwise a write from
 * iteration N bleeds into iteration N+1 and the property fails for reasons
 * unrelated to the property.
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import fc from 'fast-check'
import { idbCache } from '../hooks/useIndexedDB'
import { STORAGE_KEYS, readRaw } from './storage'
import {
  persistDurable,
  flushPendingWrites,
  getPendingWrites,
  _resetDurableWrites,
} from './durableWrites'

/** Fail every `localStorage.setItem` call until the returned spy is restored. */
function failStorageWrites() {
  return vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new DOMException('quota exceeded', 'QuotaExceededError')
  })
}

/**
 * Runs after each top-level `it`, matching `durableWrites.test.ts`. Re-enables
 * any spied methods and drops the module-level state so a subsequent property
 * run starts clean.
 */
afterEach(() => {
  vi.restoreAllMocks()
  _resetDurableWrites()
})

beforeEach(() => {
  localStorage.clear()
  idbCache._reset()
  _resetDurableWrites()
})

/** Reset the module and storage between generated iterations. */
async function resetBetweenIterations(): Promise<void> {
  vi.restoreAllMocks()
  _resetDurableWrites()
  localStorage.clear()
  await idbCache.clear('preferences')
}

describe('durableWrites: last successful write wins', () => {
  it('a fresh successful write supersedes any queued retry for the same key', async () => {
    await fc.assert(
      fc.asyncProperty(
        // Two distinct JSON-safe payloads: the failed one, then the fresh one.
        fc.jsonValue(),
        fc.jsonValue(),
        async (failedValue, freshValue) => {
          // Both must be JSON-serializable (fc.jsonValue guarantees this).
          // We can only compare when both round-trip cleanly.
          const freshSerialized = JSON.stringify(freshValue)
          if (typeof freshSerialized !== 'string') return

          await resetBetweenIterations()

          // 1. Storage fails: the first write is queued.
          const quota = failStorageWrites()
          const firstResult = persistDurable(STORAGE_KEYS.alerts, failedValue)
          // Sanity: the write must have failed (mock still active).
          expect(firstResult).toBe(false)
          expect(getPendingWrites()).toHaveLength(1)
          quota.mockRestore()

          // 2. Storage recovers and a fresh write lands for the same key.
          const secondResult = persistDurable(STORAGE_KEYS.alerts, freshValue)
          expect(secondResult).toBe(true)

          // 3. Flush any surviving pending write. The stale failed write must
          //    NOT clobber the fresh one.
          await flushPendingWrites()

          // 4. The last successful write wins.
          expect(readRaw(STORAGE_KEYS.alerts)).toBe(freshSerialized)
          expect(getPendingWrites()).toEqual([])
        },
      ),
      { numRuns: 50 },
    )
  })

  it('a queued write is discarded when a later successful write lands for the same key (supersede set)', async () => {
    await fc.assert(
      fc.asyncProperty(fc.jsonValue(), async (staleValue) => {
        const staleSerialized = JSON.stringify(staleValue)
        if (typeof staleSerialized !== 'string') return

        await resetBetweenIterations()

        // Fail, then queue, then succeed — same key. Use a fixed sentinel for
        // the fresh value so the assertion can be exact.
        const quota = failStorageWrites()
        persistDurable(STORAGE_KEYS.alertHistory, staleValue)
        quota.mockRestore()

        const FRESH = [{ id: 'fresh' }] as const
        const freshResult = persistDurable(STORAGE_KEYS.alertHistory, FRESH)
        expect(freshResult).toBe(true)

        await flushPendingWrites()

        // The fresh value — not the stale queued one — is what's stored.
        expect(readRaw(STORAGE_KEYS.alertHistory)).toBe(JSON.stringify(FRESH))
      }),
      { numRuns: 30 },
    )
  })

  it('when both writes fail, the outbox holds the most recent failed value (newer wins)', async () => {
    await fc.assert(
      fc.asyncProperty(fc.jsonValue(), fc.jsonValue(), async (first, second) => {
        const secondSerialized = JSON.stringify(second)
        if (typeof secondSerialized !== 'string') return

        await resetBetweenIterations()

        const quota = failStorageWrites()
        persistDurable(STORAGE_KEYS.alerts, first)
        persistDurable(STORAGE_KEYS.alerts, second)
        quota.mockRestore()

        // The outbox is last-write-wins by key: the second failed value is
        // what gets queued (overwriting the first).
        const pending = getPendingWrites()
        expect(pending).toHaveLength(1)
        expect(pending[0].serialized).toBe(secondSerialized)

        // When storage recovers and we flush, the second value lands.
        await flushPendingWrites()
        expect(readRaw(STORAGE_KEYS.alerts)).toBe(secondSerialized)
      }),
      { numRuns: 30 },
    )
  })

  it('a failed write never overwrites a value already persisted to storage', async () => {
    await fc.assert(
      fc.asyncProperty(fc.jsonValue(), fc.jsonValue(), async (savedValue, queuedValue) => {
        const savedSerialized = JSON.stringify(savedValue)
        const queuedSerialized = JSON.stringify(queuedValue)
        if (typeof savedSerialized !== 'string' || typeof queuedSerialized !== 'string') return

        await resetBetweenIterations()

        // 1. A value lands successfully.
        expect(persistDurable(STORAGE_KEYS.alerts, savedValue)).toBe(true)
        expect(readRaw(STORAGE_KEYS.alerts)).toBe(savedSerialized)

        // 2. A subsequent write FAILS.
        const quota = failStorageWrites()
        const result = persistDurable(STORAGE_KEYS.alerts, queuedValue)
        expect(result).toBe(false)
        quota.mockRestore()

        // 3. The outbox has the failed write queued, but the persisted value
        //    is unchanged — the failure didn't clobber what was already saved.
        expect(getPendingWrites()).toHaveLength(1)
        expect(readRaw(STORAGE_KEYS.alerts)).toBe(savedSerialized)

        // 4. Flushing replays the queued write (storage has recovered).
        await flushPendingWrites()
        expect(readRaw(STORAGE_KEYS.alerts)).toBe(queuedSerialized)
      }),
      { numRuns: 30 },
    )
  })
})
