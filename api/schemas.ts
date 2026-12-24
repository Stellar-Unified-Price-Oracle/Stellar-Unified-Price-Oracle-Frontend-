import { z } from 'zod';

/**
 * Direction of a percent-change-over-window alert condition.
 */
export const changeDirectionSchema = z.enum(['up', 'down', 'both']);
export type ChangeDirection = z.infer<typeof changeDirectionSchema>;

/**
 * Percent-change-over-window condition: alert when price moves by at least
 * `percentage` percent within `window` (e.g. "±5% in 1 hour").
 */
export const changeConditionSchema = z.object({
  type: z.literal('change'),
  window: z.string().min(1),
  percentage: z.number().positive(),
  direction: changeDirectionSchema,
});
export type ChangeCondition = z.infer<typeof changeConditionSchema>;

/**
 * Absolute threshold condition (existing behavior).
 */
export const thresholdConditionSchema = z.object({
  type: z.literal('threshold'),
  operator: z.enum(['above', 'below']),
  value: z.number(),
});
export type ThresholdCondition = z.infer<typeof thresholdConditionSchema>;

/**
 * Union of supported alert conditions.
 */
export const alertConditionSchema = z.discriminatedUnion('type', [
  thresholdConditionSchema,
  changeConditionSchema,
]);
export type AlertCondition = z.infer<typeof alertConditionSchema>;

/**
 * Alert rule payload accepted by the API.
 */
export const alertRuleSchema = z.object({
  id: z.string().optional(),
  symbol: z.string().min(1),
  condition: alertConditionSchema,
  enabled: z.boolean().default(true),
});
export type AlertRule = z.infer<typeof alertRuleSchema>;

/**
 * Evaluate a percent-change condition against historical prices.
 * Returns true when the price moved by at least `percentage` percent
 * within the trailing `window` samples, in the configured direction.
 */
export function evaluateChangeCondition(
  condition: ChangeCondition,
  history: number[],
): boolean {
  if (history.length < 2) return false;

  const windowSize = parseWindowToSamples(condition.window, history.length);
  if (windowSize < 2) return false;

  const recent = history.slice(-windowSize);
  const start = recent[0];
  const end = recent[recent.length - 1];
  if (start === 0) return false;

  const changePct = ((end - start) / Math.abs(start)) * 100;
  const threshold = condition.percentage;

  switch (condition.direction) {
    case 'up':
      return changePct >= threshold;
    case 'down':
      return changePct <= -threshold;
    case 'both':
      return Math.abs(changePct) >= threshold;
  }
}

/**
 * Convert a window string (e.g. "1h", "15m", "1d") into a number of samples,
 * clamped to the available history length.
 */
export function parseWindowToSamples(window: string, available: number): number {
  const match = /^(\d+)\s*([mhd])$/i.exec(window.trim());
  if (!match) return Math.min(available, 2);

  const amount = parseInt(match[1], 10);
  const unit = match[2].toLowerCase();
  const minutes = unit === 'm' ? amount : unit === 'h' ? amount * 60 : amount * 1440;

  // Assume one sample per minute as the baseline resolution.
  return Math.min(available, Math.max(2, minutes));
}
