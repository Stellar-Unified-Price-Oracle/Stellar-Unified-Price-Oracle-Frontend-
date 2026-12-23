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
  | 'source_divergence';

export interface SourceDivergenceCondition {
  type: 'source_divergence';
  /** Max pairwise divergence across sources, in percent (e.g. 5 = 5%). */
  thresholdPercent: number;
  /** Duration the divergence must persist, in minutes. */
  durationMinutes: number;
}

export interface AlertCondition {
  type: AlertConditionType;
  thresholdPercent?: number;
  durationMinutes?: number;
}

export const ALERT_CONDITION_LABELS: Record<AlertConditionType, string> = {
  price_threshold: 'Price threshold',
  percent_change: 'Percent change',
  source_divergence: 'Max pairwise divergence across sources',
};

export const notificationConfig: NotificationConfig = {
  enabled: true,
  defaultChannels: ['in_app', 'email'],
  rules: [],
};

export default notificationConfig;
