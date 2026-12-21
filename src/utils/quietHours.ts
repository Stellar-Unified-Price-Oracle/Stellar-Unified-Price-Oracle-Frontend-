/**
 * Global quiet hours for alert notifications (#1188).
 *
 * During quiet hours, alert fires are still logged in history as 'suppressed'
 * but no browser/push notification is dispatched. Per-rule snooze already
 * exists in useAlerts.tsx; this adds the global time-based suppression.
 *
 * Uses the same wallClock() helper as alertSchedule.ts so DST is handled
 * correctly by Intl.DateTimeFormat.
 */
import { wallClock } from './alertSchedule'

export interface QuietHoursConfig {
  /** Whether global quiet hours are enabled. */
  enabled: boolean
  /** HH:MM start of the quiet window (in `timeZone`). */
  start: string
  /** HH:MM end of the quiet window (in `timeZone`). */
  end: string
  /** IANA time zone, e.g. "America/New_York". */
  timeZone: string
}

export const DEFAULT_QUIET_HOURS: QuietHoursConfig = {
  enabled: false,
  start: '22:00',
  end: '08:00',
  timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
}

function parseHHMM(s: string): number | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(s)
  if (!m) return null
  const h = Number(m[1]), min = Number(m[2])
  return h <= 23 && min <= 59 ? h * 60 + min : null
}

/**
 * Returns true when `nowMs` falls inside the configured quiet window.
 * An invalid config evaluates to false (never suppress).
 */
export function isInQuietHours(config: QuietHoursConfig, nowMs = Date.now()): boolean {
  if (!config.enabled) return false
  try {
    const wc = wallClock(nowMs, config.timeZone)
    const start = parseHHMM(config.start)
    const end   = parseHHMM(config.end)
    if (start === null || end === null) return false
    const cur = wc.hour * 60 + wc.minute
    // Handles overnight windows (e.g. 22:00 – 08:00)
    return start <= end ? cur >= start && cur < end : cur >= start || cur < end
  } catch {
    return false
  }
}
