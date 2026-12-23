/**
 * @file alertEvaluation
 *
 * Pure evaluation helpers extracted from `useAlerts` (#1177). Keeping these
 * functions free of React and storage side effects makes the alert evaluation
 * rules directly testable (including property tests).
 */
import type { Alert, AlertSnoozeDuration, PriceEvaluationState } from '../types'

/** Returns the window duration in milliseconds for a percentage alert window */
export function windowMs(window: string): number {
  switch (window) {
    case '5min':
      return 5 * 60 * 1000
    case '15min':
      return 15 * 60 * 1000
    case '1hr':
      return 60 * 60 * 1000
    case '24hr':
      return 24 * 60 * 60 * 1000
    default:
      return 60 * 60 * 1000
  }
}

/** Compute snooze expiry timestamp from a duration string */
export function snoozeDurationMs(duration: AlertSnoozeDuration, now: number = Date.now()): number {
  switch (duration) {
    case '15min':
      return now + 15 * 60 * 1000
    case '1hr':
      return now + 60 * 60 * 1000
    case '4hr':
      return now + 4 * 60 * 60 * 1000
    case '24hr':
      return now + 24 * 60 * 60 * 1000
    case 'tomorrow': {
      const tomorrow = new Date(now)
      tomorrow.setDate(tomorrow.getDate() + 1)
      tomorrow.setHours(8, 0, 0, 0)
      return tomorrow.getTime()
    }
  }
}

/**
 * Whether a percentage alert's baseline must be (re)initialised: it is missing,
 * or the window has elapsed since it was captured.
 */
export function needsBaselineReset(alert: Alert, now: number): boolean {
  if (alert.percentageBaselinePrice === null || alert.percentageBaselineTimestamp === null) return true
  const window = alert.percentageWindow ?? '1hr'
  return now - alert.percentageBaselineTimestamp >= windowMs(window)
}

/** Percentage change of `price` relative to `baseline` (0 when baseline is 0). */
export function percentageChange(price: number, baseline: number): number {
  return baseline === 0 ? 0 : ((price - baseline) / baseline) * 100
}

/**
 * Builds the price-state factory used by the condition evaluator for a single
 * evaluation tick. Percentage alerts report the change against their baseline.
 */
export function makeStateForPrice(
  alert: Alert,
  now: number,
): (price: number) => PriceEvaluationState {
  if (!alert.percentageMode) {
    return (price: number) => ({ price, nowMs: now })
  }
  const window = alert.percentageWindow ?? '1hr'
  const baseline = alert.percentageBaselinePrice ?? 0
  return (price: number) => ({
    price,
    percentageChange: { [window]: percentageChange(price, baseline) },
    nowMs: now,
  })
}

/**
 * Whether a matched condition should actually fire: one-time alerts fire only
 * once, persistent alerts re-fire after the cooldown window has elapsed.
 */
export function shouldFireAlert(alert: Alert, now: number, cooldownMs: number): boolean {
  if (alert.triggerOnce) return alert.lastTriggeredAt === null
  return alert.lastTriggeredAt === null || now - alert.lastTriggeredAt >= cooldownMs
}
