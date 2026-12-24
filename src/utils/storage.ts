/**
 * Single entry point for browser-persisted user data.
 *
 * ## Policy: nothing sensitive goes in `localStorage`
 *
 * `localStorage` is plain text, readable by any script running on the origin, and it
 * survives indefinitely. A single XSS bug exfiltrates all of it. Therefore **never**
 * persist any of the following through this module or directly:
 *
 * - Auth tokens, session IDs, refresh tokens, API keys
 * - Webhook signing secrets or any other shared secret
 * - Passwords or password-equivalent material
 * - PII beyond what the user typed into a local-only setting (no names, addresses,
 *   government IDs, financial account numbers)
 *
 * Secrets belong in memory for the session, or behind an httpOnly cookie set by the
 * backend. If a feature seems to need a persisted secret, that is a signal the
 * operation belongs on the server, not in the browser.
 *
 * What lives here today is deliberately mundane: alert thresholds, notification
 * routing config, an analytics opt-out flag, and the theme choice. Portfolio
 * holdings and snapshots are kept in IndexedDB, not plain-text localStorage.
 *
 * ## Why route through this module
 *
 * Every key is registered in {@link STORAGE_KEYS}, so the full set of persisted data
 * is greppable in one place and {@link clearAllData} can guarantee it removes all of
 * it. Reads and writes are failure-tolerant: Safari private mode and blocked-cookie
 * settings make `localStorage` throw, and a thrown storage error should never take
 * down a render.
 *
 * Swapping backends (sessionStorage, IndexedDB, a server-side profile) means changing
 * the helpers below rather than every call site.
 */

import { idbCache } from '../hooks/useIndexedDB'
import { timeSeries } from '../storage/timeseries'

/**
 * Every `localStorage` key the app owns.
 *
 * Adding a key here is a deliberate act — re-read the policy above first.
 */
export const STORAGE_KEYS = {
  /** Price alert definitions (asset pair + thresholds). */
  alerts: 'price-alerts',
  /** Log of fired alerts, capped to the most recent entries (#309). */
  alertHistory: 'alert-history',
  /** Read/unread state and notices in the unified inbox; bounded to 250 items. */
  inbox: 'supo:inbox',
  /** Notification routing config. Never includes the webhook secret — see the policy above. */
  notificationChannels: 'notification-channels',
  /** Developer webhook endpoints (signing secrets remain session-only). */
  developerWebhooks: 'developer-webhooks',
  /** `'1'` when the user has opted out of analytics. */
  analyticsOptOut: 'analyticsOptOut',
  /** Granular product analytics consent preferences (#847). No PII. */
  analyticsConsent: 'analytics-consent',
  /** `'dark'` / `'light'` / `'system'`. Also read by the pre-paint script in `public/theme-init.js`. */
  theme: 'stellar-oracle-theme',
  /** Theme key written before #834 unified it with the pre-paint script. Read once for migration. */
  themeLegacy: 'theme-preference',
  /** Random per-browser bucket id used for sticky percentage-rollout feature flags (#359). No PII. */
  featureFlagBucket: 'feature-flag-bucket',
  /** Ids of alert health flags (#493) the user has dismissed. No PII. */
  alertHealthDismissed: 'alert-health-dismissed',
  /** Timestamp until which the PWA install prompt is snoozed. No PII. */
  pwaInstallDismissed: 'pwa-install-dismissed-until',
  /** Timestamp until which the PWA update banner is snoozed. No PII. */
  pwaUpdateDismissed: 'pwa-update-dismissed-until',
  /** Map of inline-explanation id to the time it was dismissed (#822). No PII. */
  dismissedExplanations: 'dismissed-explanations',
  /** Alert sound preferences (#308): enabled flag + 0–1 volume. No PII. */
  soundPreferences: 'sound-preferences',
  /** Recently-used UI language codes, newest first (#373). No PII. */
  recentLanguages: 'recent-languages',
  /** Developer-selected Stellar network (#633): mainnet / testnet / futurenet. No PII. */
  activeNetwork: 'active-network',
  /** Onboarding tour progress (#701): last step reached + completed/dismissed flag. No PII. */
  onboardingTour: 'onboarding-tour',
  /** Getting-started checklist checkpoints (#1022): step flags + dismissal. No PII. */
  onboardingChecklist: 'onboarding-checklist',
  /** First-comparison guide checkpoints (#816): which steps are done and whether it was dismissed. No PII. */
  firstComparisonGuide: 'first-comparison-guide',
  /** Community moderation reports + decisions (#699). Reporter identity is never stored. */
  moderationReports: 'moderation-reports',
  /** Dated transparency report snapshots (#700), keyed by period. Aggregates only. */
  transparencyArchive: 'transparency-archive',
  /** User-entered local-only portfolio positions; no account sync or PII. */
  portfolioHoldings: 'portfolio-holdings',
  /** Pinned pair detail snapshots kept for offline access (#831). Prices only, no PII. */
  pinnedPairs: 'supo:pinned-pairs',
  /** Benchmark pair selected on the price-detail view. A pair symbol, no PII. */
  benchmarkPair: 'supo:benchmarkPair',
  /** Append-only alert-rule version history (#645). Rule definitions only, no runtime state. */
  alertRuleHistory: 'spo.alertRuleHistory.v1',
  /** Chart technical-indicator toggles + periods (ChartToolbar). No PII. */
  chartIndicators: 'supo:chart-indicators',
  /** Recent pair-search history (PairSearchBar). Pair symbols, no PII. */
  pairSearchRecent: 'pairSearchRecent',
  /** Keyboard-shortcut rebinding map (KeyboardShortcutHelp + utils/shortcutBindings). No PII. */
  keyboardShortcuts: 'preferences.keyboardShortcuts',
  /** `'1'` when the developer perf overlay is hidden (PerformanceOverlay). No PII. */
  perfOverlayHidden: 'perf_overlay_hidden',
  /** Anonymous developer-portal touchpoint log (#641). Opaque ids only, no PII. */
  developerEvents: 'spo.developerEvents.v1',
  /** Random per-browser anonymous id used only by developerCohorts (#641). No PII. */
  developerAnonId: 'spo.anonId',
  /** `'1'` once a warm cache has been hydrated (cacheWarming). No PII. */
  hasWarmedCache: 'app:has-warmed-cache',
  /** `'1'` once a session has recorded its start (useStartupMetrics). No PII. */
  warmSession: 'warm:session',
  /** Cold/warm start counters used to compute the field ratio (useStartupMetrics). No PII. */
  startupCounts: 'startup:counts',
  /** Watched governance parameter keys (#852). No PII. */
  watchedParameters: 'stellar_watched_parameters',
  /** Last-observed snapshots for watched parameters (#852). No PII. */
  watchedParameterSnapshots: 'stellar_watched_parameter_snapshots',
  /** Bounded field Core Web Vitals samples (#643). No identifiers. */
  fieldVitals: 'spo.fieldVitals.v1',
  /** Field-vitals consent flag (#643): `'granted'` or absent. No PII. */
  fieldVitalsConsent: 'spo.fieldVitals.consent',
  /** User-registered SEP-40 oracle contract IDs per network (#1183). Contract addresses + labels only. No PII. */
  sep40UserContracts: 'spo.sep40UserContracts.v1',
} as const

export type StorageKey = (typeof STORAGE_KEYS)[keyof typeof STORAGE_KEYS]

/**
 * Session-scoped keys (`sessionStorage`). Cleared automatically when the tab closes,
 * so these are intentionally **not** cleared by {@link clearAllData} — they're
 * ephemeral, single-tab, single-session data.
 *
 * Never use this for anything the user would expect to survive a reload.
 */
export const SESSION_STORAGE_KEYS = {
  /** `'true'` when the user connected a Stellar wallet before (WalletContext). */
  walletWasConnected: 'stellar-oracle:wallet-was-connected',
  /** PKCE code_verifier for the in-flight OAuth attempt (AuthContext). Single-use, cleared on callback. */
  authPkceVerifier: 'stellar-oracle:auth-pkce-verifier',
  /** OAuth CSRF state nonce for the in-flight attempt (AuthContext). Single-use, cleared on callback. */
  authPkceState: 'stellar-oracle:auth-pkce-state',
  /** OAuth provider id for the in-flight attempt (AuthContext). Not sensitive. */
  authPkceProvider: 'stellar-oracle:auth-pkce-provider',
  /** Post-sign-in return path (AuthContext). Not sensitive. */
  authReturnTo: 'stellar-oracle:auth-return-to',
  /** Server version for which the API-mismatch banner was dismissed (ApiVersionBanner). */
  apiVersionWarningDismissed: 'api_version_warning_dismissed',
  /** Random per-tab id used by the WebSocket leader election (wsLeaderElection). No PII. */
  wsLeaderTabId: '__supo_tab_id__',
  /** Bot credentials (Telegram token, Discord webhook URL) — session-only per storage policy. */
  botSecrets: 'stellar-oracle-bot-secrets',
} as const

export type SessionStorageKey = (typeof SESSION_STORAGE_KEYS)[keyof typeof SESSION_STORAGE_KEYS]

/** IndexedDB stores cleared by {@link clearAllData}. */
const IDB_STORES = ['prices', 'history', 'preferences'] as const

/** Local-storage prefixes whose individual keys are dynamic (e.g. `hmr-<key>`). */
const LOCAL_PREFIXES = [] as const
/** Session-storage prefixes whose individual keys are dynamic (e.g. `__kiro_tab_id_<channel>`). */
const _SESSION_PREFIXES = ['hmr-', '__kiro_tab_id_'] as const

// ---------------------------------------------------------------------------
// localStorage raw helpers
// ---------------------------------------------------------------------------

/** Reads a raw string and distinguishes an absent key from unavailable storage. */
export function readRawResult(key: StorageKey): { available: boolean; value: string | null } {
  try {
    return { available: true, value: localStorage.getItem(key) }
  } catch {
    return { available: false, value: null }
  }
}

/** Reads a raw string. Returns `null` when absent or when storage is unavailable. */
export function readRaw(key: StorageKey): string | null {
  return readRawResult(key).value
}

/** Outcome of a raw storage write. */
export interface RawWriteResult {
  ok: boolean
  /** Failure message when `ok` is `false` (empty when storage is unavailable anonymously). */
  error?: string
}

/**
 * Writes a raw string and reports whether it landed.
 *
 * `localStorage.setItem` throws for a whole class of conditions the app must
 * survive — Safari private mode, blocked cookies, and a full quota — and this
 * is the only place that catches them. Prefer this over {@link writeRaw} when
 * the failure is meaningful: a dropped write means the in-memory state the
 * user is looking at is no longer on disk.
 */
export function tryWriteRaw(key: StorageKey, value: string): RawWriteResult {
  try {
    localStorage.setItem(key, value)
    return { ok: true }
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) }
  }
}

/**
 * Writes a raw string. Returns `false` when storage is unavailable (private
 * mode, quota, blocked cookies) or the write failed for any other reason.
 *
 * A `false` return is a signal, not an error — callers that must not lose the
 * write should route through `persistDurable` in `utils/durableWrites.ts`,
 * which retries it until it lands.
 */
export function writeRaw(key: StorageKey, value: string): boolean {
  return tryWriteRaw(key, value).ok
}

/**
 * Reads and parses JSON, returning `fallback` when the key is absent, storage is
 * unavailable, or the stored value is not valid JSON.
 *
 * Pass `validate` to reject data that parses but has the wrong shape — stored data is
 * untrusted input, since anything on the origin can have written it.
 */
export function readJson<T>(key: StorageKey, fallback: T, validate?: (value: unknown) => value is T): T {
  const raw = readRaw(key)
  if (raw === null) return fallback
  try {
    const parsed: unknown = JSON.parse(raw)
    if (validate) return validate(parsed) ? parsed : fallback
    return parsed as T
  } catch {
    return fallback
  }
}

/**
 * Serializes and writes JSON. Returns `false` when the value was not
 * serializable or the write did not land — see {@link writeRaw}.
 */
export function writeJson(key: StorageKey, value: unknown): boolean {
  try {
    return writeRaw(key, JSON.stringify(value))
  } catch {
    /* value was not serializable */
    return false
  }
}

/** Removes a single key. */
export function remove(key: StorageKey): void {
  try {
    localStorage.removeItem(key)
  } catch {
    /* storage unavailable */
  }
}

// ---------------------------------------------------------------------------
// sessionStorage raw helpers
// ---------------------------------------------------------------------------
//
// Same failure-tolerance contract as the localStorage helpers. sessionStorage is
// cleared by the tab closing on its own, so clearAllData() does not touch it —
// but all reads/writes still funnel through here so ESLint's no-restricted-globals
// rule can be enforced and the inventory can be grepped in one place.

/** Reads a session-scoped raw string. Returns `null` when absent or unavailable. */
export function readSessionRaw(key: SessionStorageKey): string | null {
  try {
    return sessionStorage.getItem(key)
  } catch {
    return null
  }
}

/** Reads and parses a session-scoped JSON value, falling back on any failure. */
export function readSessionJson<T>(key: SessionStorageKey, fallback: T): T {
  const raw = readSessionRaw(key)
  if (raw === null) return fallback
  try {
    return JSON.parse(raw) as T
  } catch {
    return fallback
  }
}

/** Writes a session-scoped raw string. Returns `false` when storage is unavailable. */
export function writeSessionRaw(key: SessionStorageKey, value: string): boolean {
  try {
    sessionStorage.setItem(key, value)
    return true
  } catch {
    return false
  }
}

/** Serializes and writes a session-scoped JSON value. */
export function writeSessionJson(key: SessionStorageKey, value: unknown): boolean {
  try {
    return writeSessionRaw(key, JSON.stringify(value))
  } catch {
    return false
  }
}

/** Removes a single session-scoped key. */
export function removeSession(key: SessionStorageKey): void {
  try {
    sessionStorage.removeItem(key)
  } catch {
    /* storage unavailable */
  }
}

// ---------------------------------------------------------------------------
// Prefix helpers for dynamic keys (HMR state, broadcast tab ids)
// ---------------------------------------------------------------------------

/**
 * Reads a prefixed session-scoped key (e.g. `hmr-counter`). Used by utilities that
 * key by a runtime id rather than a fixed name.
 */
export function readSessionPrefixed(prefix: (typeof _SESSION_PREFIXES)[number], suffix: string): string | null {
  try {
    return sessionStorage.getItem(prefix + suffix)
  } catch {
    return null
  }
}

/** Writes a prefixed session-scoped key. Returns `false` when storage is unavailable. */
export function writeSessionPrefixed(
  prefix: (typeof _SESSION_PREFIXES)[number],
  suffix: string,
  value: string,
): boolean {
  try {
    sessionStorage.setItem(prefix + suffix, value)
    return true
  } catch {
    return false
  }
}

/** Removes a single prefixed session-scoped key. */
export function removeSessionPrefixed(prefix: (typeof _SESSION_PREFIXES)[number], suffix: string): void {
  try {
    sessionStorage.removeItem(prefix + suffix)
  } catch {
    /* storage unavailable */
  }
}

/** Removes every session-scoped key starting with `prefix`. */
export function clearSessionPrefix(prefix: (typeof _SESSION_PREFIXES)[number]): void {
  try {
    for (let i = sessionStorage.length - 1; i >= 0; i--) {
      const k = sessionStorage.key(i)
      if (k?.startsWith(prefix)) sessionStorage.removeItem(k)
    }
  } catch {
    /* storage unavailable */
  }
}

// ---------------------------------------------------------------------------
// Reset hooks (durable outbox) + clearAllData
// ---------------------------------------------------------------------------

/**
 * Reset hook for the durable-write outbox, registered by
 * `utils/durableWrites.ts` at module load.
 *
 * {@link clearAllData} has to drop in-flight pending writes along with the data
 * they would restore: a failed alerts write queued earlier in the session would
 * otherwise retry *after* the wipe and resurrect the deleted alerts. The hook
 * keeps the dependency one-directional (`durableWrites` → `storage`), so there
 * is no import cycle.
 */
let durableResetHook: (() => void) | null = null

/** @internal — called by `utils/durableWrites.ts` on module load. */
export function _registerDurableReset(fn: () => void): void {
  durableResetHook = fn
}

/**
 * Removes every piece of user data the app has persisted — all registered
 * `localStorage` keys plus the IndexedDB caches.
 *
 * Intended for a "clear my data" control and for logout, once auth exists. Only keys
 * in {@link STORAGE_KEYS} are touched, so unrelated data on the origin is left alone.
 *
 * `sessionStorage` keys are NOT cleared: they're tab-scoped and disappear on tab
 * close on their own. See {@link SESSION_STORAGE_KEYS}.
 */
export async function clearAllData(): Promise<void> {
  durableResetHook?.()
  for (const key of Object.values(STORAGE_KEYS)) {
    remove(key)
  }
  for (const prefix of LOCAL_PREFIXES) {
    // (empty today; kept for symmetry if a localStorage prefix is added later)
    void prefix
  }
  await Promise.all(IDB_STORES.map((store) => idbCache.clear(store)))
  await timeSeries.clearAll()
}

// ---------------------------------------------------------------------------
// Storage size monitoring
// ---------------------------------------------------------------------------

/**
 * Warn threshold: log a console warning when `localStorage` usage for this app
 * exceeds this byte count (default 4 MB — half the typical 10 MB browser quota).
 */
const LS_WARN_THRESHOLD_BYTES = 4 * 1024 * 1024

/**
 * Measures the total size in bytes of all keys owned by this app in
 * `localStorage`. Non-ASCII characters are measured at 2 bytes each (UTF-16
 * encoding used by most browsers).
 *
 * Returns `0` when storage is unavailable.
 */
export function getLocalStorageSize(): { bytes: number; formatted: string } {
  try {
    let bytes = 0
    for (const key of Object.values(STORAGE_KEYS)) {
      const raw = localStorage.getItem(key)
      if (raw !== null) {
        // Key + value, each character is 2 bytes in UTF-16
        bytes += (key.length + raw.length) * 2
      }
    }
    return { bytes, formatted: formatBytes(bytes) }
  } catch {
    return { bytes: 0, formatted: '0 B' }
  }
}

/** Returns a per-key breakdown of localStorage usage for the app's own keys. */
export function getLocalStorageBreakdown(): Array<{ key: string; bytes: number; formatted: string }> {
  try {
    return Object.values(STORAGE_KEYS).map((key) => {
      const raw = localStorage.getItem(key)
      const bytes = raw !== null ? (key.length + raw.length) * 2 : 0
      return { key, bytes, formatted: formatBytes(bytes) }
    })
  } catch {
    return []
  }
}

/**
 * Checks localStorage usage against {@link LS_WARN_THRESHOLD_BYTES} and logs a
 * console warning when the threshold is exceeded. Intended to be called on app
 * startup and after significant writes.
 */
export function checkStorageSizeWarning(): void {
  const { bytes, formatted } = getLocalStorageSize()
  if (bytes > LS_WARN_THRESHOLD_BYTES) {
    console.warn(
      `[storage] localStorage usage for this app is ${formatted}, which exceeds ` +
        `the ${formatBytes(LS_WARN_THRESHOLD_BYTES)} warning threshold. ` +
        `Consider calling clearAllData() to free space.`,
    )
  }
}

function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 B'
  const units = ['B', 'KB', 'MB', 'GB']
  const i = Math.floor(Math.log(bytes) / Math.log(1024))
  return `${(bytes / Math.pow(1024, i)).toFixed(1)} ${units[i]}`
}

// ---------------------------------------------------------------------------
// Storage inventory (security audit record)
// ---------------------------------------------------------------------------

/**
 * Read-only inventory of everything the app persists and why.
 * This is the authoritative record for storage security reviews.
 */
export const STORAGE_INVENTORY = Object.freeze({
  localStorage: [
    { key: STORAGE_KEYS.alerts, description: 'Alert thresholds per asset pair. No PII, no secrets.' },
    { key: STORAGE_KEYS.alertHistory, description: 'Log of triggered alerts (pair + price + timestamp). No PII.' },
    { key: STORAGE_KEYS.inbox, description: 'Inbox notices and read state, capped at 250 items and 90 days. No PII.' },
    { key: STORAGE_KEYS.notificationChannels, description: 'Channel routing config. Webhook URL stored; signing secret is NOT persisted.' },
    { key: STORAGE_KEYS.developerWebhooks, description: 'Developer webhook endpoints. Signing secrets remain session-only — NOT persisted to localStorage.' },
    { key: STORAGE_KEYS.analyticsOptOut, description: "Opt-out flag ('1' = opted out). No PII." },
    { key: STORAGE_KEYS.analyticsConsent, description: 'Granular product analytics consent preferences (#847). No PII.' },
    { key: STORAGE_KEYS.theme, description: "UI theme choice ('dark'/'light'/'system'). No PII." },
    { key: STORAGE_KEYS.themeLegacy, description: 'Pre-#834 theme choice, migrated to the theme key on first read. No PII.' },
    { key: STORAGE_KEYS.featureFlagBucket, description: 'Random per-browser bucket id for sticky percentage-rollout feature flags. No PII.' },
    { key: STORAGE_KEYS.alertHealthDismissed, description: 'Ids of alert health flags the user has dismissed. No PII.' },
    { key: STORAGE_KEYS.pwaInstallDismissed, description: 'Timestamp until which the PWA install prompt is snoozed. No PII.' },
    { key: STORAGE_KEYS.pwaUpdateDismissed, description: 'Timestamp until which the PWA update banner is snoozed. No PII.' },
    { key: STORAGE_KEYS.dismissedExplanations, description: 'Map of dismissed inline-explanation ids to dismissal times. No PII.' },
    { key: STORAGE_KEYS.soundPreferences, description: 'Alert sound enabled flag + 0–1 volume. No PII.' },
    { key: STORAGE_KEYS.recentLanguages, description: 'Recently-used UI language codes, newest first. No PII.' },
    { key: STORAGE_KEYS.activeNetwork, description: 'Developer-selected Stellar network. No PII.' },
    { key: STORAGE_KEYS.onboardingTour, description: 'Onboarding tour progress. No PII.' },
    { key: STORAGE_KEYS.onboardingChecklist, description: 'Getting-started checklist checkpoints (#1022). No PII.' },
    { key: STORAGE_KEYS.firstComparisonGuide, description: 'First-comparison guide checkpoints. No PII.' },
    { key: STORAGE_KEYS.moderationReports, description: 'Community moderation reports + decisions. Reporter identity never stored — No PII.' },
    { key: STORAGE_KEYS.transparencyArchive, description: 'Dated transparency report snapshots. Aggregates only, No PII.' },
    { key: STORAGE_KEYS.portfolioHoldings, description: 'User-entered local-only portfolio positions; no account sync. No PII.' },
    { key: STORAGE_KEYS.pinnedPairs, description: 'Last-known price snapshots of pinned pairs for offline access (#831). No PII.' },
    { key: STORAGE_KEYS.benchmarkPair, description: 'Benchmark pair symbol selected on PriceDetail. No PII.' },
    { key: STORAGE_KEYS.alertRuleHistory, description: 'Append-only alert-rule version history. Rule definitions only, No PII.' },
    { key: STORAGE_KEYS.chartIndicators, description: 'Chart technical-indicator toggles + periods. No PII.' },
    { key: STORAGE_KEYS.pairSearchRecent, description: 'Recent pair-search history. Pair symbols only, No PII.' },
    { key: STORAGE_KEYS.keyboardShortcuts, description: 'Keyboard-shortcut rebinding map. No PII.' },
    { key: STORAGE_KEYS.perfOverlayHidden, description: "Perf overlay visibility flag ('1' = hidden). No PII." },
    { key: STORAGE_KEYS.developerEvents, description: 'Anonymous developer-portal touchpoint log. Opaque ids only, No PII.' },
    { key: STORAGE_KEYS.developerAnonId, description: 'Random per-browser anonymous id used only by developerCohorts. No PII.' },
    { key: STORAGE_KEYS.hasWarmedCache, description: "Warm-cache marker ('1' once warmed). No PII." },
    { key: STORAGE_KEYS.warmSession, description: "Warm-session marker ('1' once recorded). No PII." },
    { key: STORAGE_KEYS.startupCounts, description: 'Cold/warm start counters used to compute the field ratio. No PII.' },
    { key: STORAGE_KEYS.watchedParameters, description: 'Watched governance parameter keys. No PII.' },
    { key: STORAGE_KEYS.watchedParameterSnapshots, description: 'Last-observed snapshots for watched parameters. No PII.' },
    { key: STORAGE_KEYS.fieldVitals, description: 'Bounded field Core Web Vitals samples — route/device/connection aggregates, No PII.' },
    { key: STORAGE_KEYS.fieldVitalsConsent, description: "Field-vitals consent flag ('granted' or absent). No PII." },
    { key: STORAGE_KEYS.sep40UserContracts, description: 'User-registered SEP-40 oracle contract IDs per network (#1183). Contract addresses and optional labels only. No PII.' },
  ],
  sessionStorage: [
    { key: SESSION_STORAGE_KEYS.walletWasConnected, description: "Wallet reconnection hint ('true' once connected). No PII." },
    { key: SESSION_STORAGE_KEYS.authPkceVerifier, description: 'PKCE code_verifier for the in-flight OAuth attempt. Single-use, cleared on callback — NOT a bearer secret.' },
    { key: SESSION_STORAGE_KEYS.authPkceState, description: 'OAuth CSRF state nonce. Single-use, cleared on callback.' },
    { key: SESSION_STORAGE_KEYS.authPkceProvider, description: 'OAuth provider id for the in-flight attempt. Not sensitive.' },
    { key: SESSION_STORAGE_KEYS.authReturnTo, description: 'Post-sign-in return path. Not sensitive.' },
    { key: SESSION_STORAGE_KEYS.apiVersionWarningDismissed, description: 'Server version whose API-mismatch banner was dismissed. No PII.' },
    { key: SESSION_STORAGE_KEYS.wsLeaderTabId, description: 'Random per-tab id used by the WebSocket leader election. No PII.' },
    { key: SESSION_STORAGE_KEYS.botSecrets, description: 'Telegram bot token / Discord webhook URL. Session-only — NOT persisted to localStorage (tab close clears).' },
  ],
  indexedDB: [
    { store: 'prices' as const, ttlMs: 5 * 60 * 1000, description: 'Aggregated price cache. Expires after 5 min. LRU-evicted at 50 MB.' },
    { store: 'history' as const, ttlMs: 5 * 60 * 1000, description: 'Price history cache. Same policy as prices.' },
    { store: 'preferences' as const, ttlMs: Infinity, description: 'User preferences and local portfolio snapshots. No expiry; cleared by clearAllData().' },
    { store: 'tsPoints' as const, ttlMs: Infinity, description: 'Time-series points (raw/hourly/daily). Tier retention windows, rollups, and index-backed range queries.' },
    { store: 'tsSeries' as const, ttlMs: Infinity, description: 'Time-series series registrations (resolved retention policy).' },
  ],
})
