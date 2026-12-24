import { useMemo, type ReactElement } from 'react'
import type { PriceHistoryEntry } from '../types'
import { formatPrice } from '../utils/format'
import { downloadFile, exportFilename, toCsv } from '../utils/export'
import {
  AVERAGE_PRICES_EXPORT_COLUMNS,
  averagePricesExportRow,
  computePriceAverages,
  type VolumeObservation,
} from '../utils/twapVwap'

interface AveragePricesPanelProps {
  pair: string
  consensusPrice: number
  history: readonly PriceHistoryEntry[]
  /** Optional volume-bearing observations (e.g. SDEX trade aggregations) for VWAP. */
  volumeObservations?: readonly VolumeObservation[]
}

function deviationLabel(value: number | null, consensusPrice: number): string | null {
  if (value === null || consensusPrice <= 0) return null
  const pct = ((value - consensusPrice) / consensusPrice) * 100
  if (!Number.isFinite(pct)) return null
  return `${pct >= 0 ? '+' : ''}${pct.toFixed(2)}% vs consensus`
}

/**
 * Shows TWAP over 5m / 1h / 24h and VWAP alongside the spot consensus price,
 * with CSV/JSON export of the computed averages (#1182).
 */
export function AveragePricesPanel({
  pair,
  consensusPrice,
  history,
  volumeObservations,
}: AveragePricesPanelProps): ReactElement {
  const averages = useMemo(() => computePriceAverages(history, { volumeObservations }), [history, volumeObservations])

  const items = [
    { key: 'twap-5m', label: 'TWAP 5m', value: averages.twap5m },
    { key: 'twap-1h', label: 'TWAP 1h', value: averages.twap1h },
    { key: 'twap-24h', label: 'TWAP 24h', value: averages.twap24h },
    {
      key: 'vwap',
      label: averages.vwapSource === 'sdex' ? 'VWAP (SDEX)' : 'VWAP',
      value: averages.vwap,
    },
  ]

  const exportAverages = (format: 'csv' | 'json'): void => {
    const row = averagePricesExportRow(pair, consensusPrice, averages)
    if (format === 'json') {
      downloadFile(JSON.stringify([row], null, 2), exportFilename(`${pair}-averages`, 'json'), 'application/json')
    } else {
      downloadFile(
        toCsv([{ ...row }], [...AVERAGE_PRICES_EXPORT_COLUMNS]),
        exportFilename(`${pair}-averages`, 'csv'),
        'text/csv',
      )
    }
  }

  return (
    <section
      className="bg-gray-900 border border-gray-800 rounded-xl p-6 mb-6"
      aria-label="Time and volume weighted average prices"
      data-testid="average-prices-panel"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div>
          <h2 className="text-xs text-gray-400 uppercase tracking-wider">Weighted Average Prices</h2>
          <p className="text-xs text-gray-500 mt-1">
            Settlement references computed from history alongside the ${formatPrice(consensusPrice)} consensus price.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => exportAverages('csv')}
            className="px-2.5 py-1 text-xs rounded-lg border border-gray-700 text-gray-300 hover:bg-gray-800 transition-colors"
            aria-label={`Export average prices for ${pair} as CSV`}
          >
            Export CSV
          </button>
          <button
            type="button"
            onClick={() => exportAverages('json')}
            className="px-2.5 py-1 text-xs rounded-lg border border-gray-700 text-gray-300 hover:bg-gray-800 transition-colors"
            aria-label={`Export average prices for ${pair} as JSON`}
          >
            Export JSON
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {items.map((item) => {
          const delta = deviationLabel(item.value, consensusPrice)
          return (
            <div
              key={item.key}
              className="rounded-lg border border-gray-800 bg-gray-950/40 px-4 py-3"
              data-testid={`average-${item.key}`}
            >
              <p className="text-xs text-gray-400">{item.label}</p>
              <p
                className="text-lg font-mono font-semibold text-gray-100 mt-1"
                aria-label={`${item.label}: ${item.value === null ? 'unavailable' : `$${formatPrice(item.value)}`}`}
              >
                {item.value === null ? '—' : `$${formatPrice(item.value)}`}
              </p>
              <p className="text-[11px] text-gray-500 mt-0.5">
                {item.value === null
                  ? item.key === 'vwap'
                    ? 'No volume data'
                    : 'Insufficient history'
                  : (delta ?? 'No deviation data')}
              </p>
            </div>
          )
        })}
      </div>
    </section>
  )
}
