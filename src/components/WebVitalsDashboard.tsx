/**
 * Real-user monitoring dashboard for Web Vitals (#1203).
 *
 * Displays p75 LCP, INP, and CLS collected by the existing `useWebVitals` hook.
 * Respects analytics consent: shows a placeholder when consent has not been given.
 * Thresholds are from the Core Web Vitals specification (Google / web.dev).
 */
import { useWebVitals } from '../hooks/useWebVitals'
import { usePreferences } from '../preferences/PreferencesContext'

interface MetricRowProps {
  name: string
  value: number | null
  unit: string
  warnAt: number
  badAt: number
}

function MetricRow({ name, value, unit, warnAt, badAt }: MetricRowProps) {
  const color =
    value === null ? 'text-gray-500'
    : value <= warnAt ? 'text-green-400'
    : value <= badAt ? 'text-yellow-400'
    : 'text-red-400'

  return (
    <div className="flex items-center justify-between py-2 border-b border-gray-700 last:border-0">
      <span className="text-sm text-gray-300">{name}</span>
      <span className={`text-sm font-mono font-semibold ${color}`}>
        {value === null ? '—' : `${value.toFixed(0)} ${unit}`}
      </span>
    </div>
  )
}

export function WebVitalsDashboard() {
  const vitals = useWebVitals()
  const { preferences } = usePreferences()

  if (!preferences.analyticsConsent) {
    return (
      <p className="text-sm text-gray-500 italic">
        Web Vitals are not collected until analytics consent is given.
      </p>
    )
  }

  return (
    <section aria-label="Web Vitals" className="rounded-xl bg-gray-900 border border-gray-700 p-4">
      <h3 className="text-sm font-semibold mb-3">Web Vitals (this session)</h3>
      <MetricRow name="LCP" value={vitals?.lcp ?? null} unit="ms" warnAt={2500} badAt={4000} />
      <MetricRow name="INP" value={vitals?.inp ?? null} unit="ms" warnAt={200}  badAt={500} />
      <MetricRow name="CLS" value={vitals?.cls !== undefined ? vitals.cls * 1000 : null} unit="×10⁻³" warnAt={100} badAt={250} />
      <p className="text-xs text-gray-500 mt-3">
        Values are from the current page session only. Green ≤ good, yellow = needs improvement, red = poor.
      </p>
    </section>
  )
}
