/**
 * @file hmr.ts
 *
 * Hot Module Replacement utilities for preserving component state and improving HMR reliability.
 */

import React from 'react'
import {
  readSessionPrefixed,
  writeSessionPrefixed,
  clearSessionPrefix,
  removeSessionPrefixed,
} from './storage'
import { devLog } from './logger'

export function useHmrState<T>(
  key: string,
  initialValue: T,
): [T, (value: T | ((prev: T) => T)) => void] {
  const [state, setState] = React.useState<T>(() => {
    if (!import.meta.hot) return initialValue
    try {
      const saved = readSessionPrefixed('hmr-', key)
      return saved ? JSON.parse(saved) : initialValue
    } catch {
      return initialValue
    }
  })

  React.useEffect(() => {
    if (!import.meta.hot) return
    try {
      writeSessionPrefixed('hmr-', key, JSON.stringify(state))
    } catch {
      // Ignore storage errors (quota exceeded, private browsing, etc.)
    }
  }, [state, key])

  return [state, setState]
}

export function useHmrAccept(
  onUpdate?: () => void,
): void {
  React.useEffect(() => {
    if (!import.meta.hot) return
    import.meta.hot.accept(() => {
      onUpdate?.()
    })
    return () => {
      // cleanup on unmount
    }
  }, [onUpdate])
}

export function useHmrFullReload(
  reason: string,
): void {
  React.useEffect(() => {
    if (!import.meta.hot) return
    import.meta.hot.dispose(() => {
      devLog(`[HMR] Full reload: ${reason}`)
      window.location.reload()
    })
  }, [reason])
}

export function useHmrDebug(
  componentName: string,
): void {
  React.useEffect(() => {
    if (!import.meta.hot || !import.meta.env.DEV) return
    const onUpdate = () => {
      devLog(`[HMR] Updated: ${componentName}`)
    }
    import.meta.hot.on('vite:beforeUpdate', onUpdate)
    return () => {
      import.meta.hot?.off('vite:beforeUpdate', onUpdate)
    }
  }, [componentName])
}

/**
 * Clears HMR state from sessionStorage.
 *
 * When `key` is passed, only that one prefixed key is removed. When omitted, all
 * `hmr-*` keys are removed.
 */
export function clearHmrState(key?: string): void {
  if (key) {
    removeSessionPrefixed('hmr-', key)
  } else {
    clearSessionPrefix('hmr-')
  }
}

if (import.meta.env.DEV && import.meta.hot) {
  import.meta.hot.on('vite:error', (payload) => {
    console.warn('[HMR] Error:', payload)
  })

  import.meta.hot.on('full-reload', (payload) => {
    devLog('[HMR] Full reload triggered:', payload)
  })
}

