import { useState, useEffect, useCallback, useRef, useMemo } from 'react'
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ReferenceArea,
} from 'recharts'
import type { PriceHistoryEntry } from '../../types'
import { formatChartTimeWithTz, formatPriceShort, formatTimestamp, getTimezoneAbbr } from '../../utils/format'
import { rasterizeChartToDataUrl } from '../../utils/chartExport'
import { loadChartExport } from '../../utils/deferredExports'
import { useReducedMotion } from '../../hooks/useReducedMotion'
import { calculateRollingStatistics } from '../../utils/rollingStatistics'
import type { ChartPalette } from '../../utils/chartTheme'
import { buildSourceCoverageData } from '../../utils/priceHistoryCoverage'
import { findPriceHistoryGaps } from '../../utils/priceHistoryGaps'
import { useIsRtl } from '../../hooks/useIsRtl'
import { DataQualityReportModal } from '../DataQualityReportModal'
import { ChartToolbar } from './toolbar'
import { AnnotationControls, CoveragePanel, CustomTooltip, OverlayLegend } from './overlays'
import { ChartStats, RollingStatsLegend } from './stats'
import {
  filterByRange,
  normaliseToPercent,
  type ChartAnnotation,
  type ChartPoint,
  type OverlayPair,
  type TimeRange,
} from './types'

export function ChartContent({
  data,
  pair,
  timeRange,
  onTimeRangeChange,
  fullScreen,
  onToggleFullScreen,
  palette,
  loadingMore,
  hasMore,
  onLoadMore,
  timezone = 'UTC',
  overlayPairs = [],
  annotations = [],
  rollingStats = true,
}: {
  data: PriceHistoryEntry[]
  pair: string
  timeRange: TimeRange
  onTimeRangeChange: (r: TimeRange) => void
  fullScreen: boolean
  onToggleFullScreen: () => void
  palette: ChartPalette
  loadingMore: boolean
  hasMore: boolean
  onLoadMore?: () => Promise<void>
  timezone?: string
  overlayPairs?: OverlayPair[]
  annotations?: ChartAnnotation[]
  rollingStats?: boolean
}) {
  const isRtl = useIsRtl()
  // Zoom/pan state
  const [zoomDomain, setZoomDomain] = useState<[number, number] | null>(null)
  const [isPanning, setIsPanning] = useState(false)
  const panStartRef = useRef<{ x: number; domain: [number, number] } | null>(null)
  // Touch zoom/pan state (#301) — single-finger pan, two-finger pinch zoom
  const touchStateRef = useRef<
    | { mode: 'pan'; startX: number; domain: [number, number] }
    | { mode: 'pinch'; startDist: number; domain: [number, number] }
    | null
  >(null)
  // Toggle individual overlay pairs on/off
  const [hiddenPairs, setHiddenPairs] = useState<Set<string>>(new Set())
  const [hiddenCoverageSources, setHiddenCoverageSources] = useState<Set<string>>(new Set())
  const [coverageVisible, setCoverageVisible] = useState(false)
  // Whether to show normalised % change (used when overlays present)
  const [normalised, setNormalised] = useState(false)
  // Whether accessible data table is shown
  const [tableVisible, setTableVisible] = useState(false)
  // Chart export (#299)
  const chartWrapperRef = useRef<HTMLDivElement>(null)
  const exportMenuRef = useRef<HTMLDivElement>(null)
  const [exportMenuOpen, setExportMenuOpen] = useState(false)
  const [exporting, setExporting] = useState(false)
  const [reportModalOpen, setReportModalOpen] = useState(false)

  useEffect(() => {
    if (!exportMenuOpen) return
    const handleClickOutside = (e: MouseEvent) => {
      if (exportMenuRef.current && !exportMenuRef.current.contains(e.target as Node)) {
        setExportMenuOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [exportMenuOpen])

  // #302 – Track previous data length to detect incremental real-time appends.
  // Only animate (isAnimationActive) on first render or time-range change;
  // suppress it on incremental appends so the chart doesn't re-animate on every tick.
  const reducedMotion = useReducedMotion()
  const prevDataLengthRef = useRef<number>(0)
  const prevTimeRangeRef = useRef<TimeRange>(timeRange)
  const isRangeChange = prevTimeRangeRef.current !== timeRange
  if (isRangeChange) prevTimeRangeRef.current = timeRange
  const filteredLength = filterByRange(data, timeRange).length
  const isIncremental = !isRangeChange && prevDataLengthRef.current > 0 && filteredLength > prevDataLengthRef.current
  prevDataLengthRef.current = filteredLength
  // Animate only on initial mount or range change, not on real-time appends or when reduced motion is active
  const shouldAnimate = !isIncremental && !reducedMotion

  // #305 – Annotation management state
  const [localAnnotations, setLocalAnnotations] = useState<ChartAnnotation[]>(annotations)
  const [annotationFormOpen, setAnnotationFormOpen] = useState(false)
  const [annotationDraft, setAnnotationDraft] = useState<{ timestamp: number; label: string; note: string }>({
    timestamp: Date.now(),
    label: '',
    note: '',
  })

  // Sync external annotations prop into local state
  useEffect(() => {
    setLocalAnnotations(annotations)
  }, [annotations])

  const tzAbbr = getTimezoneAbbr(timezone)
  const filteredData = filterByRange(data, timeRange)
  const potentialGaps = useMemo(() => findPriceHistoryGaps(filteredData), [filteredData])
  const showRollingStats = rollingStats !== false
  const rollingStatistics = showRollingStats ? calculateRollingStatistics(filteredData) : []

  const chartData = filteredData
    .slice()
    .reverse()
    .map((d, i) => {
      const statistic = rollingStatistics[rollingStatistics.length - 1 - i]
      return {
        ...d,
        time: formatChartTimeWithTz(d.timestamp, timezone),
        idx: i,
        rollingMedian: statistic?.median ?? Number.NaN,
        rangeLow: statistic?.low ?? Number.NaN,
        rangeHigh: statistic?.high ?? Number.NaN,
        rangeBandBase: statistic?.low ?? Number.NaN,
        rangeBandWidth: statistic ? statistic.high - statistic.low : Number.NaN,
        sampleCount: statistic?.sampleCount ?? 0,
      }
    })

  // Build overlay series (filter by range, normalise if needed)
  const hasOverlays = overlayPairs.length > 0
  const activeOverlays = overlayPairs.filter((op) => !hiddenPairs.has(op.pair))

  // Build a merged dataset for the overlay line chart
  // Each row is keyed by index; primary pair uses 'price', overlays use pair name as key
  const mergedChartData = useMemo(() => {
    if (!hasOverlays) return chartData
    // Normalise primary
    const primaryNorm = normalised ? normaliseToPercent(chartData) : null
    const normaliseStatistic = (value: number) => {
      const basePrice = chartData[0]?.price ?? 0
      return normalised && basePrice !== 0 ? ((value - basePrice) / basePrice) * 100 : value
    }
    const base = chartData.map((d, i) => ({
      ...d,
      [pair]: normalised && primaryNorm ? primaryNorm[i].pct : d.price,
      rollingMedian: normaliseStatistic(d.rollingMedian),
      rangeLow: normaliseStatistic(d.rangeLow),
      rangeHigh: normaliseStatistic(d.rangeHigh),
      rangeBandBase: normaliseStatistic(d.rangeLow),
      rangeBandWidth: normaliseStatistic(d.rangeHigh) - normaliseStatistic(d.rangeLow),
    }))
    // Merge each overlay
    for (const op of overlayPairs) {
      const opFiltered = filterByRange(op.data, timeRange).slice().reverse()
      const opNorm = normalised ? normaliseToPercent(opFiltered) : null
      opFiltered.forEach((pt, i) => {
        if (i < base.length) {
          base[i] = {
            ...base[i],
            [op.pair]: normalised && opNorm ? opNorm[i].pct : pt.price,
          }
        }
      })
    }
    return base
  }, [hasOverlays, chartData, pair, overlayPairs, normalised, timeRange])

  const prices = chartData.map((d) => d.price)
  const minP = Math.min(...prices)
  const maxP = Math.max(...prices)
  const pad = (maxP - minP) * 0.1 || maxP * 0.05

  const totalPoints = mergedChartData.length
  const activeDomain = useMemo<[number, number]>(() => zoomDomain ?? [0, totalPoints - 1], [zoomDomain, totalPoints])

  // Reset zoom when data or range changes
  useEffect(() => {
    setZoomDomain(null)
  }, [timeRange, data])

  const handleWheel = useCallback(
    (e: React.WheelEvent) => {
      e.preventDefault()
      const [lo, hi] = activeDomain
      const span = hi - lo
      const factor = e.deltaY < 0 ? 0.8 : 1.25
      const newSpan = Math.max(2, Math.min(totalPoints - 1, Math.round(span * factor)))
      const center = (lo + hi) / 2
      const newLo = Math.max(0, Math.round(center - newSpan / 2))
      const newHi = Math.min(totalPoints - 1, newLo + newSpan)
      setZoomDomain([newLo, newHi])
    },
    [activeDomain, totalPoints],
  )

  const handleMouseDown = useCallback(
    (e: React.MouseEvent) => {
      setIsPanning(true)
      panStartRef.current = { x: e.clientX, domain: [...activeDomain] as [number, number] }
    },
    [activeDomain],
  )

  const handleMouseMove = useCallback(
    (e: React.MouseEvent) => {
      if (!isPanning || !panStartRef.current) return
      const dx = e.clientX - panStartRef.current.x
      const [lo, hi] = panStartRef.current.domain
      const span = hi - lo
      // ~300px = full span, scale pixels to index shift
      const shift = -Math.round((dx / 300) * span)
      const newLo = Math.max(0, Math.min(totalPoints - 1 - span, lo + shift))
      setZoomDomain([newLo, newLo + span])
    },
    [isPanning, totalPoints],
  )

  const handleMouseUp = useCallback(() => setIsPanning(false), [])

  const handleDoubleClick = useCallback(() => setZoomDomain(null), [])

  // Touch pan/pinch-zoom (#301) — mirrors the mouse wheel/drag behaviour for touch devices
  const handleTouchStart = useCallback(
    (e: React.TouchEvent) => {
      if (e.touches.length === 1) {
        touchStateRef.current = {
          mode: 'pan',
          startX: e.touches[0].clientX,
          domain: [...activeDomain] as [number, number],
        }
      } else if (e.touches.length === 2) {
        const dist = Math.hypot(
          e.touches[0].clientX - e.touches[1].clientX,
          e.touches[0].clientY - e.touches[1].clientY,
        )
        touchStateRef.current = { mode: 'pinch', startDist: dist, domain: [...activeDomain] as [number, number] }
      }
    },
    [activeDomain],
  )

  const handleTouchMove = useCallback(
    (e: React.TouchEvent) => {
      const state = touchStateRef.current
      if (!state) return

      if (state.mode === 'pan' && e.touches.length === 1) {
        e.preventDefault()
        const dx = e.touches[0].clientX - state.startX
        const [lo, hi] = state.domain
        const span = hi - lo
        const shift = -Math.round((dx / 300) * span)
        const newLo = Math.max(0, Math.min(totalPoints - 1 - span, lo + shift))
        setZoomDomain([newLo, newLo + span])
      } else if (state.mode === 'pinch' && e.touches.length === 2) {
        e.preventDefault()
        const dist = Math.hypot(
          e.touches[0].clientX - e.touches[1].clientX,
          e.touches[0].clientY - e.touches[1].clientY,
        )
        const ratio = state.startDist / (dist || 1)
        const [lo, hi] = state.domain
        const span = hi - lo
        const newSpan = Math.max(2, Math.min(totalPoints - 1, Math.round(span * ratio)))
        const center = (lo + hi) / 2
        const newLo = Math.max(0, Math.round(center - newSpan / 2))
        const newHi = Math.min(totalPoints - 1, newLo + newSpan)
        setZoomDomain([newLo, newHi])
      }
    },
    [totalPoints],
  )

  const handleTouchEnd = useCallback(() => {
    touchStateRef.current = null
  }, [])

  const visibleData = mergedChartData.slice(activeDomain[0], activeDomain[1] + 1)
  const coverageData = useMemo(
    () => buildSourceCoverageData(chartData.slice(activeDomain[0], activeDomain[1] + 1)),
    [chartData, activeDomain],
  )

  // Human-readable label for the currently zoomed date range (#301)
  const zoomedRangeLabel =
    zoomDomain && visibleData.length > 0
      ? `${formatTimestamp(visibleData[0].timestamp)} – ${formatTimestamp(visibleData[visibleData.length - 1].timestamp)}`
      : null

  const handleExport = useCallback(
    async (format: 'png' | 'svg' | 'pdf') => {
      const container = chartWrapperRef.current
      if (!container) return
      setExportMenuOpen(false)
      setExporting(true)
      try {
        const { exportChartAsPng, exportChartAsSvg } = await loadChartExport()
        const bgColor = palette.background
        const safePair = pair.replace(/\//g, '-')
        const filename = `${safePair}_${timeRange}.${format}`
        if (format === 'svg') {
          exportChartAsSvg(container, filename, bgColor)
        } else if (format === 'pdf') {
          const chart = await rasterizeChartToDataUrl(container, bgColor)
          const { exportPriceHistoryPdf } = await import('../../utils/pdfExport')
          exportPriceHistoryPdf({ pair, history: data, chart, filename, palette })
        } else {
          await exportChartAsPng(container, filename, bgColor)
        }
      } finally {
        setExporting(false)
      }
    },
    [palette, pair, timeRange, data],
  )

  // Check if user scrolled near the start to trigger load more
  useEffect(() => {
    if (!hasMore || !onLoadMore || loadingMore) return

    const [lo] = activeDomain
    // If user zoomed/panned to show first 25% of data, load more
    if (lo < Math.max(5, totalPoints * 0.25)) {
      onLoadMore()
    }
  }, [activeDomain, hasMore, onLoadMore, loadingMore, totalPoints])

  return (
    <div className="flex flex-col h-full">
      <ChartToolbar
        pair={pair}
        loadingMore={loadingMore}
        tzAbbr={tzAbbr}
        timeRange={timeRange}
        onTimeRangeChange={onTimeRangeChange}
        coverageVisible={coverageVisible}
        setCoverageVisible={setCoverageVisible}
        hasOverlays={hasOverlays}
        normalised={normalised}
        setNormalised={setNormalised}
        tableVisible={tableVisible}
        setTableVisible={setTableVisible}
        zoomedRangeLabel={zoomedRangeLabel}
        zoomDomain={zoomDomain}
        setZoomDomain={setZoomDomain}
        exportMenuRef={exportMenuRef}
        exportMenuOpen={exportMenuOpen}
        setExportMenuOpen={setExportMenuOpen}
        exporting={exporting}
        handleExport={handleExport}
        setReportModalOpen={setReportModalOpen}
        fullScreen={fullScreen}
        onToggleFullScreen={onToggleFullScreen}
      />
      <OverlayLegend
        pair={pair}
        overlayPairs={overlayPairs}
        hiddenPairs={hiddenPairs}
        setHiddenPairs={setHiddenPairs}
        palette={palette}
      />
      <RollingStatsLegend showRollingStats={showRollingStats} filteredCount={filteredData.length} hasMore={hasMore} />

      <div
        ref={chartWrapperRef}
        className={`flex-1 min-h-0 ${isPanning ? 'cursor-grabbing' : 'cursor-grab'}`}
        onWheel={handleWheel}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
        onDoubleClick={handleDoubleClick}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        role="img"
        aria-label={`${pair} price chart with ${chartData.length} data points`}
      >
        {hasOverlays ? (
          <ResponsiveContainer width="100%" height="100%">
            {/* #302 – isAnimationActive suppressed on incremental real-time appends */}
            <LineChart data={visibleData}>
              <CartesianGrid strokeDasharray="3 3" stroke={palette.grid} />
              <XAxis
                dataKey="time"
                tick={{ fill: palette.muted, fontSize: 11 }}
                axisLine={{ stroke: palette.border }}
                tickLine={false}
                interval="preserveStartEnd"
                label={{
                  value: tzAbbr,
                  position: isRtl ? 'insideBottomLeft' : 'insideBottomRight',
                  offset: -5,
                  fill: palette.muted,
                  fontSize: 10,
                }}
              />
              <YAxis
                tick={{ fill: palette.muted, fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                tickFormatter={(v: number) => (normalised ? `${v.toFixed(1)}%` : formatPriceShort(v))}
                width={80}
              />
              {/* #300 – Custom tooltip with sources, confidence, oracle count, % change */}
              <Tooltip
                content={
                  <CustomTooltip
                    tzAbbr={tzAbbr}
                    allData={visibleData as ChartPoint[]}
                    palette={palette}
                    normalised={normalised}
                    showRollingStats={showRollingStats}
                  />
                }
              />
              {potentialGaps.map((gap) => (
                <ReferenceArea
                  key={`${gap.startTimestamp}-${gap.endTimestamp}`}
                  x1={formatChartTimeWithTz(gap.startTimestamp, timezone)}
                  x2={formatChartTimeWithTz(gap.endTimestamp, timezone)}
                  fill="#f59e0b"
                  fillOpacity={0.12}
                  stroke="#f59e0b"
                  strokeDasharray="4 2"
                />
              ))}
              {/* #305 – Annotations as vertical reference lines */}
              {localAnnotations.map((ann) => {
                const annTime = formatChartTimeWithTz(ann.timestamp, timezone)
                return (
                  <ReferenceLine
                    key={ann.id}
                    x={annTime}
                    stroke={ann.color ?? '#f59e0b'}
                    strokeDasharray="4 2"
                    label={{
                      value: ann.label,
                      position: 'top',
                      fill: ann.color ?? '#f59e0b',
                      fontSize: 10,
                    }}
                  />
                )
              })}
              <Line
                type="monotone"
                dataKey={pair}
                stroke={palette.series[0].color}
                strokeDasharray={palette.series[0].dash}
                strokeWidth={2}
                dot={false}
                activeDot={{ r: 4 }}
                isAnimationActive={shouldAnimate}
                animationDuration={400}
                animationEasing="ease-out"
              />
              {activeOverlays.map((op, i) => (
                <Line
                  key={op.pair}
                  type="monotone"
                  dataKey={op.pair}
                  stroke={palette.series[(i + 1) % palette.series.length].color}
                  strokeDasharray={palette.series[(i + 1) % palette.series.length].dash}
                  strokeWidth={1.5}
                  dot={false}
                  activeDot={{ r: 3 }}
                  isAnimationActive={shouldAnimate}
                  animationDuration={400}
                  animationEasing="ease-out"
                />
              ))}
            </LineChart>
          </ResponsiveContainer>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            {/* #302 – isAnimationActive suppressed on incremental real-time appends */}
            <AreaChart data={visibleData}>
              <defs>
                <linearGradient id={`priceGradient${fullScreen ? 'Fs' : ''}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={palette.series[0].color} stopOpacity={0.3} />
                  <stop offset="100%" stopColor={palette.series[0].color} stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke={palette.grid} />
              <XAxis
                dataKey="time"
                tick={{ fill: palette.muted, fontSize: 11 }}
                axisLine={{ stroke: palette.border }}
                tickLine={false}
                interval="preserveStartEnd"
                label={{
                  value: tzAbbr,
                  position: isRtl ? 'insideBottomLeft' : 'insideBottomRight',
                  offset: -5,
                  fill: palette.muted,
                  fontSize: 10,
                }}
              />
              <YAxis
                orientation={isRtl ? 'right' : 'left'}
                domain={[minP - pad, maxP + pad]}
                tick={{ fill: palette.muted, fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                tickFormatter={(v: number) => formatPriceShort(v)}
                width={80}
              />
              {/* #300 – Custom tooltip with sources, confidence, oracle count, % change */}
              <Tooltip
                content={
                  <CustomTooltip
                    tzAbbr={tzAbbr}
                    allData={visibleData as ChartPoint[]}
                    palette={palette}
                    normalised={false}
                    showRollingStats={showRollingStats}
                  />
                }
              />
              {potentialGaps.map((gap) => (
                <ReferenceArea
                  key={`${gap.startTimestamp}-${gap.endTimestamp}`}
                  x1={formatChartTimeWithTz(gap.startTimestamp, timezone)}
                  x2={formatChartTimeWithTz(gap.endTimestamp, timezone)}
                  fill="#f59e0b"
                  fillOpacity={0.12}
                  stroke="#f59e0b"
                  strokeDasharray="4 2"
                />
              ))}
              {/* #305 – Annotations as vertical reference lines */}
              {localAnnotations.map((ann) => {
                const annTime = formatChartTimeWithTz(ann.timestamp, timezone)
                return (
                  <ReferenceLine
                    key={ann.id}
                    x={annTime}
                    stroke={ann.color ?? '#f59e0b'}
                    strokeDasharray="4 2"
                    label={{
                      value: ann.label,
                      position: 'top',
                      fill: ann.color ?? '#f59e0b',
                      fontSize: 10,
                    }}
                  />
                )
              })}
              <Area
                type="monotone"
                dataKey="price"
                stroke={palette.series[0].color}
                strokeDasharray={palette.series[0].dash}
                strokeWidth={2}
                fill={`url(#priceGradient${fullScreen ? 'Fs' : ''})`}
                dot={false}
                activeDot={{ r: 4, fill: palette.series[0].color }}
                isAnimationActive={shouldAnimate}
                animationDuration={400}
                animationEasing="ease-out"
              />
            </AreaChart>
          </ResponsiveContainer>
        )}
      </div>

      {coverageVisible && (
        <CoveragePanel
          coverageData={coverageData}
          hiddenCoverageSources={hiddenCoverageSources}
          setHiddenCoverageSources={setHiddenCoverageSources}
          palette={palette}
          timezone={timezone}
        />
      )}
      <AnnotationControls
        localAnnotations={localAnnotations}
        setLocalAnnotations={setLocalAnnotations}
        annotationFormOpen={annotationFormOpen}
        setAnnotationFormOpen={setAnnotationFormOpen}
        annotationDraft={annotationDraft}
        setAnnotationDraft={setAnnotationDraft}
      />
      <ChartStats
        pair={pair}
        tzAbbr={tzAbbr}
        chartData={chartData as ChartPoint[]}
        visibleData={visibleData as ChartPoint[]}
        tableVisible={tableVisible}
        hasMore={hasMore}
        fullScreen={fullScreen}
      />
      <DataQualityReportModal
        isOpen={reportModalOpen}
        onClose={() => setReportModalOpen(false)}
        pair={pair}
        selectedTimestamp={data[data.length - 1]?.timestamp}
        selectedPrice={data[data.length - 1]?.price}
        availableSources={data[data.length - 1]?.sources}
      />
    </div>
  )
}
