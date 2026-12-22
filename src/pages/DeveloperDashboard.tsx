import { useCallback, useEffect, useMemo, useState } from 'react'
import { DeveloperUsageResponseSchema, type DeveloperUsageResponseFromSchema } from '../api/schemas'

/**
 * Developer usage dashboard (#1021, wired in #1149).
 *
 * Fetches `/api/developer/usage`, validates the payload against
 * {@link DeveloperUsageResponseSchema}, and falls back to labelled sample data
 * when the endpoint is unavailable or returns an unexpected shape. Shows per-day
 * request volume, error rate, and per-key breakdown over a selectable 24 h / 7 d
 * / 30 d window.
 */
type UsageResponse = DeveloperUsageResponseFromSchema

const USAGE_ENDPOINT = '/api/developer/usage'

/** Fallback used when the usage endpoint is unavailable — labelled in the UI. */
const SAMPLE_USAGE: UsageResponse = {
  days: Array.from({ length: 30 }, (_, i) => {
    const d = new Date(Date.UTC(2024, 5, 1 + i))
    return {
      date: d.toISOString().slice(0, 10),
      requests: 900 + ((i * 53) % 1400),
      clientErrors: 20 + ((i * 7) % 60),
      serverErrors: 1 + ((i * 3) % 12),
    }
  }),
  keys: [
    { keyId: 'key_live_1', label: 'Production', requests: 18_420, clientErrors: 610, serverErrors: 84, rateLimitHits: 12 },
    { keyId: 'key_live_2', label: 'Staging', requests: 6_310, clientErrors: 210, serverErrors: 34, rateLimitHits: 4 },
    { keyId: 'key_test_1', label: 'Local dev', requests: 2_140, clientErrors: 42, serverErrors: 8, rateLimitHits: 0 },
  ],
}

type WindowId = '24h' | '7d' | '30d'
const WINDOWS: { id: WindowId; label: string; days: number }[] = [
  { id: '24h', label: '24 h', days: 1 },
  { id: '7d', label: '7 d', days: 7 },
  { id: '30d', label: '30 d', days: 30 },
]

type FetchOutcome =
  | { kind: 'live'; usage: UsageResponse }
  | { kind: 'demo'; usage: UsageResponse; reason: string }

async function fetchUsage(signal: AbortSignal): Promise<FetchOutcome> {
  try {
    const res = await fetch(USAGE_ENDPOINT, { signal })
    if (!res.ok) throw new Error(`Usage endpoint returned ${res.status}`)
    const raw: unknown = await res.json()
    const parsed = DeveloperUsageResponseSchema.safeParse(raw)
    if (!parsed.success) {
      throw new Error('Usage endpoint returned an unexpected shape')
    }
    return { kind: 'live', usage: parsed.data }
  } catch (err) {
    if (signal.aborted) {
      // Propagate the abort so the caller can distinguish cancellation from a
      // real fetch failure — the caller skips `setState` on abort anyway.
      throw err
    }
    const reason = err instanceof Error ? err.message : 'Usage endpoint unavailable'
    return { kind: 'demo', usage: SAMPLE_USAGE, reason }
  }
}

function formatNumber(n: number): string {
  return n.toLocaleString()
}

function errorRatePercent(clientErrors: number, serverErrors: number, requests: number): number {
  if (requests === 0) return 0
  return ((clientErrors + serverErrors) / requests) * 100
}

function RequestsPerDayChart({ days }: { days: UsageResponse['days'] }) {
  const max = Math.max(1, ...days.map((d) => d.requests))
  return (
    <section aria-labelledby="usage-chart-requests-heading">
      <h3 id="usage-chart-requests-heading">Requests per day</h3>
      <div className="usage-bars" role="list">
        {days.map((d) => (
          <div
            key={d.date}
            className="usage-bar-col"
            role="listitem"
            title={`${d.date}: ${formatNumber(d.requests)} requests`}
          >
            <div className="usage-bar" style={{ height: `${(d.requests / max) * 100}%` }} />
            <span className="usage-bar-label">{d.date.slice(5)}</span>
          </div>
        ))}
      </div>
    </section>
  )
}

function ErrorRateChart({ days }: { days: UsageResponse['days'] }) {
  const totals = days.reduce(
    (acc, d) => {
      acc.client += d.clientErrors
      acc.server += d.serverErrors
      acc.requests += d.requests
      return acc
    },
    { client: 0, server: 0, requests: 0 },
  )
  const total = totals.client + totals.server
  const clientPct = total ? Math.round((totals.client / total) * 100) : 0
  const serverPct = total ? 100 - clientPct : 0
  const rate = errorRatePercent(totals.client, totals.server, totals.requests)

  return (
    <section aria-labelledby="usage-chart-errors-heading">
      <h3 id="usage-chart-errors-heading">Error rate</h3>
      <p className="usage-error-rate" data-testid="usage-error-rate">
        {rate.toFixed(2)}% of requests returned an error (4xx + 5xx)
      </p>
      <div className="error-split" role="img" aria-label={`4xx ${clientPct}%, 5xx ${serverPct}%`}>
        <div className="error-split-bar">
          <div className="error-split-4xx" style={{ width: `${clientPct}%` }} />
          <div className="error-split-5xx" style={{ width: `${serverPct}%` }} />
        </div>
        <ul className="error-split-legend">
          <li>
            <span className="legend-swatch legend-4xx" /> 4xx: {formatNumber(totals.client)} ({clientPct}%)
          </li>
          <li>
            <span className="legend-swatch legend-5xx" /> 5xx: {formatNumber(totals.server)} ({serverPct}%)
          </li>
        </ul>
      </div>
    </section>
  )
}

function PerKeyTable({ keys }: { keys: UsageResponse['keys'] }) {
  return (
    <section aria-labelledby="usage-per-key-heading">
      <h3 id="usage-per-key-heading">Per API key</h3>
      <table className="usage-per-key" aria-label="Per-API-key request volume and error rate">
        <thead>
          <tr>
            <th scope="col">Key</th>
            <th scope="col">Requests</th>
            <th scope="col">Errors</th>
            <th scope="col">Error rate</th>
            <th scope="col">Rate-limit hits</th>
          </tr>
        </thead>
        <tbody>
          {keys.map((k) => (
            <tr key={k.keyId}>
              <th scope="row">{k.label}</th>
              <td>{formatNumber(k.requests)}</td>
              <td>{formatNumber(k.clientErrors + k.serverErrors)}</td>
              <td>{errorRatePercent(k.clientErrors, k.serverErrors, k.requests).toFixed(2)}%</td>
              <td>{formatNumber(k.rateLimitHits)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  )
}

export default function DeveloperDashboard() {
  const [usage, setUsage] = useState<UsageResponse | null>(null)
  const [provenance, setProvenance] = useState<'live' | 'demo' | null>(null)
  const [demoReason, setDemoReason] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [windowId, setWindowId] = useState<WindowId>('30d')

  useEffect(() => {
    const controller = new AbortController()
    fetchUsage(controller.signal)
      .then((outcome) => {
        setUsage(outcome.usage)
        setProvenance(outcome.kind)
        if (outcome.kind === 'demo') setDemoReason(outcome.reason)
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return
        setError(err instanceof Error ? err.message : 'Failed to load usage')
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })
    return () => controller.abort()
  }, [])

  const windowDays = useMemo(() => {
    const w = WINDOWS.find((x) => x.id === windowId)
    return w?.days ?? 30
  }, [windowId])

  // The server returns days oldest → newest. Filter to the selected window
  // from the tail so "24 h" shows the most recent day.
  const visibleDays = useMemo(() => {
    if (!usage) return []
    return usage.days.slice(-windowDays)
  }, [usage, windowDays])

  const totalRequests = useMemo(
    () => visibleDays.reduce((sum, d) => sum + d.requests, 0),
    [visibleDays],
  )

  const setWindow = useCallback((id: WindowId) => setWindowId(id), [])

  if (loading) {
    return (
      <div className="developer-dashboard" role="status" aria-live="polite">
        Loading usage…
      </div>
    )
  }

  if (error) {
    return (
      <div className="developer-dashboard" role="alert">
        Error: {error}
      </div>
    )
  }

  if (!usage || usage.days.length === 0) {
    return (
      <div className="developer-dashboard" role="status" aria-live="polite">
        No usage data.
      </div>
    )
  }

  return (
    <div className="developer-dashboard">
      <header className="developer-dashboard-header">
        <h2>Developer usage</h2>
        {provenance === 'demo' && (
          <span
            className="developer-dashboard-badge"
            role="status"
            title={demoReason ?? 'Showing sample data'}
          >
            Sample data
          </span>
        )}
        <p className="developer-dashboard-total">
          Total requests ({WINDOWS.find((w) => w.id === windowId)?.label}): {formatNumber(totalRequests)}
        </p>
      </header>

      <div role="tablist" aria-label="Time window" className="developer-dashboard-windows">
        {WINDOWS.map((w) => (
          <button
            key={w.id}
            type="button"
            role="tab"
            aria-selected={windowId === w.id}
            onClick={() => setWindow(w.id)}
            className={`developer-dashboard-window ${windowId === w.id ? 'active' : ''}`}
          >
            {w.label}
          </button>
        ))}
      </div>

      {visibleDays.length === 0 ? (
        <p role="status" aria-live="polite">
          No usage in the selected window.
        </p>
      ) : (
        <>
          <RequestsPerDayChart days={visibleDays} />
          <ErrorRateChart days={visibleDays} />
          <PerKeyTable keys={usage.keys} />
        </>
      )}
    </div>
  )
}
