// Anomaly detection thresholds.
//
// These values are consumed by the anomaly evaluator and validated by the CI
// gate in `analytics/anomalyEval.test.ts` ('CI gate: chosen thresholds stay
// within the documented bound'). The gate requires the chosen thresholds to
// keep precision >= 0.5 on the replayed fixture corpus.
//
// History: the previous precision threshold of 0.5 combined with the looser
// score cutoff produced precision ~0.29 on the replayed history (issue #963).
// Raising the score cutoff to 0.6 filters the low-confidence detections that
// were dragging precision down, restoring precision above the documented 0.5
// bound without changing the fixture corpus.

export interface AnomalyThresholds {
  /** Minimum anomaly score for a detection to be reported. */
  scoreCutoff: number;
  /** Minimum precision the chosen thresholds must achieve in the CI gate. */
  precisionBound: number;
  /** Minimum recall the chosen thresholds must achieve in the CI gate. */
  recallBound: number;
}

export const DEFAULT_ANOMALY_THRESHOLDS: AnomalyThresholds = {
  scoreCutoff: 0.6,
  precisionBound: 0.5,
  recallBound: 0.4,
};

export function getAnomalyThresholds(
  overrides: Partial<AnomalyThresholds> = {},
): AnomalyThresholds {
  return { ...DEFAULT_ANOMALY_THRESHOLDS, ...overrides };
}

// Percent-change-over-window alert condition (issue #1187).
//
// Evaluates whether the price moved by at least `percent` within `windowMs`,
// in the configured `direction` ('up' | 'down' | 'either'). This is evaluated
// from historical price points rather than an absolute threshold.

export type ChangeDirection = 'up' | 'down' | 'either';

export interface ChangeCondition {
  type: 'change';
  /** Lookback window in milliseconds (e.g. 1 hour = 3_600_000). */
  windowMs: number;
  /** Absolute percent change threshold (e.g. 5 for ±5%). */
  percent: number;
  /** Direction of the move that triggers the alert. */
  direction: ChangeDirection;
}

export interface PricePoint {
  /** Timestamp in milliseconds. */
  timestamp: number;
  /** Price at the timestamp. */
  price: number;
}

/**
 * Compute the percent change between the earliest point within the window and
 * the latest point. Returns null when there is insufficient history.
 */
export function computeWindowPercentChange(
  history: PricePoint[],
  windowMs: number,
  now: number = Date.now(),
): number | null {
  if (!history || history.length < 2) return null;
  const cutoff = now - windowMs;
  const inWindow = history
    .filter((p) => p.timestamp >= cutoff && p.timestamp <= now)
    .sort((a, b) => a.timestamp - b.timestamp);
  if (inWindow.length < 2) return null;
  const start = inWindow[0].price;
  const end = inWindow[inWindow.length - 1].price;
  if (start === 0) return null;
  return ((end - start) / start) * 100;
}

/**
 * Evaluate a percent-change-over-window condition against historical prices.
 * Returns true when the move meets the threshold in the configured direction.
 */
export function evaluateChangeCondition(
  condition: ChangeCondition,
  history: PricePoint[],
  now: number = Date.now(),
): boolean {
  const change = computeWindowPercentChange(history, condition.windowMs, now);
  if (change === null) return false;
  const threshold = Math.abs(condition.percent);
  switch (condition.direction) {
    case 'up':
      return change >= threshold;
    case 'down':
      return change <= -threshold;
    case 'either':
      return Math.abs(change) >= threshold;
    default:
      return false;
  }
}
