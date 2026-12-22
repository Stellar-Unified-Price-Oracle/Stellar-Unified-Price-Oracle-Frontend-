/**
 * Cross-tab inbox read-state synchronization (#1202).
 *
 * Listens on the existing 'kiro-alerts-history' broadcast channel for
 * read/dismiss events broadcast by other tabs and refreshes local inbox
 * state. Also reconciles on window focus so tabs that were hidden during
 * a read event catch up immediately.
 *
 * Usage: call `useInboxSync()` once inside the inbox provider or page.
 */
import { useEffect, useRef } from 'react'
import { createBroadcastChannel } from '../utils/broadcastChannel'
import { loadInboxItems, markInboxItemRead, markAllInboxItemsRead } from '../services/inbox'

type InboxSyncPayload =
  | { action: 'read'; id: string; readAt: number }
  | { action: 'read-all'; readAt: number }

const inboxSyncChannel = createBroadcastChannel<InboxSyncPayload>('kiro-inbox-sync')

/** Broadcast a single-item read event to other tabs. */
export function broadcastInboxRead(id: string, readAt = Date.now()): void {
  inboxSyncChannel.broadcast('alerts-history-update', { action: 'read', id, readAt })
}

/** Broadcast a read-all event to other tabs. */
export function broadcastInboxReadAll(readAt = Date.now()): void {
  inboxSyncChannel.broadcast('alerts-history-update', { action: 'read-all', readAt })
}

/**
 * Hook: subscribes to cross-tab inbox sync events and reconciles on focus.
 * Pass a `refresh` callback that re-reads inbox state into local React state.
 */
export function useInboxSync(refresh: () => void): void {
  const refreshRef = useRef(refresh)
  refreshRef.current = refresh

  useEffect(() => {
    const unsubscribe = inboxSyncChannel.subscribe((msg) => {
      const payload = msg.payload as InboxSyncPayload
      if (payload.action === 'read') {
        markInboxItemRead(payload.id, payload.readAt)
      } else if (payload.action === 'read-all') {
        markAllInboxItemsRead(payload.readAt)
      }
      refreshRef.current()
    })

    // Reconcile on focus: another tab may have marked items while this was hidden
    const onFocus = () => refreshRef.current()
    window.addEventListener('focus', onFocus)

    return () => {
      unsubscribe()
      window.removeEventListener('focus', onFocus)
    }
  }, [])
}
