export type NotificationChannel = 'email' | 'push' | 'in_app' | 'sms';

export type NotificationPriority = 'low' | 'normal' | 'high' | 'urgent';

export interface NotificationRule {
  id: string;
  name: string;
  event: string;
  channels: NotificationChannel[];
  priority: NotificationPriority;
  enabled: boolean;
  template?: string;
  conditions?: Record<string, unknown>;
}

export interface NotificationConfig {
  enabled: boolean;
  defaultChannels: NotificationChannel[];
  rules: NotificationRule[];
  quietHours?: {
    enabled: boolean;
    start: string;
    end: string;
  };
}

export type AlertConditionType =
  | 'price_threshold'
  | 'percent_change'
  | 'source_divergence'
  | 'change';

export type ChangeDirection = 'up' | 'down' | 'both';

export interface SourceDivergenceCondition {
  type: 'source_divergence';
  /** Max pairwise divergence across sources, in percent (e.g. 5 = 5%). */
  thresholdPercent: number;
  /** Duration the divergence must persist, in minutes. */
  durationMinutes: number;
}

export interface ChangeCondition {
  type: 'change';
  /** Lookback window over which the percent change is measured, in minutes. */
  windowMinutes: number;
  /** Absolute percent change threshold (e.g. 5 = ±5%). */
  thresholdPercent: number;
  /** Direction of the change that triggers the alert. */
  direction: ChangeDirection;
}

export interface AlertCondition {
  type: AlertConditionType;
  thresholdPercent?: number;
  durationMinutes?: number;
  windowMinutes?: number;
  direction?: ChangeDirection;
}

export const ALERT_CONDITION_LABELS: Record<AlertConditionType, string> = {
  price_threshold: 'Price threshold',
  percent_change: 'Percent change',
  source_divergence: 'Max pairwise divergence across sources',
  change: 'Percent change over window',
};

export const notificationConfig: NotificationConfig = {
  enabled: true,
  defaultChannels: ['in_app', 'email'],
  rules: [],
};

export default notificationConfig;
