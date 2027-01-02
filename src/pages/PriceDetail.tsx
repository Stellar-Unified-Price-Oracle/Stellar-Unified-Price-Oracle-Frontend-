import { Suspense, useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useSwr } from '../hooks/useSwr'
import { ObservedSourceRange } from '../components/ObservedSourceRange'
import { SourceTickProvenanceLink } from '../components/SourceTickProvenanceLink'
import { ConfidenceChangeExplanation } from '../components/ConfidenceChangeExplanation'
import { PairMovementEffectsPanel } from '../components/PairMovementEffectsPanel'
import { getObservedSourceRange } from '../utils/uncertaintyBand'
import { useReferenceDeviation } from '../hooks/useReferenceDeviation'
import { buildExcludedSourceAnnotations } from '../utils/qualityIncidents'
import { usePriceHistory } from '../hooks/usePriceHistory'
import { useSdexPrice } from '../hooks/useSdexPrice'
import { AveragePricesPanel } from '../components/AveragePricesPanel'
import { fetchPrice } from '../api/rest'
import { PriceDetailSkeleton } from '../components/PriceDetailSkeleton'
import { CsvImportZone } from '../components/CsvImportZone'
import { OnChainComparisonPanel } from '../components/OnChainComparisonPanel'
import { SettlementTimeline } from '../settlement/SettlementTimeline'
import { BacktestTool } from '../components/BacktestTool'
import { ErrorBoundary } from '../components/ErrorBoundary'
import { VisibleSuspense } from '../components/VisibleSuspense'
import { MultiPairOverlayChart } from '../components/MultiPairOverlayChart'
import { MoveAttributionPanel } from '../components/MoveAttributionPanel'
import ReferenceBenchmarkBadge from '../components/ReferenceBenchmarkBadge'
import { PriceQualityDisclosure } from '../components/PriceQualityDisclosure'
import { AnomalyBanner } from '../components/AnomalyBanner'
import { ConfidenceDeviationChart } from '../components/ConfidenceDeviationChart'
import { PairMetadataPanel } from '../components/PairMetadataPanel'
import { PairInversionPreview } from '../components/PairInversionPreview'
import { FeedSymbolDiagnostics } from '../components/FeedSymbolDiagnostics'
import { ProviderPrecisionComparison } from '../components/ProviderPrecisionComparison'
import { formatPrice, timeAgo, formatTimestamp } from '../utils/format'
import { SOURCE_COLORS, getConfidenceColor } from '../utils/sourceColors'
import { LazyPriceChart, LazyPriceHistoryTable, LazyPriceProofPanel } from '../utils/chunks'
import { isValidAssetPair, VALID_PAIRS } from '../types'
import { usePreferences } from '../preferences/PreferencesContext'
import { usePriceContext } from '../context/PriceContext'
import { getStellarAssetForPair, shortenAccount } from '../lib/stellarAssets'
import { CircuitBreakerStatus } from '../components/CircuitBreakerStatus'
import { PinPairButton } from '../components/PinPairButton'
import { PinnedSnapshotCard } from '../components/PinnedSnapshotCard'
import { usePinnedPairs } from '../hooks/usePinnedPairs'
import { useChartUrlState } from '../hooks/useChartUrlState'
import type { ChartRange } from '../lib/urlState'
import { STORAGE_KEYS, readRaw, writeRaw, remove } from '../utils/storage'
import type { CsvRow } from '../components/CsvImportZone'
import type { ExportRow } from '../components/MultiPairOverlayChart'

type DetailTab = 'overview' | 'proof'

/** Canonical on-chain Stellar asset for the feed, resolved via @stellar/stellar-sdk. */
function StellarAssetPanel({ pair }: { pair: string }) {
  const asset = getStellarAssetForPair(pair)

  if (!asset) {
    return (
      <p className="text-sm text-gray-400">
        This feed aggregates an off-chain asset with no canonical on-chain Stellar representation — the Soroban oracle
        roadmap documents how feeds like this get on-chain.
      </p>
    )
  }

  return (
    <div className="flex items-start gap-3">
      <div className="w-10 h-10 rounded-lg bg-cyan-500/10 border border-cyan-500/30 flex items-center justify-center shrink-0">
        <svg className="w-5 h-5 text-cyan-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" aria-hidden="true">
          <circle cx="12" cy="12" r="9" strokeWidth="1.5" />
          <path strokeLinecap="round" strokeWidth="1.5" d="M12 7v10M7 12h10" />
        </svg>
      </div>
      <div className="min-w-0">
        <p className="text-sm font-medium text-gray-100 flex items-center gap-2">
          {asset.label}
          {asset.isNative && (
            <span className="text-[10px] px-1.5 py-0.5 rounded bg-cyan-500/20 text-cyan-400 border border-cyan-500/30 font-semibold uppercase tracking-wide">
              Native
            </span>
          )}
        </p>
        <p className="text-xs text-gray-400 font-mono mt-0.5">{asset.canonical}</p>
        {asset.issuer && (
          <p className="text-xs text-gray-400 mt-0.5">
            Issued by{' '}
            <span className="font-mono text-gray-400" title={asset.issuer}>
              {shortenAccount(asset.issuer)}
            </span>
          </p>
        )}
        <p className="text-[11px] text-gray-400 mt-1">
          This feed is denominated in a Stellar asset — readable on-chain with the Stellar SDK.
        </p>
      </div>
    </div>
  )
}

export function PriceDetail() {
  const { pair } = useParams<{ pair: string }>()
  const navigate = useNavigate()
  const { t } = useTranslation()
  const { preferences, updatePreference } = usePreferences()
  const { attributionHistory } = usePriceContext()
  const [importedData, setImportedData] = useState<CsvRow[] | null>(null)
  const [activeTab, setActiveTab] = useState<DetailTab>('overview')

  // Benchmark state — persisted through utils/storage.ts (registered key).
  const [benchmarkPair, setBenchmarkPair] = useState<string | null>(() => readRaw(STORAGE_KEYS.benchmarkPair))
  const [normalizedMode, setNormalizedMode] = useState(false)

  useEffect(() => {
    if (benchmarkPair === null) {
      remove(STORAGE_KEYS.benchmarkPair)
    } else {
      writeRaw(STORAGE_KEYS.benchmarkPair, benchmarkPair)
    }
  }, [benchmarkPair])

  const decodedPair = pair ? decodeURIComponent(pair) : ''

  // Validate the pair param against the known asset list before fetching
  const isInvalidPair = decodedPair !== '' && !isValidAssetPair(decodedPair)

  // Deep-linkable chart state (#1017/#1153): range, interval, overlays, benchmark,
  // rolling-stat toggles, and the normalized benchmark view all live in the URL,
  // with the benchmark pair additionally persisted via utils/storage.ts.
  const { chartState, setRange, setBenchmark, setNormalized, toggleRollingStat } = useChartUrlState(decodedPair)
  const benchmarkPair = chartState.benchmark
  const normalizedMode = chartState.normalized
  const showRollingStats = chartState.rollingStats.length > 0

  // Always call hooks at the top level (Rules of Hooks), but use `enabled`
  // and `null` pair to prevent network requests for invalid input.
  const {
    data: price,
    loading: priceLoading,
    error: priceError,
  } = useSwr(`price:${decodedPair}`, () => fetchPrice(decodedPair), {
    staleTime: 5000,
    retryCount: 2,
    enabled: !isInvalidPair && decodedPair !== '',
  })

  // Pinned snapshot shown in place of the error when the live price is unavailable (#831)
  const { getPin } = usePinnedPairs()
  const pinnedSnapshot = decodedPair ? getPin(decodedPair) : undefined

  const {
    history,
    loading: historyLoading,
    loadingMore,
    hasMore,
    error: historyError,
    storageNearQuota,
    loadMore,
  } = usePriceHistory(isInvalidPair || !decodedPair ? null : decodedPair, {
    pageSize: preferences.chartHistoryPageSize,
    refreshInterval: preferences.refreshInterval,
  })

  // Benchmark pair history — fetched only when a benchmark pair is selected
  const { history: benchmarkHistory, loading: benchmarkHistoryLoading, error: benchmarkHistoryError } = usePriceHistory(benchmarkPair, {
    pageSize: preferences.chartHistoryPageSize,
    refreshInterval: preferences.refreshInterval,
  })

  // SDEX trade-aggregation volume observations for VWAP (#1182). Shares the
  // `sdex:${pair}` SWR key with OnChainComparisonPanel, so no duplicate request.
  const sdex = useSdexPrice(isInvalidPair ? '' : decodedPair, price?.price)

  // Reference benchmark deviation for the off-chain vs independent-source comparison (#664)
  const aggregateSeries = useMemo(
    () => history.map((h) => ({ timestamp: new Date(h.timestamp).toISOString(), price: h.price })),
    [history],
  )
  const reference = useReferenceDeviation(aggregateSeries, {
    pair: isInvalidPair ? undefined : decodedPair,
  })

  // Quality annotations derived from price history (excluded-source incidents)
  const qualityAnnotations = buildExcludedSourceAnnotations(history)

  const loading = priceLoading || (historyLoading && history.length === 0)
  const showEmptyState = !loading && !priceError && !price
  const currentSourceRange = getObservedSourceRange(
    (attributionHistory.get(decodedPair) ?? []).slice(-1)[0],
    price?.timestamp ?? Number.POSITIVE_INFINITY,
  )

  return (
    // #1197 — use a theme-aware background token instead of hard-coding
    // bg-gray-950 so the page works in both light and dark themes without
    // forcing the always-dark canvas that failed contrast in light mode.
    <div className="-m-6 p-6 bg-[var(--color-surface-page,theme(colors.gray.950))] dark:bg-gray-950">
      <button
        type="button"
        onClick={() => navigate('/dashboard')}
        className="flex items-center gap-1.5 text-sm text-gray-400 hover:text-gray-200 mb-6 transition-colors"
        aria-label={t('priceDetail.backAriaLabel')}
      >
        <svg
          className="rtl-icon-mirror w-4 h-4"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
          aria-hidden="true"
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
        </svg>
        {t('priceDetail.back')}
      </button>

      {!isInvalidPair && decodedPair && <CircuitBreakerStatus pair={decodedPair} />}

      {isInvalidPair ? (
        <div className="p-4 bg-red-900/30 border border-red-800 rounded-xl text-sm text-red-400" role="alert">
          Unknown asset pair: <span className="font-mono text-red-300">{decodedPair}</span>
        </div>
      ) : loading ? (
        <PriceDetailSkeleton />
      ) : priceError ? (
        <div className="space-y-4">
          <div className="p-4 bg-red-900/30 border border-red-800 rounded-xl text-sm text-red-400" role="alert">
            {priceError.message}
          </div>
          {pinnedSnapshot && <PinnedSnapshotCard snapshot={pinnedSnapshot} />}
        </div>
      ) : price ? (
        <div>
          {/* Header */}
          <div className="flex items-center gap-3 mb-6">
            <h1 className="text-2xl font-bold text-gray-100">{price.assetPair}</h1>
            <span className="text-xs px-2 py-0.5 rounded-full bg-cyan-500/20 text-cyan-400 border border-cyan-500/30 font-medium">
              {t('priceDetail.live')}
            </span>
            <div className="ms-auto">
              <PinPairButton price={price} />
            </div>
          </div>

          <PairInversionPreview
            pair={price.assetPair}
            price={price.price}
            onSwitch={(inverted) => navigate(`/price/${encodeURIComponent(inverted)}`)}
          />

          <PairMetadataPanel pair={price.assetPair} metadata={price.pairMetadata} />
          <FeedSymbolDiagnostics pair={price.assetPair} feedSymbols={price.pairMetadata?.feedSymbols} />

          {/* Tabs — Overview (off-chain aggregated feed) vs Proof (on-chain verification) */}
          <div className="flex border-b border-gray-800 mb-6" role="tablist" aria-label="Price detail sections">
            {(['overview', 'proof'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                role="tab"
                aria-selected={activeTab === tab}
                onClick={() => setActiveTab(tab)}
                className={`px-4 py-2 text-sm font-medium border-b-2 -mb-px transition-colors ${
                  activeTab === tab
                    ? 'border-cyan-500 text-cyan-400'
                    : 'border-transparent text-gray-400 hover:text-gray-200'
                }`}
              >
                {t(`priceDetail.tabs.${tab}`)}
              </button>
            ))}
          </div>
          {activeTab === 'proof' ? (
            <ErrorBoundary boundaryId="price-proof" featureLabel="Price Proof">
              <Suspense
                fallback={
                  <div
                    className="h-40 rounded-lg bg-gray-800/60 animate-pulse"
                    role="status"
                    aria-label={t('priceDetail.proof.loadingLabel')}
                  />
                }
              >
                <LazyPriceProofPanel
                  pair={price.assetPair}
                  latestTimestamp={price.timestamp}
                  historyTimestamps={history.map((h) => h.timestamp)}
                />
              </Suspense>
            </ErrorBoundary>
          ) : (
            <>
              {/* Price block */}
              <div className="bg-gray-900 border border-gray-800 rounded-xl p-6 mb-6">
                <p className="text-xs text-gray-400 uppercase tracking-wider mb-2">
                  {t('priceDetail.sections.currentPrice')}
                </p>
                <p className="text-5xl font-bold font-mono text-gray-100 mb-4">${formatPrice(price.price)}</p>
                <ObservedSourceRange range={currentSourceRange} />
                <div className="flex items-center justify-between text-sm">
                  <span className="text-gray-400">{t('priceDetail.updated', { time: timeAgo(price.timestamp) })}</span>
                  <span
                    className={`px-2 py-0.5 rounded text-xs font-medium border ${getConfidenceColor(price.confidence)}`}
                  >
                    {t('priceDetail.confidence', { value: (price.confidence * 100).toFixed(1) })}
                  </span>
                </div>
                <p className="text-xs text-gray-400 mt-1">{formatTimestamp(price.timestamp)}</p>
                <SourceTickProvenanceLink url={price.sourceTickProvenanceUrl} />
              </div>

              {/* #1182 — TWAP (5m/1h/24h) and VWAP alongside the spot consensus */}
              <AveragePricesPanel
                pair={price.assetPair}
                consensusPrice={price.price}
                history={history}
                volumeObservations={sdex.volumeObservations}
              />

              <div className="mb-6">
                <PriceQualityDisclosure flags={price.qualityFlags} />
              </div>

              {/* Sources */}
              <div className="bg-gray-900 border border-gray-800 rounded-xl p-6 mb-6">
                <p className="text-xs text-gray-400 uppercase tracking-wider mb-3">
                  {t('priceDetail.sections.oracleSources')}
                </p>
                <div className="flex flex-wrap gap-2">
                  {price.sources.map((src) => (
                    <span
                      key={src}
                      className={`px-3 py-1 rounded text-sm font-medium border ${SOURCE_COLORS[src] ?? 'bg-gray-800 text-gray-400 border-gray-700'}`}
                    >
                      {src}
                    </span>
                  ))}
                </div>
              </div>

              <div className="bg-gray-900 border border-gray-800 rounded-xl p-6 mb-6">
                <h2 className="text-xs text-gray-400 uppercase tracking-wider mb-3">
                  Normalized provider price precision
                </h2>
                <ProviderPrecisionComparison
                  pair={price.assetPair}
                  pairMetadata={price.pairMetadata}
                  sourcePrices={price.sourcePrices}
                  sourcePriceDecimals={price.sourcePriceDecimals}
                  timestamp={price.timestamp}
                />
              </div>

              {/* Move attribution — rendered whenever WS attribution data is available */}
              {(() => {
                const pairHistory = attributionHistory.get(decodedPair) ?? []
                const latest = pairHistory[pairHistory.length - 1]
                const previous = pairHistory[pairHistory.length - 2]
                return latest ? (
                  <>
                    <MoveAttributionPanel latest={latest} history={pairHistory} />
                    <ConfidenceChangeExplanation latest={latest} previous={previous} />
                  </>
                ) : (
                  <section className="bg-gray-900 border border-gray-800 rounded-xl p-6 mb-6">
                    <h2 className="text-xs text-gray-400 uppercase tracking-wider mb-3">Confidence change context</h2>
                    <p className="text-sm text-gray-400" role="status">
                      Waiting for live tick data to compare confidence inputs.
                    </p>
                  </section>
                )
              })()}

              <PairMovementEffectsPanel
                pair={price.assetPair}
                history={history}
                loading={historyLoading}
                error={historyError}
                staleThresholdMinutes={preferences.staleThresholdMinutes}
              />

              {/* Stellar asset — resolved on-chain via @stellar/stellar-sdk */}
              <div className="bg-gray-900 border border-gray-800 rounded-xl p-6 mb-6">
                <p className="text-xs text-gray-400 uppercase tracking-wider mb-3">Stellar Asset</p>
                <StellarAssetPanel pair={price.assetPair} />
              </div>

              {/* Benchmark comparison section */}
              <div className="bg-gray-900 border border-gray-800 rounded-xl p-6 mb-6">
                <p className="text-xs text-gray-400 uppercase tracking-wider mb-3">Benchmark comparison</p>
                <ReferenceBenchmarkBadge
                  className="mb-4 text-gray-300"
                  referencePrice={reference.latestReference}
                  aggregatePrice={price.price}
                  deviation={reference.series[reference.series.length - 1]?.deviation}
                  referenceTimestamp={reference.latestReferencePoint?.timestamp}
                  referenceSource={reference.latestReferencePoint?.source}
                  loading={reference.loading}
                  error={reference.error?.message}
                />
                <div className="flex flex-wrap items-center gap-4 mb-4">
                  {/* Benchmark pair picker */}
                  <div className="flex items-center gap-2">
                    <label htmlFor="benchmark-pair-select" className="text-sm text-gray-400 whitespace-nowrap">
                      Compare with
                    </label>
                    <select
                      id="benchmark-pair-select"
                      value={benchmarkPair ?? ''}
                      onChange={(e) => setBenchmark(e.target.value === '' ? null : e.target.value)}
                      className="bg-gray-800 border border-gray-700 text-gray-100 text-sm rounded-lg px-3 py-1.5 focus:outline-none focus:ring-1 focus:ring-cyan-500/50 cursor-pointer"
                      aria-label="Select benchmark pair"
                    >
                      <option value="">— None —</option>
                      {VALID_PAIRS.filter((p) => p !== decodedPair).map((p) => (
                        <option key={p} value={p}>
                          {p}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Normalized view toggle — only relevant when a benchmark is active */}
                  {benchmarkPair !== null && (
                    <label className="flex items-center gap-2 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={normalizedMode}
                        onChange={(e) => setNormalized(e.target.checked)}
                        className="w-4 h-4 rounded bg-gray-800 border-gray-600 text-cyan-500 focus:ring-cyan-500/50 cursor-pointer"
                        aria-label="Normalized view (% change)"
                      />
                      <span className="text-sm text-gray-400">Normalized view (% change)</span>
                    </label>
                  )}
                </div>

                {/* Multi-pair overlay chart shown when a benchmark is selected */}
                {benchmarkPair !== null &&
                  (historyError !== null && history.length === 0 ? (
                    <div
                      role="alert"
                      className="rounded-lg border border-red-800 bg-red-900/30 p-4 text-sm text-red-300"
                    >
                      Price history could not be loaded: {historyError.message}
                    </div>
                  ) : benchmarkHistoryLoading && benchmarkHistory.length === 0 ? (
                    <div
                      className="h-80 rounded-lg bg-gray-800/60 animate-pulse"
                      role="status"
                      aria-label="Loading benchmark chart"
                    />
                  ) : benchmarkHistoryError !== null && benchmarkHistory.length === 0 ? (
                    <div
                      role="alert"
                      className="rounded-lg border border-red-800 bg-red-900/30 p-4 text-sm text-red-300"
                    >
                      Benchmark history could not be loaded: {benchmarkHistoryError.message}
                    </div>
                  ) : (
                    <>
                      {historyError !== null && history.length > 0 && (
                        <p role="status" className="mb-3 text-sm text-amber-300">
                          Could not refresh {decodedPair} history. Showing previously loaded observations; they may be
                          stale.
                        </p>
                      )}
                      {benchmarkHistoryError !== null && (
                        <p role="status" className="mb-3 text-sm text-amber-300">
                          Could not refresh benchmark history. Showing previously loaded observations; they may be
                          stale.
                        </p>
                      )}
                      <MultiPairOverlayChart
                        pairs={[decodedPair, benchmarkPair]}
                        history={{
                          [decodedPair]: history,
                          [benchmarkPair]: benchmarkHistory,
                        }}
                        benchmarkPair={benchmarkPair}
                        normalizedMode={normalizedMode}
                        onExport={(rows: ExportRow[]) => {
                          // Build CSV and trigger download
                          if (rows.length === 0) return
                          const pairsInExport = Object.keys(rows[0]).filter((k) => k !== 'timestamp')
                          const header = ['timestamp', ...pairsInExport].join(',')
                          const lines = rows.map((row) =>
                            [row.timestamp, ...pairsInExport.map((p) => row[p] ?? '')].join(','),
                          )
                          const csv = [header, ...lines].join('\n')
                          const blob = new Blob([csv], { type: 'text/csv' })
                          const url = URL.createObjectURL(blob)
                          const a = document.createElement('a')
                          a.href = url
                          a.download = `benchmark_${decodedPair.replace('/', '-')}_vs_${benchmarkPair.replace('/', '-')}.csv`
                          a.click()
                          URL.revokeObjectURL(url)
                        }}
                      />
                    </>
                  ))}

                {benchmarkPair === null && (
                  <p className="text-sm text-gray-400">
                    Select a pair above to compare it against {decodedPair} on the same chart.
                  </p>
                )}
              </div>

              {/* Off-chain vs on-chain price comparison */}
              <div className="bg-gray-900 border border-gray-800 rounded-xl p-6 mb-6">
                <p className="text-xs text-gray-400 uppercase tracking-wider mb-3">On-Chain Comparison</p>
                <OnChainComparisonPanel
                  pair={price.assetPair}
                  offChainPrice={price.price}
                  thresholdPercent={preferences.onChainDivergenceThresholdPercent}
                />
              </div>

              <SettlementTimeline pair={price.assetPair} aggregatePrice={price.price} />

              {/* Paginated History chart */}
              <div className="bg-gray-900 border border-gray-800 rounded-xl p-6 mb-6">
                <p className="text-xs text-gray-400 uppercase tracking-wider mb-4">
                  {t('priceDetail.sections.priceHistory')}
                </p>
                {storageNearQuota && (
                  <p
                    className="mb-4 rounded-lg border border-amber-700/60 bg-amber-900/20 px-4 py-3 text-sm text-amber-200"
                    role="status"
                    aria-live="polite"
                  >
                    {t('priceDetail.historyStorageWarning')}
                  </p>
                )}
                {/* Rolling-stat toggles (#1153): median and low–high band, both URL-synced. */}
                <div className="mb-4 flex flex-wrap items-center gap-4">
                  <label className="flex items-center gap-2 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={chartState.rollingStats.includes('median')}
                      onChange={() => toggleRollingStat('median')}
                      className="w-4 h-4 rounded bg-gray-800 border-gray-600 text-cyan-500 focus:ring-cyan-500/50 cursor-pointer"
                      aria-label="Rolling median overlay"
                    />
                    <span className="text-sm text-gray-400">Rolling median</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={chartState.rollingStats.includes('band')}
                      onChange={() => toggleRollingStat('band')}
                      className="w-4 h-4 rounded bg-gray-800 border-gray-600 text-cyan-500 focus:ring-cyan-500/50 cursor-pointer"
                      aria-label="Rolling low-high band overlay"
                    />
                    <span className="text-sm text-gray-400">Range band (low–high)</span>
                  </label>
                </div>
                {historyError ? (
                  <div className="p-4 bg-red-900/30 border border-red-800 rounded-lg text-sm text-red-400" role="alert">
                    {t('priceDetail.historyError', { message: historyError.message })}
                  </div>
                ) : (
                  <ErrorBoundary
                    boundaryId="price-chart"
                    featureLabel="Price Chart"
                    fallback={
                      <div
                        role="alert"
                        aria-label="Chart rendering failed"
                        className="flex flex-col items-center justify-center h-80 rounded-lg border border-red-800 bg-red-900/20 text-center gap-2 p-6"
                      >
                        <p className="text-base font-semibold text-gray-100">Chart failed to load</p>
                        <p className="text-sm text-gray-400">
                          The price history chart encountered an error. Price data is still available above.
                        </p>
                      </div>
                    }
                  >
                    <VisibleSuspense
                      fallback={
                        <div
                          className="h-80 rounded-lg bg-gray-800/60 animate-pulse"
                          role="status"
                          aria-label="Loading price chart"
                        />
                      }
                    >
                      <LazyPriceChart
                        data={history}
                        pair={decodedPair}
                        annotations={qualityAnnotations}
                        loading={historyLoading && history.length === 0}
                        loadingMore={loadingMore}
                        hasMore={hasMore}
                        onLoadMore={loadMore}
                        timezone={preferences.chartTimezone}
                        timeRange={chartState.range}
                        onTimeRangeChange={(range: ChartRange) => setRange(range)}
                        rollingStats={showRollingStats}
                      />
                    </VisibleSuspense>
                  </ErrorBoundary>
                )}
              </div>

              {/* #463 – Anomaly detection banner */}
              {history.length > 0 && <AnomalyBanner history={history} pair={decodedPair} />}

              {/* #462 – Confidence & deviation history charts */}
              <div className="bg-gray-900 border border-gray-800 rounded-xl p-6 mb-6">
                <p className="text-xs text-gray-400 uppercase tracking-wider mb-4">
                  Confidence &amp; Deviation History
                </p>
                {history.length === 0 ? (
                  <div
                    className="flex items-center justify-center h-40 rounded-lg border border-dashed border-gray-700 text-sm text-gray-500"
                    role="status"
                  >
                    No history data available
                  </div>
                ) : (
                  <ConfidenceDeviationChart history={history} pair={decodedPair} />
                )}
              </div>

              {/* #461 – Excluded sources toggle */}
              <div className="bg-gray-900 border border-gray-800 rounded-xl p-6 mb-6">
                <div className="flex items-center justify-between mb-3">
                  <p className="text-xs text-gray-400 uppercase tracking-wider">Excluded Source Ticks</p>
                  <label className="flex items-center gap-2 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={preferences.showExcludedSources}
                      onChange={(e) => updatePreference('showExcludedSources', e.target.checked)}
                      className="w-4 h-4 rounded bg-gray-800 border-gray-600 text-cyan-500 focus:ring-cyan-500/50 cursor-pointer"
                      aria-label="Show excluded source ticks on price chart"
                    />
                    <span className="text-sm text-gray-400">Show excluded sources</span>
                  </label>
                </div>
                {preferences.showExcludedSources ? (
                  history.some((e) => e.excludedSources && e.excludedSources.length > 0) ? (
                    <div className="space-y-2 max-h-48 overflow-y-auto">
                      {history
                        .filter((e) => e.excludedSources && e.excludedSources.length > 0)
                        .slice(-20)
                        .reverse()
                        .map((e) =>
                          e.excludedSources!.map((ex) => (
                            <div
                              key={`${e.timestamp}-${ex.source}`}
                              className="flex items-center gap-3 text-xs px-3 py-2 rounded-lg bg-gray-800/60 border border-gray-700/50"
                            >
                              <span className="font-mono text-gray-400 shrink-0">
                                {new Date(e.timestamp).toLocaleTimeString()}
                              </span>
                              <span className="px-2 py-0.5 rounded bg-gray-700 text-gray-300 font-medium border border-gray-600 shrink-0">
                                {ex.source}
                              </span>
                              <span className="font-mono text-amber-400 shrink-0">
                                $
                                {ex.reportedPrice.toLocaleString(undefined, {
                                  minimumFractionDigits: 4,
                                  maximumFractionDigits: 4,
                                })}
                              </span>
                              <span className="text-gray-400 truncate">{ex.reason}</span>
                            </div>
                          )),
                        )}
                    </div>
                  ) : (
                    <p className="text-sm text-gray-400">
                      No excluded source data available — the API does not currently include exclusion metadata for this
                      pair.
                    </p>
                  )
                ) : (
                  <p className="text-sm text-gray-400">
                    Enable the toggle above to audit which oracle sources were excluded by the aggregator and why.
                  </p>
                )}
              </div>

              {/* Price history table */}
              <div className="bg-gray-900 border border-gray-800 rounded-xl p-6 mb-6">
                <p className="text-xs text-gray-400 uppercase tracking-wider mb-4">Price History (Table)</p>
                {historyError ? (
                  <div className="p-4 bg-red-900/30 border border-red-800 rounded-lg text-sm text-red-400" role="alert">
                    Failed to load price history: {historyError.message}
                  </div>
                ) : (
                  <VisibleSuspense
                    fallback={
                      <div
                        className="h-48 rounded-lg bg-gray-800/60 animate-pulse"
                        role="status"
                        aria-label="Loading price history table"
                      />
                    }
                  >
                    <LazyPriceHistoryTable data={history} />
                  </VisibleSuspense>
                )}
              </div>

              {/* Backtesting Tool */}
              <div className="mb-6">
                <ErrorBoundary boundaryId="backtest-tool" featureLabel="Backtest Tool">
                  <BacktestTool pair={decodedPair} history={history} />
                </ErrorBoundary>
              </div>

              {/* CSV import */}
              <div className="bg-gray-900 border border-gray-800 rounded-xl p-6">
                <p className="text-xs text-gray-400 uppercase tracking-wider mb-4">
                  {t('priceDetail.sections.importData')}
                </p>
                <CsvImportZone
                  hasImport={importedData !== null}
                  onImport={setImportedData}
                  onClear={() => setImportedData(null)}
                />
              </div>
            </>
          )}
        </div>
      ) : showEmptyState ? (
        <div className="p-8 border border-gray-800 bg-gray-900/70 rounded-xl text-center" role="status">
          <h2 className="text-xl font-semibold text-gray-100 mb-2">{t('priceDetail.emptyState.title')}</h2>
          <p className="text-sm text-gray-400">{t('priceDetail.emptyState.detail')}</p>
        </div>
      ) : null}
    </div>
  )
}
