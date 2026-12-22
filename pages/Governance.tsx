import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  fetchGovernanceEvents,
  fetchOperatorDisclosures,
  fetchReliabilityLeaderboard,
} from '../api/rest';
import type {
  GovernanceEvent,
  OperatorDisclosure,
  ReliabilityLeaderboardEntry,
} from '../api/types';
import { ReliabilityLeaderboard } from '../components/ReliabilityLeaderboard';
import { Card } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { Spinner } from '../components/ui/Spinner';
import { ErrorState } from '../components/ui/ErrorState';
import { EmptyState } from '../components/ui/EmptyState';
import { formatDate, formatRelativeTime } from '../utils/format';

const EVENT_TYPE_LABELS: Record<string, string> = {
  upgrade: 'Upgrade',
  incident: 'Incident',
  disclosure: 'Disclosure',
  policy: 'Policy',
  release: 'Release',
};

const SEVERITY_VARIANTS: Record<string, 'default' | 'warning' | 'danger' | 'success'> = {
  info: 'default',
  low: 'default',
  medium: 'warning',
  high: 'danger',
  critical: 'danger',
};

export default function Governance() {
  const [events, setEvents] = useState<GovernanceEvent[]>([]);
  const [disclosures, setDisclosures] = useState<OperatorDisclosure[]>([]);
  const [leaderboard, setLeaderboard] = useState<ReliabilityLeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [eventFilter, setEventFilter] = useState<string>('all');

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setLoading(true);
      setError(null);
      try {
        const [eventsData, disclosuresData, leaderboardData] = await Promise.all([
          fetchGovernanceEvents(),
          fetchOperatorDisclosures(),
          fetchReliabilityLeaderboard(),
        ]);
        if (cancelled) return;
        setEvents(eventsData);
        setDisclosures(disclosuresData);
        setLeaderboard(leaderboardData);
      } catch (err) {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : 'Failed to load governance data');
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, []);

  const filteredEvents = useMemo(() => {
    if (eventFilter === 'all') return events;
    return events.filter((event) => event.type === eventFilter);
  }, [events, eventFilter]);

  const eventTypes = useMemo(() => {
    const types = new Set(events.map((event) => event.type));
    return Array.from(types);
  }, [events]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24">
        <Spinner />
      </div>
    );
  }

  if (error) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-12">
        <ErrorState title="Unable to load governance data" message={error} />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-12">
      <header className="mb-10">
        <h1 className="text-3xl font-bold tracking-tight">Governance</h1>
        <p className="mt-2 text-muted-foreground">
          Transparency into protocol upgrades, operator disclosures, and reliability.
        </p>
      </header>

      <section className="mb-12">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-xl font-semibold">Governance events</h2>
          <div className="flex items-center gap-2">
            <label htmlFor="event-filter" className="text-sm text-muted-foreground">
              Filter
            </label>
            <select
              id="event-filter"
              value={eventFilter}
              onChange={(e) => setEventFilter(e.target.value)}
              className="rounded-md border border-input bg-background px-3 py-1.5 text-sm"
            >
              <option value="all">All</option>
              {eventTypes.map((type) => (
                <option key={type} value={type}>
                  {EVENT_TYPE_LABELS[type] ?? type}
                </option>
              ))}
            </select>
          </div>
        </div>

        {filteredEvents.length === 0 ? (
          <EmptyState title="No governance events" description="There are no events matching this filter." />
        ) : (
          <ul className="space-y-3">
            {filteredEvents.map((event) => (
              <li key={event.id}>
                <Card className="p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <Badge variant={SEVERITY_VARIANTS[event.severity] ?? 'default'}>
                          {EVENT_TYPE_LABELS[event.type] ?? event.type}
                        </Badge>
                        <h3 className="font-medium">{event.title}</h3>
                      </div>
                      <p className="mt-2 text-sm text-muted-foreground">{event.description}</p>
                    </div>
                    <time
                      dateTime={event.timestamp}
                      title={formatDate(event.timestamp)}
                      className="shrink-0 text-xs text-muted-foreground"
                    >
                      {formatRelativeTime(event.timestamp)}
                    </time>
                  </div>
                </Card>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="mb-12">
        <h2 className="mb-4 text-xl font-semibold">Operator disclosures</h2>
        {disclosures.length === 0 ? (
          <EmptyState title="No operator disclosures" description="No disclosures have been published." />
        ) : (
          <ul className="space-y-3">
            {disclosures.map((disclosure) => (
              <li key={disclosure.id}>
                <Card className="p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h3 className="font-medium">{disclosure.operatorName}</h3>
                      <p className="mt-2 text-sm text-muted-foreground">{disclosure.summary}</p>
                      {disclosure.details && (
                        <p className="mt-2 text-sm text-muted-foreground">{disclosure.details}</p>
                      )}
                    </div>
                    <time
                      dateTime={disclosure.publishedAt}
                      title={formatDate(disclosure.publishedAt)}
                      className="shrink-0 text-xs text-muted-foreground"
                    >
                      {formatRelativeTime(disclosure.publishedAt)}
                    </time>
                  </div>
                </Card>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-xl font-semibold">Reliability leaderboard</h2>
          <Link to="/operators" className="text-sm text-primary hover:underline">
            View all operators
          </Link>
        </div>
        <ReliabilityLeaderboard entries={leaderboard} />
      </section>
    </div>
  );
}
