import { jsPDF } from 'jspdf'
import type { PriceHistoryEntry } from '../types'
import type { AggregationBreakdown } from '../types/price'
import type { RasterizedChart } from './chartExport'
import { getChartPalette, type ChartPalette } from './chartTheme'
import { formatPrice } from './format'
import { computePriceAverages } from './twapVwap'

export interface ExportPriceHistoryPdfOptions {
  pair: string
  history: PriceHistoryEntry[]
  chart: RasterizedChart | null
  filename: string
  /** Optional aggregation breakdown to append as a dedicated page (#459). */
  breakdown?: AggregationBreakdown | null
  /** Active chart palette; PDF tables and the rasterized chart share these theme tokens. */
  palette?: ChartPalette
}

const MARGIN = 12
const ROW_HEIGHT = 6
const TABLE_TOP = 26

function isoTs(ts: number): string {
  return new Date(ts).toISOString()
}

function rgb(hex: string): [number, number, number] {
  const value = hex.slice(1)
  return [
    parseInt(value.slice(0, 2), 16),
    parseInt(value.slice(2, 4), 16),
    parseInt(value.slice(4, 6), 16),
  ]
}

function fillPage(doc: jsPDF, palette: ChartPalette): void {
  const [red, green, blue] = rgb(palette.background)
  doc.setFillColor(red, green, blue)
  doc.rect(0, 0, doc.internal.pageSize.getWidth(), doc.internal.pageSize.getHeight(), 'F')
}

function drawTableHeader(doc: jsPDF, pair: string, colX: Record<string, number>, palette: ChartPalette): void {
  const pageWidth = doc.internal.pageSize.getWidth()
  doc.setFontSize(14)
  doc.setTextColor(...rgb(palette.foreground))
  doc.text(`${pair} Price Report`, MARGIN, 14)
  doc.setFontSize(8)
  doc.setTextColor(...rgb(palette.muted))
  doc.text(`Generated ${new Date().toLocaleString()} · Source: Stellar Unified Price Oracle`, MARGIN, 20)

  doc.setFontSize(9)
  doc.setTextColor(...rgb(palette.foreground))
  doc.setFont('helvetica', 'bold')
  doc.text('Asset Pair', colX.assetPair, TABLE_TOP)
  doc.text('Price', colX.price, TABLE_TOP)
  doc.text('Timestamp (UTC)', colX.timestamp, TABLE_TOP)
  doc.text('Confidence', colX.confidence, TABLE_TOP)
  doc.text('Sources', colX.sources, TABLE_TOP)
  doc.setFont('helvetica', 'normal')
  doc.setDrawColor(...rgb(palette.border))
  doc.line(MARGIN, TABLE_TOP + 2, pageWidth - MARGIN, TABLE_TOP + 2)
}

function addFootersAndPageNumbers(doc: jsPDF, label: string, palette: ChartPalette): void {
  const pageCount = doc.getNumberOfPages()
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i)
    const width = doc.internal.pageSize.getWidth()
    const height = doc.internal.pageSize.getHeight()
    doc.setFontSize(8)
    doc.setTextColor(...rgb(palette.muted))
    doc.text(`Page ${i} of ${pageCount}`, width - MARGIN, height - 6, { align: 'right' })
    doc.text(label, MARGIN, height - 6)
  }
}

/**
 * Builds a PDF report combining a paginated price data table (landscape) with
 * an embedded chart image (portrait), and triggers a download (#316).
 *
 * When `breakdown` is provided an additional portrait page is appended showing
 * the per-source aggregation breakdown table (#459).
 */
export function exportPriceHistoryPdf({
  pair,
  history,
  chart,
  filename,
  breakdown,
  palette = getChartPalette('light'),
}: ExportPriceHistoryPdfOptions): void {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' })
  doc.setProperties({
    title: `${pair} Price Report`,
    subject: 'Stellar Unified Price Oracle price data export',
    author: 'Stellar Unified Price Oracle',
    creator: 'Stellar Unified Price Oracle',
  })

  const pageWidth = doc.internal.pageSize.getWidth()
  const pageHeight = doc.internal.pageSize.getHeight()
  const colX = {
    assetPair: MARGIN,
    price: MARGIN + 55,
    timestamp: MARGIN + 100,
    confidence: MARGIN + 175,
    sources: MARGIN + 215,
  }
  const sourcesColWidth = pageWidth - MARGIN - colX.sources

  fillPage(doc, palette)

  // #1182 — TWAP/VWAP settlement reference summary at the top of the report.
  const averages = computePriceAverages(history)
  const averageLabel = (label: string, value: number | null): string =>
    `${label}: ${value === null ? '—' : `$${formatPrice(value)}`}`
  doc.setFontSize(8)
  doc.setTextColor(...rgb(palette.muted))
  doc.text(
    [
      averageLabel('TWAP 5m', averages.twap5m),
      averageLabel('TWAP 1h', averages.twap1h),
      averageLabel('TWAP 24h', averages.twap24h),
      averageLabel('VWAP', averages.vwap),
    ].join(' · '),
    MARGIN,
    6,
  )

  drawTableHeader(doc, pair, colX, palette)
  let y = TABLE_TOP + ROW_HEIGHT + 2
  doc.setFontSize(8)
  doc.setTextColor(...rgb(palette.foreground))

  for (const entry of history) {
    if (y > pageHeight - MARGIN - 4) {
      doc.addPage('a4', 'landscape')
      fillPage(doc, palette)
      drawTableHeader(doc, pair, colX, palette)
      y = TABLE_TOP + ROW_HEIGHT + 2
    }
    doc.text(pair, colX.assetPair, y)
    doc.text(String(entry.price), colX.price, y)
    doc.text(isoTs(entry.timestamp), colX.timestamp, y)
    doc.text(`${(entry.confidence * 100).toFixed(1)}%`, colX.confidence, y)
    doc.text(entry.sources.join('; '), colX.sources, y, { maxWidth: sourcesColWidth })
    y += ROW_HEIGHT
  }

  if (history.length === 0) {
    doc.setTextColor(...rgb(palette.muted))
    doc.text('No price history available for this range.', MARGIN, y)
  }

  if (chart) {
    doc.addPage('a4', 'portrait')
    fillPage(doc, palette)
    const pw = doc.internal.pageSize.getWidth()
    const ph = doc.internal.pageSize.getHeight()
    doc.setFontSize(14)
    doc.setTextColor(...rgb(palette.foreground))
    doc.text(`${pair} Price Chart`, MARGIN, 14)

    const maxWidth = pw - MARGIN * 2
    const maxHeight = ph - 24 - MARGIN
    const aspect = chart.width / chart.height
    let imgWidth = maxWidth
    let imgHeight = imgWidth / aspect
    if (imgHeight > maxHeight) {
      imgHeight = maxHeight
      imgWidth = imgHeight * aspect
    }
    doc.addImage(chart.dataUrl, 'PNG', MARGIN, 22, imgWidth, imgHeight)
  }

  // Aggregation breakdown page (#459)
  if (breakdown) {
    doc.addPage('a4', 'portrait')
    fillPage(doc, palette)
    const pw = doc.internal.pageSize.getWidth()

    doc.setFontSize(14)
    doc.setTextColor(...rgb(palette.foreground))
    doc.text(`${pair} Aggregation Breakdown`, MARGIN, 14)

    doc.setFontSize(8)
    doc.setTextColor(...rgb(palette.muted))
    const modeLabel =
      breakdown.mode === 'weighted_mean'
        ? 'Weighted Mean'
        : breakdown.mode === 'median'
          ? 'Median'
          : 'Outlier-Excluded Mean'
    doc.text(`Mode: ${modeLabel}  |  Aggregate: $${breakdown.aggregatePrice.toFixed(6)}`, MARGIN, 20)

    // Table header
    const bdColX = { source: MARGIN, price: MARGIN + 45, weight: MARGIN + 90, contribution: MARGIN + 120, excluded: MARGIN + 160 }
    let by = 28
    doc.setFontSize(9)
    doc.setTextColor(...rgb(palette.foreground))
    doc.setFont('helvetica', 'bold')
    doc.text('Source', bdColX.source, by)
    doc.text('Price', bdColX.price, by)
    doc.text('Weight', bdColX.weight, by)
    doc.text('Contribution', bdColX.contribution, by)
    doc.text('Excluded', bdColX.excluded, by)
    doc.setFont('helvetica', 'normal')
    doc.setDrawColor(...rgb(palette.border))
    doc.line(MARGIN, by + 2, pw - MARGIN, by + 2)
    by += ROW_HEIGHT + 2

    doc.setFontSize(8)
    doc.setTextColor(...rgb(palette.foreground))
    for (const item of breakdown.sources) {
      doc.text(item.source, bdColX.source, by)
      doc.text(`$${item.price.toFixed(6)}`, bdColX.price, by)
      doc.text(`${(item.weight * 100).toFixed(1)}%`, bdColX.weight, by)
      doc.text(item.excluded ? '—' : `$${item.contribution.toFixed(6)}`, bdColX.contribution, by)
      doc.text(item.excluded ? 'yes' : 'no', bdColX.excluded, by)
      by += ROW_HEIGHT
    }

    // Aggregate total row
    doc.setDrawColor(...rgb(palette.border))
    doc.line(MARGIN, by, pw - MARGIN, by)
    by += 2
    doc.setFont('helvetica', 'bold')
    doc.setTextColor(...rgb(palette.foreground))
    doc.text('Aggregate', bdColX.source, by)
    doc.text(`$${breakdown.aggregatePrice.toFixed(6)}`, bdColX.price, by)
    doc.text('100%', bdColX.weight, by)
    doc.text(`$${breakdown.aggregatePrice.toFixed(6)}`, bdColX.contribution, by)
    doc.setFont('helvetica', 'normal')
  }

  addFootersAndPageNumbers(doc, `${pair} · Stellar Unified Price Oracle`, palette)
  doc.save(filename)
}
