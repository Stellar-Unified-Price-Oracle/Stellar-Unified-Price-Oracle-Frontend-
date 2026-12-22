import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import NotificationChannelsModal from './NotificationChannelsModal';

vi.mock('utils/maskSecret', () => ({
  maskSecret: (value: string) =>
    value.length <= 4 ? '****' : `${value.slice(0, 2)}****${value.slice(-2)}`,
}));

vi.mock('utils/alertConditions', () => ({
  summarizeCondition: (condition: { metric: string; operator: string; threshold: number }) =>
    `${condition.metric} ${condition.operator} ${condition.threshold}`,
}));

describe('NotificationChannelsModal', () => {
  it('renders a masked secret and a condition summary', () => {
    render(
      <NotificationChannelsModal
        open
        onClose={() => {}}
        channels={[
          {
            id: 'channel-1',
            name: 'Ops Webhook',
            type: 'webhook',
            secret: 'supersecretvalue',
            condition: { metric: 'cpu', operator: '>', threshold: 90 },
          },
        ]}
      />
    );

    expect(screen.getByText('Ops Webhook')).toBeInTheDocument();
    expect(screen.getByText('su****ue')).toBeInTheDocument();
    expect(screen.getByText('cpu > 90')).toBeInTheDocument();
  });
});
