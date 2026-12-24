import type { Dispatch, SetStateAction } from 'react'
import type { TooltipPayload } from 'recharts'
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { PriceHistoryEntry } from '../../types'
import { formatChartTimeWithTz, formatPriceShort, formatTimestamp } from '../../utils/format'
import type { ChartPalette } from '../../utils/chartTheme'
import { getSourceTimestampState } from '../../utils/sourceTimestamps'
import type { buildSourceCoverageData } from '../../utils/priceHistoryCoverage'
import { ROLLING_STAT_KEYS, type ChartAnnotation, type ChartPoint, type OverlayPair } from './types'

export interface CustomTooltipProps {
  active?: boolean
  payload?: TooltipPayload
  label?: string | number
  tzAbbr: string
  allData: ChartPoint[]
  palette: ChartPalette
  normalised?: boolean
  showRollingStats?: boolean
}

export function CustomTooltip({
  active,
  payload,
  label,
  tzAbbr,
  allData,
  palette,
  normalised,
  showRollingStats = true,
}: CustomTooltipProps) {
  if (!active || !payload || payload.length === 0) return null

  // The first payload entry carries the primary series data
  const raw = payload[0]?.payload as ChartPoint | undefined
  if (!raw) return null

  const pricePayload = payload.filter((point) => !ROLLING_STAT_KEYS.has(String(point.dataKey)))
  const price = typeof raw.price === 'number' ? raw.price : (pricePayload[0]?.value as number | undefined)
  const confidence = typeof raw.confidence === 'number' ? raw.confidence : null
  const sources: string[] = Array.isArray(raw.sources) ? raw.sources : []
  const qualityFlags = raw.qualityFlags as PriceHistoryEntry['qualityFlags']

  // % change vs previous visible point
  let pctChange: number | null = null
  if (!normalised && typeof raw.idx === 'number' && raw.idx > 0) {
    const prev = allData[raw.idx - 1]
    if (prev && prev.price && price) {
      pctChange = ((price - prev.price) / prev.price) * 100
    }
  }

  return (
    <div
      className="rounded-lg border p-3 text-xs shadow-xl min-w-[160px]"
      style={{
        backgroundColor: palette.tooltipBackground,
        borderColor: palette.border,
        color: palette.tooltipForeground,
      }}
    >
      <p className="mb-2" style={{ color: palette.tooltipMuted }}>
        {label} <span className="text-gray-600">({tzAbbr})</span>
      </p>
      {price !== undefined && (
        <p className="font-mono font-semibold text-sm mb-1" style={{ color: palette.tooltipForeground }}>
          {normalised
            ? `${typeof payload[0]?.value === 'number' ? payload[0].value.toFixed(2) : '—'}%`
            : `$${formatPriceShort(price)}`}
        </p>
      )}
      {pctChange !== null && (
        <p className="mb-1 font-mono" style={{ color: palette.series[pctChange >= 0 ? 3 : 4].color }}>
          {pctChange >= 0 ? '▲' : '▼'} {Math.abs(pctChange).toFixed(3)}% vs prev
        </p>
      )}
      {confidence !== null && (
        <p className="mb-1" style={{ color: palette.tooltipMuted }}>
          Confidence: <span style={{ color: palette.tooltipForeground }}>{(confidence * 100).toFixed(1)}%</span>
        </p>
      )}
      {showRollingStats && typeof raw.rollingMedian === 'number' && Number.isFinite(raw.rollingMedian) && (
        <div className="mt-1.5 pt-1.5 border-t border-gray-800 text-gray-300">
          <p>
            Rolling median:{' '}
            <span className="font-mono">
              {normalised ? `${raw.rollingMedian.toFixed(2)}%` : `$${formatPriceShort(raw.rollingMedian)}`}
            </span>
          </p>
          <p className="text-gray-400">
            Range ({raw.sampleCount} obs.):{' '}
            {normalised
              ? `${raw.rangeLow.toFixed(2)}% to ${raw.rangeHigh.toFixed(2)}%`
              : `$${formatPriceShort(raw.rangeLow)} to $${formatPriceShort(raw.rangeHigh)}`}
          </p>
        </div>
      )}
      {sources.length > 0 && (
        <div className="mt-1.5 pt-1.5 border-t" style={{ borderColor: palette.border }}>
          <p className="mb-1" style={{ color: palette.tooltipMuted }}>
            {sources.length} oracle{sources.length !== 1 ? 's' : ''}
          </p>
          <div className="flex flex-wrap gap-1">
            {sources.map((s) => (
              <span
                key={s}
                className="rounded px-1.5 py-0.5 font-mono"
                style={{ backgroundColor: palette.background, color: palette.series[0].color }}
              >
                {s}
              </span>
            ))}
          </div>
          <ul className="mt-1.5 space-y-1" aria-label="Contributing source timestamps">
            {sources.map((source) => {
              const sourceTimestamp = raw.sourceTimestamps?.find((item) => item.source === source)
              const state = getSourceTimestampState(sourceTimestamp, raw.timestamp)
              return (
                <li key={source} style={{ color: palette.tooltipMuted }}>
                  {source}:{' '}
                  {!sourceTimestamp || state === 'unavailable' ? (
                    <span>Unavailable from API</span>
                  ) : (
                    <>
                      <time dateTime={new Date(sourceTimestamp.timestamp).toISOString()}>
                        {formatTimestamp(sourceTimestamp.timestamp)}
                      </time>
                      {state === 'stale' && <span> (stale)</span>}
                    </>
                  )}
                </li>
              )
            })}
          </ul>
        </div>
      )}
      {qualityFlags ? (
        <div className="mt-1.5 border-t border-gray-800 pt-1.5">
          <p className="mb-1 text-gray-500">Quality flags reported by API</p>
          {(['synthetic', 'stale', 'imputed'] as const).map((flag) => (
            <p key={flag} className="text-gray-300">
              {flag}: {qualityFlags[flag] === undefined ? 'not reported' : qualityFlags[flag] ? 'yes' : 'no'}
            </p>
          ))}
        </div>
      ) : (
        <p className="mt-1.5 border-t border-gray-800 pt-1.5 text-gray-500">Quality flags not reported by API</p>
      )}
      {pricePayload.slice(1).map((p, i) => {
        const color = typeof p.color === 'string' ? p.color : '#fff'
        const label = p.name != null ? String(p.name) : `Series ${i + 1}`
        const value = typeof p.value === 'number' ? p.value : undefined
        return (
          <div key={i} className="mt-1.5 pt-1.5 border-t" style={{ borderColor: palette.border }}>
            <p style={{ color }} className="font-mono">
              {label}:{' '}
              {normalised
                ? `${value !== undefined ? value.toFixed(2) : '—'}%`
                : value !== undefined
                  ? `$${formatPriceShort(value)}`
                  : '—'}
            </p>
          </div>
        )
      })}
    </div>
  )
}

export interface OverlayLegendProps {
  pair: string
  overlayPairs: OverlayPair[]
  hiddenPairs: Set<string>
  setHiddenPairs: Dispatch<SetStateAction<Set<string>>>
  palette: ChartPalette
}

export function OverlayLegend({ pair, overlayPairs, hiddenPairs, setHiddenPairs, palette }: OverlayLegendProps) {
  const hasOverlays = overlayPairs.length > 0
  return (
    <>
      {/* Overlay legend */}
      {hasOverlays && (
        <div className="flex flex-wrap items-center gap-3 mb-2" role="group" aria-label="Overlay pairs legend">
          <div className="flex items-center gap-1.5 text-xs">
            <span className="inline-block w-5 border-t-2" style={{ borderColor: palette.series[0].color }} />
            <span style={{ color: palette.series[0].color }}>{pair}</span>
          </div>
          {overlayPairs.map((op, i) => {
            const series = palette.series[(i + 1) % palette.series.length]
            const color = series.color
            const hidden = hiddenPairs.has(op.pair)
            return (
              <button
                key={op.pair}
                type="button"
                onClick={() =>
                  setHiddenPairs((prev) => {
                    const next = new Set(prev)
                    if (next.has(op.pair)) next.delete(op.pair)
                    else next.add(op.pair)
                    return next
                  })
                }
                className={`flex items-center gap-1.5 text-xs transition-opacity ${hidden ? 'opacity-40' : ''}`}
                aria-pressed={!hidden}
                aria-label={`Toggle ${op.pair} overlay`}
                style={{ color }}
              >
                <span
                  className="inline-block w-5 border-t-2"
                  style={{ borderColor: color, borderTopStyle: series.dash === '0' ? 'solid' : 'dashed' }}
                />
                {op.pair}
              </button>
            )
          })}
        </div>
      )}
    </>
  )
}

export interface CoveragePanelProps {
  coverageData: ReturnType<typeof buildSourceCoverageData>
  hiddenCoverageSources: Set<string>
  setHiddenCoverageSources: Dispatch<SetStateAction<Set<string>>>
  palette: ChartPalette
  timezone: string
}

export function CoveragePanel({
  coverageData,
  hiddenCoverageSources,
  setHiddenCoverageSources,
  palette,
  timezone,
}: CoveragePanelProps) {
  const activeCoverageSeries = coverageData.series.filter((item) => !hiddenCoverageSources.has(item.source))
  return (
    <>
      <section
        className="mt-3 rounded-lg border p-3"
        style={{ backgroundColor: palette.background, borderColor: palette.border }}
        aria-label="Per-source observed history coverage"
      >
        <div className="mb-2 flex flex-wrap items-center gap-2" role="group" aria-label="Toggle covered sources">
          {coverageData.series.map((item) => {
            const seriesIndex = coverageData.series.indexOf(item)
            const series = palette.series[seriesIndex % palette.series.length]
            const hidden = hiddenCoverageSources.has(item.source)
            return (
              <button
                key={item.source}
                type="button"
                onClick={() =>
                  setHiddenCoverageSources((previous) => {
                    const next = new Set(previous)
                    if (next.has(item.source)) next.delete(item.source)
                    else next.add(item.source)
                    return next
                  })
                }
                className={`rounded border px-2 py-1 text-xs ${hidden ? 'opacity-50' : ''}`}
                style={{ color: series.color, borderColor: series.color }}
                aria-pressed={!hidden}
                aria-label={`Toggle ${item.source} coverage`}
              >
                {item.source}: {item.percent.toFixed(1)}%
              </button>
            )
          })}
        </div>
        {coverageData.series.length === 0 ? (
          <p className="py-5 text-center text-sm" style={{ color: palette.muted }} role="status">
            Per-source coverage is unavailable because the returned history contains no contributing-source data.
          </p>
        ) : (
          <>
            <div
              className="h-32 w-full"
              role="img"
              aria-label={`Per-source observed coverage across ${coverageData.points.length} historical price points`}
            >
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={coverageData.points}>
                  <CartesianGrid strokeDasharray="3 3" stroke={palette.grid} />
                  <XAxis
                    dataKey="timestamp"
                    tickFormatter={(timestamp: number) => formatChartTimeWithTz(timestamp, timezone)}
                    tick={{ fill: palette.muted, fontSize: 10 }}
                    axisLine={{ stroke: palette.border }}
                    tickLine={false}
                    interval="preserveStartEnd"
                  />
                  <YAxis
                    domain={[0, 100]}
                    ticks={[0, 50, 100]}
                    tickFormatter={(value: number) => `${value}%`}
                    tick={{ fill: palette.muted, fontSize: 10 }}
                    axisLine={false}
                    tickLine={false}
                    width={48}
                  />
                  <Tooltip
                    labelFormatter={(timestamp) => formatChartTimeWithTz(Number(timestamp), timezone)}
                    formatter={(value, name) => {
                      const item = coverageData.series.find((series) => series.dataKey === name)
                      return [`${Number(value).toFixed(0)}%`, item?.source ?? String(name)]
                    }}
                    contentStyle={{
                      backgroundColor: palette.tooltipBackground,
                      borderColor: palette.border,
                      color: palette.tooltipForeground,
                    }}
                    labelStyle={{ color: palette.tooltipMuted }}
                    itemStyle={{ color: palette.tooltipForeground }}
                  />
                  {activeCoverageSeries.map((item) => {
                    const seriesIndex = coverageData.series.indexOf(item)
                    const series = palette.series[seriesIndex % palette.series.length]
                    return (
                      <Line
                        key={item.source}
                        type="stepAfter"
                        dataKey={item.dataKey}
                        name={item.source}
                        stroke={series.color}
                        strokeDasharray={series.dash}
                        strokeWidth={2}
                        dot={false}
                        isAnimationActive={false}
                      />
                    )
                  })}
                </LineChart>
              </ResponsiveContainer>
            </div>
            <p className="mt-2 text-xs" style={{ color: palette.muted }}>
              Coverage is the share of returned price points that report each source as a contributor; it does not
              represent upstream uptime.
            </p>
            <div className="sr-only">
              <table aria-label="Per-source price history coverage data">
                <caption>Coverage by returned historical price point</caption>
                <thead>
                  <tr>
                    <th scope="col">Timestamp</th>
                    {coverageData.series.map((item) => (
                      <th scope="col" key={item.source}>
                        {item.source} coverage
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {coverageData.points.slice(0, 100).map((point, index) => (
                    <tr key={`${point.timestamp}-${index}`}>
                      <td>{formatTimestamp(point.timestamp)}</td>
                      {coverageData.series.map((item) => (
                        <td key={item.source}>{point[item.dataKey] === 100 ? 'Contributed' : 'Not reported'}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>
    </>
  )
}

export interface AnnotationControlsProps {
  localAnnotations: ChartAnnotation[]
  setLocalAnnotations: Dispatch<SetStateAction<ChartAnnotation[]>>
  annotationFormOpen: boolean
  setAnnotationFormOpen: Dispatch<SetStateAction<boolean>>
  annotationDraft: { timestamp: number; label: string; note: string }
  setAnnotationDraft: Dispatch<SetStateAction<{ timestamp: number; label: string; note: string }>>
}

export function AnnotationControls({
  localAnnotations,
  setLocalAnnotations,
  annotationFormOpen,
  setAnnotationFormOpen,
  annotationDraft,
  setAnnotationDraft,
}: AnnotationControlsProps) {
  return (
    <>
      {/* #305 – Annotation controls */}
      <div className="flex items-center gap-2 mt-2 flex-shrink-0">
        <button
          type="button"
          onClick={() => setAnnotationFormOpen((v) => !v)}
          className={`px-2 py-1 text-xs rounded-lg border transition-colors ${
            annotationFormOpen
              ? 'bg-amber-500/20 text-amber-400 border-amber-500/40'
              : 'text-gray-400 border-gray-700 hover:text-gray-200 hover:bg-gray-700'
          }`}
          aria-expanded={annotationFormOpen}
          aria-label="Toggle annotation form"
        >
          + Annotate
        </button>
        {localAnnotations.length > 0 && (
          <span className="text-xs text-gray-500">
            {localAnnotations.length} annotation{localAnnotations.length !== 1 ? 's' : ''}
          </span>
        )}
      </div>
      {annotationFormOpen && (
        <div className="mt-2 p-3 rounded-lg border border-gray-700 bg-gray-900/50 flex flex-col gap-2 flex-shrink-0">
          <p className="text-xs text-gray-400 font-medium">Add Chart Annotation</p>
          <div className="flex gap-2 flex-wrap">
            <input
              type="text"
              placeholder="Label (e.g. Fed announcement)"
              value={annotationDraft.label}
              onChange={(e) => setAnnotationDraft((d) => ({ ...d, label: e.target.value }))}
              className="flex-1 min-w-0 bg-gray-800 border border-gray-700 rounded px-2 py-1 text-xs text-white placeholder-gray-600 focus:outline-none focus:ring-1 focus:ring-amber-500/50"
              aria-label="Annotation label"
            />
            <input
              type="text"
              placeholder="Note (optional)"
              value={annotationDraft.note}
              onChange={(e) => setAnnotationDraft((d) => ({ ...d, note: e.target.value }))}
              className="flex-1 min-w-0 bg-gray-800 border border-gray-700 rounded px-2 py-1 text-xs text-white placeholder-gray-600 focus:outline-none focus:ring-1 focus:ring-amber-500/50"
              aria-label="Annotation note"
            />
          </div>
          <div className="flex items-center gap-2">
            <label className="text-xs text-gray-400" htmlFor="ann-timestamp">
              Time (ms)
            </label>
            <input
              id="ann-timestamp"
              type="number"
              value={annotationDraft.timestamp}
              onChange={(e) => setAnnotationDraft((d) => ({ ...d, timestamp: Number(e.target.value) }))}
              className="w-36 bg-gray-800 border border-gray-700 rounded px-2 py-1 text-xs text-white focus:outline-none focus:ring-1 focus:ring-amber-500/50"
              aria-label="Annotation timestamp"
            />
            <button
              type="button"
              onClick={() => setAnnotationDraft((d) => ({ ...d, timestamp: Date.now() }))}
              className="text-xs text-gray-500 hover:text-gray-300 transition-colors"
            >
              Now
            </button>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={!annotationDraft.label.trim()}
              onClick={() => {
                const ann: ChartAnnotation = {
                  id: crypto.randomUUID(),
                  timestamp: annotationDraft.timestamp,
                  label: annotationDraft.label.trim(),
                  note: annotationDraft.note.trim() || undefined,
                  color: '#f59e0b',
                }
                setLocalAnnotations((prev) => [...prev, ann])
                setAnnotationDraft({ timestamp: Date.now(), label: '', note: '' })
                setAnnotationFormOpen(false)
              }}
              className="px-3 py-1 text-xs bg-amber-600 text-white rounded hover:bg-amber-500 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
            >
              Save
            </button>
            <button
              type="button"
              onClick={() => setAnnotationFormOpen(false)}
              className="px-3 py-1 text-xs text-gray-400 rounded hover:text-gray-200 transition-colors"
            >
              Cancel
            </button>
          </div>
        </div>
      )}
      {localAnnotations.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-2 flex-shrink-0">
          {localAnnotations.map((ann) => (
            <span
              key={ann.id}
              className="inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full border"
              style={{ borderColor: ann.color ?? '#f59e0b', color: ann.color ?? '#f59e0b' }}
              title={ann.note}
              role={ann.kind === 'quality' ? 'note' : undefined}
              aria-label={ann.kind === 'quality' ? `${ann.label}: ${ann.note ?? ''}` : undefined}
            >
              {ann.label}
              {ann.kind !== 'quality' && (
                <button
                  type="button"
                  onClick={() => setLocalAnnotations((prev) => prev.filter((a) => a.id !== ann.id))}
                  className="ml-1 opacity-60 hover:opacity-100 transition-opacity"
                  aria-label={`Remove annotation ${ann.label}`}
                >
                  ×
                </button>
              )}
            </span>
          ))}
        </div>
      )}
    </>
  )
}
