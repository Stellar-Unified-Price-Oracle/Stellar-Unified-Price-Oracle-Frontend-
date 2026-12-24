import { memo, useState, useEffect, useMemo } from 'react'
import { createPortal } from 'react-dom'
import { getChartPalette, getChartTheme, type ChartTheme } from '../utils/chartTheme'
import { ChartContent } from './price-chart/chart'
import type { PriceChartProps, TimeRange } from './price-chart/types'

export type { ChartAnnotation, OverlayPair, TimeRange } from './price-chart/types'

export const PriceChart = memo(function PriceChart({
  data,
  pair,
  loading,
  loadingMore = false,
  hasMore = false,
  onLoadMore,
  timeRange: externalRange,
  onTimeRangeChange: externalOnChange,
  timezone = 'UTC',
  overlayPairs = [],
  annotations = [],
  rollingStats = true,
}: PriceChartProps) {
  const [theme, setTheme] = useState<ChartTheme>(() => getChartTheme())
  const [fullScreen, setFullScreen] = useState(false)
  const [internalRange, setInternalRange] = useState<TimeRange>('24h')
  const palette = useMemo(() => getChartPalette(theme), [theme])

  const timeRange = externalRange ?? internalRange
  const onTimeRangeChange = externalOnChange ?? setInternalRange

  useEffect(() => {
    const updateTheme = () => setTheme(getChartTheme())
    const observer = new MutationObserver(() => {
      updateTheme()
    })
    observer.observe(document.documentElement, { attributeFilter: ['class'] })
    const mediaQueries = [window.matchMedia('(forced-colors: active)'), window.matchMedia('(prefers-contrast: more)')]
    for (const mediaQuery of mediaQueries) mediaQuery.addEventListener('change', updateTheme)
    return () => {
      observer.disconnect()
      for (const mediaQuery of mediaQueries) mediaQuery.removeEventListener('change', updateTheme)
    }
  }, [])

  useEffect(() => {
    if (!fullScreen) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setFullScreen(false)
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [fullScreen])

  // Prevent body scroll when full-screen
  useEffect(() => {
    document.body.style.overflow = fullScreen ? 'hidden' : ''
    return () => {
      document.body.style.overflow = ''
    }
  }, [fullScreen])

  if (loading) {
    return (
      <div
        className="h-80 bg-gray-100 dark:bg-gray-900/50 border border-gray-200 dark:border-gray-800 rounded-xl flex items-center justify-center"
        role="status"
        aria-label="Loading chart"
      >
        <div className="animate-spin w-8 h-8 border-2 border-cyan-400 border-t-transparent rounded-full" />
      </div>
    )
  }

  if (!data.length) {
    return (
      <div className="h-80 bg-gray-100 dark:bg-gray-900/50 border border-gray-200 dark:border-gray-800 rounded-xl flex items-center justify-center text-gray-400 dark:text-gray-500">
        No historical data available
      </div>
    )
  }

  const inline = (
    <div
      className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-xl p-4 h-80"
      style={{ backgroundColor: palette.background, borderColor: palette.border }}
    >
      <ChartContent
        data={data}
        pair={pair}
        timeRange={timeRange}
        onTimeRangeChange={onTimeRangeChange}
        fullScreen={false}
        onToggleFullScreen={() => setFullScreen(true)}
        palette={palette}
        loadingMore={loadingMore}
        hasMore={hasMore}
        onLoadMore={onLoadMore}
        timezone={timezone}
        overlayPairs={overlayPairs}
        annotations={annotations}
        rollingStats={rollingStats}
      />
    </div>
  )

  const overlay = fullScreen
    ? createPortal(
        <div
          className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`${pair} full screen chart`}
        >
          <div
            className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-xl p-6 w-full max-w-6xl h-[80vh] flex flex-col"
            style={{ backgroundColor: palette.background, borderColor: palette.border }}
          >
            <ChartContent
              data={data}
              pair={pair}
              timeRange={timeRange}
              onTimeRangeChange={onTimeRangeChange}
              fullScreen={true}
              onToggleFullScreen={() => setFullScreen(false)}
              palette={palette}
              loadingMore={loadingMore}
              hasMore={hasMore}
              onLoadMore={onLoadMore}
              timezone={timezone}
              overlayPairs={overlayPairs}
              annotations={annotations}
              rollingStats={rollingStats}
            />
          </div>
        </div>,
        document.body,
      )
    : null

  return (
    <>
      {inline}
      {overlay}
    </>
  )
})
