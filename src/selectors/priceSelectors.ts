/**
 * Memoized selectors for the price list (#1134).
 *
 * ## Why this file exists
 *
 * `Dashboard` and `PriceTableView` filter + sort the price array on every
 * render. With prices ticking every few seconds and 50+ pairs, that's a
 * non-trivial allocation per render, and it defeats every `memo()` child
 * whose props include the sorted array. `AGENTS.md` names `selectors/` as
 * the memoized-selector layer — this is where the sort/filter work lives so
 * the components can stay dumb.
 *
 * ## Memoization contract
 *
 * - Every selector in this module returns the **same array identity** for the
 *   same input reference. `PriceTableView` wraps its row list in a
 *   `useMemo`, but that only helps if the selector it delegates to is also
 *   stable — otherwise the memo re-runs and the `memo()` on the table row
 *   (which receives the sorted list) is defeated too.
 *
 * - Selectors with extra parameters (sort key, sort direction, top-N count)
 *   use a **factory** (`selectSortedPricesByKey(items, key, dir)` is a single
 *   call because the key/dir are primitives, but `makeSelectTopMovers(count)`
 *   returns a stable selector for a fixed `count`). A plain function that
 *   takes `(items, count)` and calls `createSelector` internally would mint
 *   a fresh cache on every call, which is worse than no memoization.
 *
 * - `Date.now()`-dependent selectors (`selectStaleAssets`) take `now` as an
 *   explicit parameter so the function is pure and the cache key includes
 *   it. Callers pass `Date.now()` at the point they want the "now" anchored;
 *   passing nothing means "compute against the current clock", which is
 *   correct but not memoized across renders (the timestamp changes).
 *
 * Reference-stability tests live in `priceSelectors.test.ts`; the property
 * suite is in `priceSelectors.property.test.ts`.
 */
import type { PriceData } from '../types'
import { createSelector } from './createSelector'

const STALE_THRESHOLD_MS = 5 * 60 * 1000

/** The sort keys accepted by {@link selectSortedPricesByKey}. Matches `PriceTableView`'s `SortKey`. */
export type PriceSortKey = 'assetPair' | 'price' | 'confidence' | 'sources' | 'timestamp'

/** The sort direction accepted by the sort helpers. */
export type SortDir = 'asc' | 'desc'

/**
 * Returns `items` sorted alphabetically by `assetPair`.
 *
 * Reference-memoized: the same input array returns the **same output array
 * identity**. That's the contract `Dashboard` relies on so that downstream
 * `useMemo` / `memo()` boundaries don't churn.
 */
export const selectSortedPrices = createSelector<PriceData[], PriceData[]>(
  [(prices) => prices],
  (prices) => [...(prices as PriceData[])].sort((a, b) => a.assetPair.localeCompare(b.assetPair)),
)

/**
 * Same as {@link selectSortedPrices} but for an arbitrary column + direction,
 * matching what `PriceTableView` does when a header is clicked.
 *
 * Factory-style memoization: the cache key is `(items, key, dir)` — the
 * returned array identity is stable across renders as long as those three
 * arguments are the same. `key` and `dir` are primitives, so a plain
 * function works here; the cache is maintained inside `createSelector` per
 * (key, dir) pair by capturing them in the projection closure.
 *
 * Implemented as a small map from `(key, dir)` to memoized selector so we
 * don't recompute the closure on every call. There are only 5 keys × 2 dirs
 * = 10 possible selectors, so eager construction is cheap.
 */
const sortSelectors = new Map<string, (prices: PriceData[]) => PriceData[]>()

function getSortSelector(key: PriceSortKey, dir: SortDir): (prices: PriceData[]) => PriceData[] {
  const cacheKey = `${key}:${dir}`
  let sel = sortSelectors.get(cacheKey)
  if (sel) return sel

  sel = createSelector<PriceData[], PriceData[]>(
    [(prices) => prices],
    (prices) => {
      const arr = prices as PriceData[]
      const cmp = (a: PriceData, b: PriceData): number => {
        switch (key) {
          case 'assetPair':
            return a.assetPair.localeCompare(b.assetPair)
          case 'price':
            return a.price - b.price
          case 'confidence':
            return a.confidence - b.confidence
          case 'sources':
            return a.sources.length - b.sources.length
          case 'timestamp':
            return a.timestamp - b.timestamp
        }
      }
      const sorted = [...arr].sort(cmp)
      return dir === 'asc' ? sorted : sorted.reverse()
    },
  )
  sortSelectors.set(cacheKey, sel)
  return sel
}

/**
 * Returns `items` sorted by `key` in `dir` order.
 *
 * Reference-memoized by `(items, key, dir)`: the same inputs yield the same
 * output identity across renders.
 */
export function selectSortedPricesByKey(
  prices: PriceData[],
  key: PriceSortKey,
  dir: SortDir,
): PriceData[] {
  return getSortSelector(key, dir)(prices)
}

/** Memoized average confidence across a price list. Returns 0 for an empty list. */
export const selectAverageConfidence = createSelector<PriceData[], number>(
  [(prices) => prices],
  (prices) => {
    const arr = prices as PriceData[]
    if (arr.length === 0) return 0
    return arr.reduce((sum, p) => sum + p.confidence, 0) / arr.length
  },
)

/**
 * Returns the top `count` prices by confidence, descending.
 *
 * Factory-style memoization: `makeSelectTopMovers(count)` returns a selector
 * whose output identity is stable across renders as long as the `prices`
 * reference and `count` are unchanged. The plain `selectTopMovers(prices,
 * count)` below remains for one-off call sites that don't need the identity
 * guarantee (e.g. tests).
 *
 * Kept the plain function because tests in `priceSelectors.property.test.ts`
 * exercise the "every returned item ≥ every excluded item" contract on
 * arbitrary counts, and constructing a fresh factory per property run would
 * add noise without adding coverage.
 */
export function makeSelectTopMovers(count: number): (prices: PriceData[]) => PriceData[] {
  return createSelector<PriceData[], PriceData[]>(
    [(prices) => prices],
    (prices) => {
      const arr = prices as PriceData[]
      return [...arr].sort((a, b) => b.confidence - a.confidence).slice(0, count)
    },
  )
}

/**
 * Returns the top `count` prices by confidence, descending.
 *
 * Plain function — NOT reference-memoized. Use {@link makeSelectTopMovers}
 * when the caller needs a stable output identity across renders.
 */
export function selectTopMovers(prices: PriceData[], count: number): PriceData[] {
  return [...prices].sort((a, b) => b.confidence - a.confidence).slice(0, count)
}

/**
 * Returns the entries whose `timestamp` is more than `thresholdMs` behind
 * `now`. `now` is explicit so the selector is pure and the memoization key
 * can include it.
 *
 * Reference-memoized by `(prices, thresholdMs, now)`: the same inputs yield
 * the same output identity.
 *
 * Callers that just want "stale relative to right now" can pass `Date.now()`
 * themselves, or use the convenience overload below which captures the clock
 * at call time (and therefore is not memoized across renders — expected).
 */
const staleSelectors = new Map<string, (prices: PriceData[]) => PriceData[]>()

function getStaleSelector(thresholdMs: number, now: number): (prices: PriceData[]) => PriceData[] {
  const cacheKey = `${thresholdMs}:${now}`
  let sel = staleSelectors.get(cacheKey)
  if (sel) return sel

  sel = createSelector<PriceData[], PriceData[]>(
    [(prices) => prices],
    (prices) => (prices as PriceData[]).filter((p) => now - p.timestamp > thresholdMs),
  )
  staleSelectors.set(cacheKey, sel)
  // Bound the cache: with a fresh `now` every second, this map would grow
  // unbounded over a long session. 64 entries covers a full minute of calls
  // at 1 Hz, which is more than enough for any consumer we have today.
  if (staleSelectors.size > 64) {
    const firstKey = staleSelectors.keys().next().value
    if (firstKey !== undefined) staleSelectors.delete(firstKey)
  }
  return sel
}

export function selectStaleAssets(
  prices: PriceData[],
  thresholdMs: number = STALE_THRESHOLD_MS,
  now: number = Date.now(),
): PriceData[] {
  return getStaleSelector(thresholdMs, now)(prices)
}
