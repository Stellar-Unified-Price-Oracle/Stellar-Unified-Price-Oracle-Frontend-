import type { BacktestPreset } from '../utils/backtest'
import { DEFAULT_ANALYTICS_CONSENT } from '../utils/analyticsConsent'
import { SOURCE_NAMES } from '../config/sourceRegistry'
import type {
  AccessibilityPreferences,
  ToggleableTableColumn,
  DataPreferences,
  LayoutPreferences,
  Preferences,
  PrivacyPreferences,
  LocaleCode,
} from './types'

export const DEFAULT_BACKTEST_PRESETS: BacktestPreset[] = [
  {
    id: 'conservative-median',
    name: 'Conservative Median',
    config: {
      mode: 'median',
      outlierThresholdPercent: 1.5,
      minSources: 2,
      confidenceWeighting: true,
      maxStalenessSec: 300,
    },
  },
  {
    id: 'strict-outlier',
    name: 'Strict Outlier Filter',
    config: {
      mode: 'trimmed_mean',
      outlierThresholdPercent: 0.8,
      minSources: 3,
      confidenceWeighting: true,
      maxStalenessSec: 180,
    },
  },
  {
    id: 'confidence-weighted',
    name: 'Weighted Confidence',
    config: {
      mode: 'weighted_mean',
      outlierThresholdPercent: 2.0,
      minSources: 2,
      confidenceWeighting: true,
      maxStalenessSec: 600,
    },
  },
]

/** Defaults grouped to match the slices in `slices.ts`. */
export const DEFAULT_DATA_PREFERENCES: DataPreferences = {
  refreshInterval: 10000,
  chartTimeRange: '24h',
  chartHistoryPageSize: 100,
  staleThresholdMinutes: 5,
  sourcePriority: [...SOURCE_NAMES],
  onChainDivergenceThresholdPercent: 1,
  backtestPresets: DEFAULT_BACKTEST_PRESETS,
}

export const DEFAULT_LAYOUT_PREFERENCES: LayoutPreferences = {
  dashboardView: 'card',
  density: 'comfortable',
  cardOrder: [],
  pricePrecision: 'auto',
  hiddenTableColumns: [],
}

export const DEFAULT_ACCESSIBILITY_PREFERENCES: AccessibilityPreferences = {
  reducedMotion: false,
  highContrast: false,
  largeText: false,
  rtlEnabled: false,
}

export const DEFAULT_PRIVACY_PREFERENCES: PrivacyPreferences = {
  analyticsOptOut: false,
  analyticsConsent: DEFAULT_ANALYTICS_CONSENT,
  chartTimezone: 'UTC',
  formatLocale: 'auto',
  showExcludedSources: false,
} as const

export const MAX_UNDO_DEPTH = 20

/**
 * Flat composite of all default preference slices.
 * Consumed by PreferencesContext, the Zustand preferences store, and tests.
 */
export const DEFAULT_PREFERENCES: Preferences = {
  ...DEFAULT_DATA_PREFERENCES,
  ...DEFAULT_LAYOUT_PREFERENCES,
  ...DEFAULT_ACCESSIBILITY_PREFERENCES,
  ...DEFAULT_PRIVACY_PREFERENCES,
}

export const REFRESH_INTERVAL_OPTIONS = [
  { value: 5000, label: '5 seconds' },
  { value: 10000, label: '10 seconds' },
  { value: 30000, label: '30 seconds' },
  { value: 60000, label: '1 minute' },
  { value: 300000, label: '5 minutes' },
] as const

export const CHART_HISTORY_PAGE_SIZE_OPTIONS = [
  { value: 50 as const, label: '50 points per page' },
  { value: 100 as const, label: '100 points per page' },
  { value: 250 as const, label: '250 points per page' },
] as const

/** Table columns that can be hidden, in display order. */
export const TOGGLEABLE_TABLE_COLUMNS: readonly ToggleableTableColumn[] = ['confidence', 'sources', 'timestamp']

export const PRICE_PRECISION_OPTIONS = [
  { value: 'auto' as const, label: 'Auto (by price size)' },
  { value: 2 as const, label: '2 decimals' },
  { value: 4 as const, label: '4 decimals' },
  { value: 6 as const, label: '6 decimals' },
  { value: 8 as const, label: '8 decimals' },
] as const

export const CHART_RANGE_OPTIONS = [
  { value: '24h' as const, label: '24 Hours' },
  { value: '7d' as const, label: '7 Days' },
  { value: '30d' as const, label: '30 Days' },
] as const

export const STALE_THRESHOLD_OPTIONS = [
  { value: 1, label: '1 minute' },
  { value: 5, label: '5 minutes' },
  { value: 15, label: '15 minutes' },
  { value: 30, label: '30 minutes' },
] as const

export const DIVERGENCE_THRESHOLD_OPTIONS = [
  { value: 0.5, label: '0.5%' },
  { value: 1, label: '1%' },
  { value: 2, label: '2%' },
  { value: 5, label: '5%' },
] as const

export const CHART_TIMEZONE_OPTIONS = [
  { value: 'UTC' as const, label: 'UTC', abbr: 'UTC' },
  { value: 'Local' as const, label: 'Local', abbr: 'Local' },
  { value: 'America/New_York' as const, label: 'New York (ET)', abbr: 'ET' },
  { value: 'Europe/London' as const, label: 'London (GMT/BST)', abbr: 'London' },
  { value: 'Asia/Tokyo' as const, label: 'Tokyo (JST)', abbr: 'JST' },
] as const

export const FORMAT_LOCALE_OPTIONS: { value: LocaleCode; label: string; example: string }[] = [
  { value: 'auto', label: 'Auto (from language)', example: '1,234.56' },
  { value: 'en-US', label: 'English (US)', example: '1,234.56' },
  { value: 'de-DE', label: 'Deutsch (Deutschland)', example: '1.234,56' },
  { value: 'fr-FR', label: 'Français (France)', example: '1 234,56' },
  { value: 'ja-JP', label: '日本語 (日本)', example: '1,234.56' },
  { value: 'es-ES', label: 'Español (España)', example: '1.234,56' },
  { value: 'ar-SA', label: 'العربية (السعودية)', example: '١٬٢٣٤٫٥٦' },
  { value: 'pt-BR', label: 'Português (Brasil)', example: '1.234,56' },
] as const
