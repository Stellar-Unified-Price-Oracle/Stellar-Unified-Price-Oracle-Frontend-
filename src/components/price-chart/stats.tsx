import { formatPriceShort } from '../../utils/format'
import { sourceTimestampSummaryFor, type ChartPoint } from './types'

export interface RollingStatsLegendProps {
  showRollingStats: boolean
  filteredCount: number
  hasMore: boolean
}

export function RollingStatsLegend({ showRollingStats, filteredCount, hasMore }: RollingStatsLegendProps) {
  const filteredData = { length: filteredCount }
  return (
    <>
      <div className="flex flex-wrap items-center gap-3 mb-2 text-xs" role="group" aria-label="Rolling statistics">
        {showRollingStats && (
          <>
            <span className="inline-flex items-center gap-1.5 text-violet-300">
              <span className="inline-block w-5 border-t-2 border-dashed border-violet-400" aria-hidden="true" />
              Rolling median (20 observations)
            </span>
            <span className="inline-flex items-center gap-1.5 text-gray-400">
              <span
                className="inline-block w-5 h-2 rounded bg-violet-400/20 border border-violet-400/40"
                aria-hidden="true"
              />
              Range band (rolling low–high)
            </span>
          </>
        )}
        <span className="text-gray-500">
          Based on {filteredData.length} loaded observations
          {hasMore ? '; older history may be available by scrolling.' : '.'}
        </span>
      </div>
    </>
  )
}

export interface ChartStatsProps {
  pair: string
  tzAbbr: string
  chartData: ChartPoint[]
  visibleData: ChartPoint[]
  tableVisible: boolean
  hasMore: boolean
  fullScreen: boolean
}

export function ChartStats({
  pair,
  tzAbbr,
  chartData,
  visibleData,
  tableVisible,
  hasMore,
  fullScreen,
}: ChartStatsProps) {
  const sourceTimestampSummary = sourceTimestampSummaryFor
  return (
    <>
      <div className="flex items-center justify-between mt-2 flex-shrink-0 text-xs text-gray-500 dark:text-gray-400">
        <div>
          {chartData.length > 0 && `${chartData.length} price points`}
          {hasMore && ' • More data available'}
        </div>
        {fullScreen && (
          <p className="text-gray-600 dark:text-gray-600">
            Scroll or pinch to zoom · Drag to pan · Double-click to reset · Press Esc to close
          </p>
        )}
      </div>

      {/* #304 Accessible data table fallback */}
      {tableVisible && (
        <div className="mt-4 overflow-x-auto max-h-60 overflow-y-auto rounded-lg border border-gray-700">
          <table className="w-full text-xs text-gray-300" aria-label={`${pair} price history data table (${tzAbbr})`}>
            <thead className="bg-gray-800 sticky top-0">
              <tr>
                <th scope="col" className="px-3 py-2 text-start font-medium text-gray-400">
                  Time ({tzAbbr})
                </th>
                <th scope="col" className="px-3 py-2 text-end font-medium text-gray-400">
                  Price (USD)
                </th>
                <th scope="col" className="px-3 py-2 text-end font-medium text-gray-400">
                  Confidence
                </th>
                <th scope="col" className="px-3 py-2 text-right font-medium text-gray-400">
                  Rolling median
                </th>
                <th scope="col" className="px-3 py-2 text-right font-medium text-gray-400">
                  Range low–high
                </th>
                <th scope="col" className="px-3 py-2 text-left font-medium text-gray-400">
                  Source timestamps
                </th>
              </tr>
            </thead>
            <tbody>
              {visibleData.map((d, i) => (
                <tr key={i} className={i % 2 === 0 ? 'bg-gray-900' : 'bg-gray-850'}>
                  <td className="px-3 py-1.5 font-mono">{d.time}</td>
                  <td className="px-3 py-1.5 text-right font-mono">${formatPriceShort(d.price)}</td>
                  <td className="px-3 py-1.5 text-right">{(d.confidence * 100).toFixed(1)}%</td>
                  <td className="px-3 py-1.5 text-right font-mono">
                    {Number.isFinite(d.rollingMedian) ? `$${formatPriceShort(d.rollingMedian)}` : '—'}
                  </td>
                  <td className="px-3 py-1.5 text-right font-mono">
                    {Number.isFinite(d.rangeLow)
                      ? `$${formatPriceShort(d.rangeLow)} – $${formatPriceShort(d.rangeHigh)}`
                      : '—'}
                  </td>
                  <td className="px-3 py-1.5">{sourceTimestampSummary(d)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {/* sr-only table always present for screen readers */}
      <div className="sr-only" aria-live="polite">
        <table aria-label={`${pair} price history accessible data`}>
          <caption>
            {pair} price data — {chartData.length} points ({tzAbbr})
          </caption>
          <thead>
            <tr>
              <th scope="col">Time</th>
              <th scope="col">Price USD</th>
              <th scope="col">Confidence</th>
              <th scope="col">Contributing source timestamps</th>
            </tr>
          </thead>
          <tbody>
            {chartData.slice(0, 50).map((d, i) => (
              <tr key={i}>
                <td>{d.time}</td>
                <td>{formatPriceShort(d.price)}</td>
                <td>{(d.confidence * 100).toFixed(1)}%</td>
                <td>{sourceTimestampSummary(d)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  )
}
