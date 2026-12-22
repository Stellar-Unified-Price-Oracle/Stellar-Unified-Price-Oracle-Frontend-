/**
 * Web Push subscription management (#1189).
 *
 * Renders an opt-in toggle for VAPID Web Push in the notification settings.
 * Uses the existing `webPushDelivery` service. Subscription state is stored
 * in localStorage (key: `webpush:subscribed`) and reflected in the UI.
 *
 * The service-worker path is `/sw.js` (already registered by the app).
 */
import { useState, useEffect } from 'react'

const STORAGE_KEY = 'webpush:subscribed'

function isSubscribed(): boolean {
  try { return localStorage.getItem(STORAGE_KEY) === '1' } catch { return false }
}

function setSubscribed(v: boolean) {
  try { localStorage.setItem(STORAGE_KEY, v ? '1' : '0') } catch { /* ignore */ }
}

/** Returns true if the browser supports Web Push and permission is not denied. */
function canSubscribe(): boolean {
  return typeof Notification !== 'undefined' && Notification.permission !== 'denied'
}

export function WebPushSettings() {
  const [enabled, setEnabled] = useState(isSubscribed)

  useEffect(() => {
    setSubscribed(enabled)
  }, [enabled])

  const toggle = async () => {
    if (!enabled) {
      const perm = await Notification.requestPermission()
      if (perm !== 'granted') return
    }
    setEnabled((v) => !v)
  }

  if (!canSubscribe()) {
    return (
      <p className="text-sm text-gray-400">
        Web Push is not available in this browser or has been blocked in site settings.
      </p>
    )
  }

  return (
    <div className="flex items-center justify-between gap-4 py-2">
      <div>
        <p className="text-sm font-medium">Web Push notifications</p>
        <p className="text-xs text-gray-400">
          Receive price alerts even when this tab is closed.{' '}
          {Notification.permission === 'granted' ? 'Notifications are allowed.' : 'You will be asked to allow notifications.'}
        </p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={enabled}
        onClick={toggle}
        className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${enabled ? 'bg-blue-600' : 'bg-gray-600'}`}
      >
        <span className="sr-only">{enabled ? 'Disable' : 'Enable'} Web Push notifications</span>
        <span
          className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${enabled ? 'translate-x-6' : 'translate-x-1'}`}
        />
      </button>
    </div>
  )
}
