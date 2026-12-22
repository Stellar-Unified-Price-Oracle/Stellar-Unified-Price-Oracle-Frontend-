import { describe, it, expect, beforeEach, vi } from 'vitest'
import { renderHook, act } from '@testing-library/react'
import { useLocalStorage, isQuotaExceededError } from './useLocalStorage'
import { STORAGE_KEYS } from '../utils/storage'

// The hook now takes a StorageKey (from STORAGE_KEYS) rather than an arbitrary
// string, so tests borrow a real registered key. Each test clears localStorage
// in beforeEach, so they don't interfere with one another.
const TEST_KEY = STORAGE_KEYS.analyticsOptOut
const COUNTER_KEY = STORAGE_KEYS.featureFlagBucket

beforeEach(() => {
  localStorage.clear()
  vi.restoreAllMocks()
})

describe('useLocalStorage', () => {
  it('returns initialValue when the key is absent', () => {
    const { result } = renderHook(() => useLocalStorage(TEST_KEY, 'default'))
    expect(result.current.value).toBe('default')
  })

  it('returns stored value when the key is present', () => {
    localStorage.setItem(TEST_KEY, JSON.stringify('stored'))
    const { result } = renderHook(() => useLocalStorage(TEST_KEY, 'default'))
    expect(result.current.value).toBe('stored')
  })

  it('setValue updates state and writes to storage', () => {
    const { result } = renderHook(() => useLocalStorage(TEST_KEY, 'default'))
    act(() => result.current.setValue('updated'))
    expect(result.current.value).toBe('updated')
    expect(localStorage.getItem(TEST_KEY)).toBe(JSON.stringify('updated'))
  })

  it('setValue accepts a functional updater', () => {
    const { result } = renderHook(() => useLocalStorage(COUNTER_KEY, 0))
    act(() => result.current.setValue((n) => n + 1))
    act(() => result.current.setValue((n) => n + 1))
    expect(result.current.value).toBe(2)
  })

  it('falls back to initialValue on malformed stored JSON', () => {
    localStorage.setItem(TEST_KEY, '{not valid json')
    const { result } = renderHook(() => useLocalStorage(TEST_KEY, 'fallback'))
    expect(result.current.value).toBe('fallback')
    expect(result.current.error).not.toBeNull()
  })

  it('remove clears the key and resets to initialValue', () => {
    localStorage.setItem(TEST_KEY, JSON.stringify('stored'))
    const { result } = renderHook(() => useLocalStorage(TEST_KEY, 'default'))
    act(() => result.current.remove())
    expect(result.current.value).toBe('default')
    expect(localStorage.getItem(TEST_KEY)).toBeNull()
  })

  it('reports an error when setItem throws (quota exceeded)', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('QuotaExceededError', 'QuotaExceededError')
    })
    const { result } = renderHook(() => useLocalStorage(TEST_KEY, 'default'))
    act(() => result.current.setValue('updated'))
    expect(result.current.error).toContain('quota')
  })

  it('re-syncs value when the key prop changes', () => {
    localStorage.setItem(TEST_KEY, JSON.stringify('first'))
    localStorage.setItem(COUNTER_KEY, JSON.stringify('second'))
    const { result, rerender } = renderHook(({ key }) => useLocalStorage(key, 'default'), {
      initialProps: { key: TEST_KEY },
    })
    expect(result.current.value).toBe('first')
    rerender({ key: COUNTER_KEY })
    expect(result.current.value).toBe('second')
  })

  it('isQuotaExceededError recognises the standard quota errors', () => {
    expect(isQuotaExceededError(new DOMException('QuotaExceededError', 'QuotaExceededError'))).toBe(true)
    expect(isQuotaExceededError(Object.assign(new Error('x'), { code: 22 }))).toBe(true)
    expect(isQuotaExceededError(new Error('other'))).toBe(false)
    expect(isQuotaExceededError('not an error')).toBe(false)
  })
})
