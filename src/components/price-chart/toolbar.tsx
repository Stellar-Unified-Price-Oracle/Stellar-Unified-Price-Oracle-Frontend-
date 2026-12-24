import type { Dispatch, RefObject, SetStateAction } from 'react'
import { TIME_RANGES, type TimeRange } from './types'

export interface ChartToolbarProps {
  pair: string
  loadingMore: boolean
  tzAbbr: string
  timeRange: TimeRange
  onTimeRangeChange: (range: TimeRange) => void
  coverageVisible: boolean
  setCoverageVisible: Dispatch<SetStateAction<boolean>>
  hasOverlays: boolean
  normalised: boolean
  setNormalised: Dispatch<SetStateAction<boolean>>
  tableVisible: boolean
  setTableVisible: Dispatch<SetStateAction<boolean>>
  zoomedRangeLabel: string | null
  zoomDomain: [number, number] | null
  setZoomDomain: Dispatch<SetStateAction<[number, number] | null>>
  exportMenuRef: RefObject<HTMLDivElement | null>
  exportMenuOpen: boolean
  setExportMenuOpen: Dispatch<SetStateAction<boolean>>
  exporting: boolean
  handleExport: (format: 'png' | 'svg' | 'pdf') => Promise<void>
  setReportModalOpen: Dispatch<SetStateAction<boolean>>
  fullScreen: boolean
  onToggleFullScreen: () => void
}

export function ChartToolbar({
  pair,
  loadingMore,
  tzAbbr,
  timeRange,
  onTimeRangeChange,
  coverageVisible,
  setCoverageVisible,
  hasOverlays,
  normalised,
  setNormalised,
  tableVisible,
  setTableVisible,
  zoomedRangeLabel,
  zoomDomain,
  setZoomDomain,
  exportMenuRef,
  exportMenuOpen,
  setExportMenuOpen,
  exporting,
  handleExport,
  setReportModalOpen,
  fullScreen,
  onToggleFullScreen,
}: ChartToolbarProps) {
  const rangeBar = (
    <div className="flex items-center gap-1" role="group" aria-label="Time range selector">
      {TIME_RANGES.map((r) => (
        <button
          key={r.value}
          type="button"
          onClick={() => onTimeRangeChange(r.value)}
          className={`px-2.5 py-1 text-xs font-medium rounded-lg transition-colors ${
            timeRange === r.value
              ? 'bg-cyan-500/20 text-cyan-400 border border-cyan-500/40'
              : 'text-gray-400 hover:text-gray-200 hover:bg-gray-700'
          }`}
          aria-pressed={timeRange === r.value}
          aria-label={`${r.label} time range`}
        >
          {r.label}
        </button>
      ))}
    </div>
  )
  return (
    <>
      <div className="flex items-center justify-between mb-3 flex-shrink-0">
        <div className="flex items-center gap-2">
          <h3 className="text-sm font-medium text-gray-500 dark:text-gray-400">{pair} Price History</h3>
          {loadingMore && (
            <div className="flex items-center gap-1 text-xs text-blue-500">
              <div className="animate-spin w-3 h-3 border border-blue-500 border-t-transparent rounded-full" />
              Loading more...
            </div>
          )}
          <span className="text-xs text-gray-500 bg-gray-800 px-1.5 py-0.5 rounded font-mono" title="Chart timezone">
            {tzAbbr}
          </span>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {rangeBar}
          <button
            type="button"
            onClick={() => setCoverageVisible((visible) => !visible)}
            className={`px-2 py-1 text-xs rounded-lg border transition-colors ${
              coverageVisible
                ? 'bg-cyan-500/20 text-cyan-400 border-cyan-500/40'
                : 'text-gray-400 border-gray-700 hover:text-gray-200 hover:bg-gray-700'
            }`}
            aria-pressed={coverageVisible}
            aria-label="Toggle per-source coverage overlay"
          >
            Coverage
          </button>
          {hasOverlays && (
            <button
              type="button"
              onClick={() => setNormalised((n) => !n)}
              className={`px-2 py-1 text-xs rounded-lg border transition-colors ${
                normalised
                  ? 'bg-cyan-500/20 text-cyan-400 border-cyan-500/40'
                  : 'text-gray-400 border-gray-700 hover:text-gray-200 hover:bg-gray-700'
              }`}
              aria-pressed={normalised}
              aria-label="Toggle % change normalisation"
            >
              % Change
            </button>
          )}
          <button
            type="button"
            onClick={() => setTableVisible((v) => !v)}
            className={`px-2 py-1 text-xs rounded-lg border transition-colors ${
              tableVisible
                ? 'bg-cyan-500/20 text-cyan-400 border-cyan-500/40'
                : 'text-gray-400 border-gray-700 hover:text-gray-200 hover:bg-gray-700'
            }`}
            aria-pressed={tableVisible}
            aria-label={tableVisible ? 'Hide data table' : 'Show data table'}
          >
            Table
          </button>
          {zoomedRangeLabel && (
            <span className="text-xs text-cyan-400 font-mono" aria-live="polite">
              {zoomedRangeLabel}
            </span>
          )}
          {zoomDomain && (
            <button
              type="button"
              onClick={() => setZoomDomain(null)}
              className="px-2 py-1 text-xs text-gray-400 hover:text-gray-200 rounded transition-colors"
              aria-label="Reset zoom"
            >
              Reset
            </button>
          )}
          <div className="relative" ref={exportMenuRef}>
            <button
              type="button"
              onClick={() => setExportMenuOpen((o) => !o)}
              disabled={exporting}
              className="px-2 py-1 text-xs rounded-lg border text-gray-400 border-gray-700 hover:text-gray-200 hover:bg-gray-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1"
              aria-haspopup="true"
              aria-expanded={exportMenuOpen}
              aria-label="Export chart"
            >
              {exporting ? (
                <svg className="w-3 h-3 animate-spin" fill="none" viewBox="0 0 24 24" aria-hidden="true">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
                </svg>
              ) : (
                <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"
                  />
                </svg>
              )}
              Export
            </button>
            {exportMenuOpen && (
              <div
                className="absolute end-0 mt-1 w-32 bg-gray-800 border border-gray-700 rounded-xl shadow-lg z-10 overflow-hidden"
                role="menu"
              >
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => handleExport('png')}
                  className="w-full text-start px-3 py-2 text-xs text-gray-300 hover:bg-gray-700 transition-colors"
                >
                  Export as PNG
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => handleExport('svg')}
                  className="w-full text-start px-3 py-2 text-xs text-gray-300 hover:bg-gray-700 transition-colors"
                >
                  Export as SVG
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => handleExport('pdf')}
                  className="w-full text-start px-3 py-2 text-xs text-gray-300 hover:bg-gray-700 transition-colors"
                >
                  Export as PDF
                </button>
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={() => setReportModalOpen(true)}
            className="px-2 py-1 text-xs rounded-lg border text-amber-400 border-amber-600/40 hover:text-amber-200 hover:bg-amber-600/20 transition-colors flex items-center gap-1"
            aria-haspopup="dialog"
            aria-label={`Report data-quality concern for ${pair}`}
          >
            <svg
              className="w-3.5 h-3.5 text-amber-400"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
              />
            </svg>
            Report Concern
          </button>
          <button
            type="button"
            onClick={onToggleFullScreen}
            className="p-1.5 rounded-lg text-gray-400 hover:text-gray-200 hover:bg-gray-700 transition-colors"
            aria-label={fullScreen ? 'Exit full screen' : 'Enter full screen'}
            aria-expanded={fullScreen}
          >
            {fullScreen ? (
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            ) : (
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M4 8V4m0 0h4M4 4l5 5m11-1V4m0 0h-4m4 0l-5 5M4 16v4m0 0h4m-4 0l5-5m11 5l-5-5m5 5v-4m0 4h-4"
                />
              </svg>
            )}
          </button>
        </div>
      </div>
    </>
  )
}
