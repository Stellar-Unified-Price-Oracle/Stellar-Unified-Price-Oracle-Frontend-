import React, { useCallback, useEffect, useId, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { usePriceContext } from '../../context/PriceContext';
import { useAlerts } from '../../hooks/useAlerts';
import { deriveSourceHealths } from '../../utils/sourceHealth';
import { STORAGE_KEYS, readJson, writeJson, remove } from '../../utils/storage';
import type { AlertHistoryEntry, PriceData } from '../../types';

interface StateOfFeedsCardProps {
  /** Optional override for the "today" window used to filter alerts and dismissal state. */
  now?: Date;
  className?: string;
}

const MAX_MOVERS = 3;

interface FeedMover {
  id: string;
  symbol: string;
  name: string;
  delta: number;
}

interface DegradedSource {
  id: string;
  name: string;
  reason: string;
}

interface FeedAlert {
  id: string;
  message: string;
  firedAt: string;
}

/** YYYY-MM-DD in local time. */
function todayKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function isSameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

function formatRelative(iso: string, now: Date): string {
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return '';
  const diff = now.getTime() - then;
  if (diff < 60_000) return 'just now';
  const minutes = Math.floor(diff / 60_000);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}

/**
 * Computes the biggest movers in the session from `attributionHistory`.
 * Uses the first vs. last recorded price per pair. Pairs with fewer than two
 * recorded moves are skipped.
 */
function computeBiggestMovers(
  prices: readonly PriceData[],
  attributionHistory: Map<string, Array<{ price?: number }>>,
): FeedMover[] {
  const movers: FeedMover[] = [];
  for (const price of prices) {
    const history = attributionHistory.get(price.assetPair);
    if (!history || history.length < 2) continue;
    const first = history[0]?.price;
    const last = history[history.length - 1]?.price;
    if (typeof first !== 'number' || typeof last !== 'number' || first === 0) continue;
    const delta = ((last - first) / first) * 100;
    movers.push({
      id: price.assetPair,
      symbol: price.assetPair,
      name: price.assetPair,
      delta: Math.round(delta * 100) / 100,
    });
  }
  movers.sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta));
  return movers.slice(0, MAX_MOVERS);
}

/**
 * "Degraded" here means a known source that is not present in any current
 * price snapshot — that is the only signal we have (see `deriveSourceHealths`).
 * A source that appears in some pairs but not others is still "healthy" by
 * that definition.
 */
function computeDegradedSources(prices: readonly PriceData[]): DegradedSource[] {
  const healths = deriveSourceHealths(prices);
  return healths
    .filter((h) => h.status !== 'healthy')
    .map((h) => ({
      id: h.source,
      name: h.source,
      reason: h.status === 'down' ? 'No live price includes this source' : 'Partial coverage',
    }));
}

/**
 * Filters the alert history to entries fired today (local time).
 */
function computeAlertsToday(history: readonly AlertHistoryEntry[], now: Date): FeedAlert[] {
  return history
    .filter((entry) => {
      const d = new Date(entry.triggeredAt);
      return !Number.isNaN(d.getTime()) && isSameDay(d, now);
    })
    .map((entry) => ({
      id: entry.id,
      message: `${entry.assetPair} triggered at $${entry.price.toFixed(4)}`,
      firedAt: new Date(entry.triggeredAt).toISOString(),
    }));
}

function isDismissedToday(now: Date): boolean {
  const stored = readJson<{ date?: string } | null>(STORAGE_KEYS.stateOfFeedsDismissed, null);
  return stored?.date === todayKey(now);
}

function markDismissedToday(now: Date): void {
  writeJson(STORAGE_KEYS.stateOfFeedsDismissed, { date: todayKey(now) });
}

export const StateOfFeedsCard: React.FC<StateOfFeedsCardProps> = ({ now, className }) => {
  const { t } = useTranslation();
  const [expanded, setExpanded] = useState(true);
  const contentId = useId();
  const referenceNow = useMemo(() => now ?? new Date(), [now]);
  const [dismissed, setDismissed] = useState(() => isDismissedToday(referenceNow));

  const { prices, attributionHistory } = usePriceContext();
  const { alertHistory } = useAlerts();

  // Refresh the "dismissed" state if the day rolls over while the page is open.
  useEffect(() => {
    setDismissed(isDismissedToday(referenceNow));
  }, [referenceNow]);

  const movers = useMemo(
    () => computeBiggestMovers(prices, attributionHistory as Map<string, Array<{ price?: number }>>),
    [prices, attributionHistory],
  );
  const degraded = useMemo(() => computeDegradedSources(prices), [prices]);
  const alertsToday = useMemo(() => computeAlertsToday(alertHistory, referenceNow), [alertHistory, referenceNow]);

  const lastUpdated = useMemo(() => {
    if (prices.length === 0) return undefined;
    const latest = Math.max(...prices.map((p) => p.timestamp));
    return new Date(latest).toISOString();
  }, [prices]);

  const isLoading = prices.length === 0;
  const isEmpty = !isLoading && movers.length === 0 && degraded.length === 0 && alertsToday.length === 0;

  const handleDismiss = useCallback(() => {
    markDismissedToday(referenceNow);
    setDismissed(true);
  }, [referenceNow]);

  const toggle = useCallback(() => setExpanded((prev) => !prev), []);

  const onKeyDown = useCallback(
    (event: React.KeyboardEvent<HTMLButtonElement>) => {
      if (event.key === 'Enter' || event.key === ' ' || event.key === 'Spacebar') {
        event.preventDefault();
        toggle();
      }
    },
    [toggle],
  );

  if (dismissed) return null;

  return (
    <section
      className={className}
      aria-labelledby={`${contentId}-heading`}
      data-testid="state-of-feeds-card"
    >
      <h2 id={`${contentId}-heading`} className="sr-only">
        {t('dashboard.stateOfFeeds.title', 'State of the feeds')}
      </h2>
      <button
        type="button"
        className="state-of-feeds__toggle"
        aria-expanded={expanded}
        aria-controls={contentId}
        onClick={toggle}
        onKeyDown={onKeyDown}
        data-testid="state-of-feeds-toggle"
      >
        <span className="state-of-feeds__toggle-label">
          {t('dashboard.stateOfFeeds.title', 'State of the feeds')}
        </span>
        <span aria-hidden="true" className="state-of-feeds__chevron">
          {expanded ? '\u25B2' : '\u25BC'}
        </span>
      </button>

      <button
        type="button"
        className="state-of-feeds__dismiss"
        onClick={handleDismiss}
        aria-label={t('dashboard.stateOfFeeds.dismiss', 'Dismiss for today')}
        data-testid="state-of-feeds-dismiss"
      >
        ×
      </button>

      <div id={contentId} hidden={!expanded} data-testid="state-of-feeds-content">
        {isLoading ? (
          <div
            className="state-of-feeds__loading"
            role="status"
            aria-live="polite"
            data-testid="state-of-feeds-loading"
          >
            {t('dashboard.stateOfFeeds.loading', 'Loading feed summary…')}
          </div>
        ) : isEmpty ? (
          <div
            className="state-of-feeds__empty"
            role="status"
            aria-live="polite"
            data-testid="state-of-feeds-empty"
          >
            {t('dashboard.stateOfFeeds.empty', 'No feed activity today.')}
          </div>
        ) : (
          <div className="state-of-feeds__body">
            <div className="state-of-feeds__section" data-testid="state-of-feeds-movers">
              <h3>{t('dashboard.stateOfFeeds.movers', 'Biggest movers')}</h3>
              {movers.length === 0 ? (
                <p>{t('dashboard.stateOfFeeds.noMovers', 'No movers today.')}</p>
              ) : (
                <ul>
                  {movers.map((mover) => (
                    <li key={mover.id}>
                      <span>{mover.name}</span>{' '}
                      <span className={mover.delta >= 0 ? 'positive' : 'negative'}>
                        {mover.delta >= 0 ? '+' : ''}
                        {mover.delta.toFixed(2)}%
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="state-of-feeds__section" data-testid="state-of-feeds-degraded">
              <h3>{t('dashboard.stateOfFeeds.degraded', 'Degraded sources')}</h3>
              {degraded.length === 0 ? (
                <p>{t('dashboard.stateOfFeeds.noDegraded', 'All sources healthy.')}</p>
              ) : (
                <ul>
                  {degraded.map((source) => (
                    <li key={source.id}>
                      <span>{source.name}</span>{' '}
                      <span className="state-of-feeds__degraded-reason">{source.reason}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="state-of-feeds__section" data-testid="state-of-feeds-alerts">
              <h3>{t('dashboard.stateOfFeeds.alerts', 'Alerts fired today')}</h3>
              {alertsToday.length === 0 ? (
                <p>{t('dashboard.stateOfFeeds.noAlerts', 'No alerts fired today.')}</p>
              ) : (
                <ul>
                  {alertsToday.map((alert) => (
                    <li key={alert.id}>
                      <span>{alert.message}</span>{' '}
                      <time dateTime={alert.firedAt}>
                        {formatRelative(alert.firedAt, referenceNow)}
                      </time>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {lastUpdated && (
              <p className="state-of-feeds__updated" role="status">
                {t('dashboard.stateOfFeeds.lastUpdated', 'Last updated {{when}}.', {
                  when: formatRelative(lastUpdated, referenceNow),
                })}
              </p>
            )}
          </div>
        )}
      </div>
    </section>
  );
};

export default StateOfFeedsCard;
