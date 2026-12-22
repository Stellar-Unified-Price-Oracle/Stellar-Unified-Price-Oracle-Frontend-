# Data Inventory and Retention

This document enumerates every field persisted by the application, where it is
stored, why it is stored, its sensitivity, how long it is retained, and how a
user can delete it. It is the authoritative inventory referenced by the privacy
surface and by the automated inventory test (`src/utils/storage.test.ts`).

## Deletion paths

- **`clearAllData()`** in `src/utils/storage.ts` — the single user-facing
  "delete everything" entry point. It removes every key in `STORAGE_KEYS` from
  `localStorage` and clears the IndexedDB caches (`prices`, `history`,
  `preferences`, `tsPoints`, `tsSeries`). **It does not touch `sessionStorage`** —
  session keys are tab-scoped and vanish when the tab closes on their own.
- **Per-store deletion** — individual stores expose their own clear/remove
  helpers (e.g. `idbCache.clear(store)`, `timeSeries.clearAll()`).
- **Retention enforcement** — time-series and cache records are pruned
  automatically once they exceed their retention window (see
  `docs/STORAGE_BUDGET.md`).
- **Logout** — AuthContext clears its session keys on `completeSignIn`
  (single-use nonces) and on `signOut`/`signOutEverywhere`. The auth session
  token itself lives in an httpOnly cookie set by the backend and is **never**
  written to `localStorage` or `sessionStorage`.

## Policy summary

`localStorage` is plain text, readable by any script on the origin, and survives
indefinitely. A single XSS bug exfiltrates all of it. Therefore **nothing
sensitive goes in `localStorage`** through `src/utils/storage.ts` or directly:

- Auth tokens, session IDs, refresh tokens, API keys — **never persisted**
- Webhook signing secrets, bot tokens — **session-only** (`sessionStorage`),
  cleared on tab close
- Passwords — **never persisted**
- PII beyond what the user typed into a local-only setting — **never persisted**

The `analyticsConsent` and `analyticsOptOut` keys are the closest thing to a
"preference with a policy implication": they gate whether analytics events are
sent at all. They carry no PII.

## `localStorage` — keys in `STORAGE_KEYS`

Every key below is registered in `STORAGE_KEYS` in `src/utils/storage.ts` and is
removed by `clearAllData()`. The "Retention" column is "until user clears"
unless stated otherwise.

| Key | Purpose | Sensitivity | Retention | Deletion path |
| --- | --- | --- | --- | --- |
| `price-alerts` | Alert definitions (asset pair + thresholds) | Low | Until clear | `clearAllData()` |
| `alert-history` | Log of fired alerts (pair + price + timestamp) | Low | Until clear | `clearAllData()` |
| `supo:inbox` | Inbox notices + read state | Low | Capped at 250 items / 90 days | `clearAllData()`, retention prune |
| `notification-channels` | Channel routing config (no signing secret) | Low | Until clear | `clearAllData()` |
| `developer-webhooks` | Developer webhook endpoints (signing secrets are session-only) | Low | Until clear | `clearAllData()` |
| `analyticsOptOut` | `'1'` when user opted out of analytics | Low | Until clear | `clearAllData()` |
| `analytics-consent` | Granular product-analytics consent preferences | Low | Until clear | `clearAllData()` |
| `stellar-oracle-theme` | UI theme (`dark` / `light` / `system`) | Low | Until clear | `clearAllData()` |
| `theme-preference` | Pre-#834 theme key, read once for migration | Low | Until clear | `clearAllData()` |
| `feature-flag-bucket` | Random per-browser bucket id for sticky rollout | Low | Until clear | `clearAllData()` |
| `alert-health-dismissed` | Ids of dismissed alert health flags | Low | Until clear | `clearAllData()` |
| `pwa-install-dismissed-until` | PWA install prompt snooze timestamp | Low | Until clear | `clearAllData()` |
| `pwa-update-dismissed-until` | PWA update banner snooze timestamp | Low | Until clear | `clearAllData()` |
| `dismissed-explanations` | Dismissed inline-explanation ids + times | Low | Until clear | `clearAllData()` |
| `sound-preferences` | Alert sound flag + volume | Low | Until clear | `clearAllData()` |
| `recent-languages` | Recently-used UI language codes | Low | Until clear | `clearAllData()` |
| `active-network` | Selected Stellar network (mainnet/testnet/futurenet) | Low | Until clear | `clearAllData()` |
| `onboarding-tour` | Onboarding tour progress | Low | Until clear | `clearAllData()` |
| `onboarding-checklist` | Getting-started checklist checkpoints (#1022) | Low | Until clear | `clearAllData()` |
| `first-comparison-guide` | First-comparison guide checkpoints | Low | Until clear | `clearAllData()` |
| `moderation-reports` | Community moderation reports + decisions (reporter identity never stored) | Low | Until clear | `clearAllData()` |
| `transparency-archive` | Dated transparency report snapshots (aggregates only) | Low | Until clear | `clearAllData()` |
| `portfolio-holdings` | User-entered local-only portfolio positions | Low | Until clear | `clearAllData()` |
| `supo:pinned-pairs` | Last-known price snapshots of pinned pairs | Low | Until clear | `clearAllData()` |
| `supo:benchmarkPair` | Benchmark pair symbol selected on PriceDetail | Low | Until clear | `clearAllData()` |
| `spo.alertRuleHistory.v1` | Append-only alert-rule version history | Low | Capped at 50 versions per rule | `clearAllData()`, retention prune |
| `supo:chart-indicators` | Chart technical-indicator toggles + periods | Low | Until clear | `clearAllData()` |
| `pairSearchRecent` | Recent pair-search history | Low | Capped at 5 entries | `clearAllData()` |
| `preferences.keyboardShortcuts` | Keyboard-shortcut rebinding map | Low | Until clear | `clearAllData()` |
| `perf_overlay_hidden` | Perf overlay visibility flag | Low | Until clear | `clearAllData()` |
| `spo.developerEvents.v1` | Anonymous developer-portal touchpoint log | Low (opaque ids only) | Capped at 1000 entries | `clearAllData()` |
| `spo.anonId` | Random per-browser anonymous id for developerCohorts | Low (opaque id only) | Until clear | `clearAllData()` |
| `app:has-warmed-cache` | Warm-cache marker | Low | Until clear | `clearAllData()` |
| `warm:session` | Warm-session marker | Low | Until clear | `clearAllData()` |
| `startup:counts` | Cold/warm start counters | Low | Until clear | `clearAllData()` |
| `stellar_watched_parameters` | Watched governance parameter keys | Low | Until clear | `clearAllData()` |
| `stellar_watched_parameter_snapshots` | Last-observed snapshots for watched parameters | Low | Until clear | `clearAllData()` |
| `spo.fieldVitals.v1` | Bounded field Core Web Vitals samples (no identifiers) | Low | 7 days / 500 per metric | `clearAllData()`, retention prune |
| `spo.fieldVitals.consent` | Field-vitals consent flag | Low | Until clear | `clearAllData()` |
| `state-of-feeds-dismissed` | Per-day dismissal state for the State-of-Feeds card (date only) | Low | One date, overwritten next day | `clearAllData()` |

## `sessionStorage` — keys in `SESSION_STORAGE_KEYS`

Session keys are tab-scoped and disappear when the tab closes. They are
**not** cleared by `clearAllData()` (which is scoped to `localStorage` +
IndexedDB). All session access still routes through `src/utils/storage.ts`.

| Key | Purpose | Sensitivity | Retention | Deletion path |
| --- | --- | --- | --- | --- |
| `stellar-oracle:wallet-was-connected` | Reconnection hint (`'true'` after a successful wallet connect) | Low | Tab close | Tab close |
| `stellar-oracle:auth-pkce-verifier` | PKCE `code_verifier` for the in-flight OAuth attempt | **Medium** (credential while in flight) | Single-use; removed on `/auth/callback` | `completeSignIn()` removes it before exchanging the code |
| `stellar-oracle:auth-pkce-state` | OAuth CSRF state nonce | Low | Single-use; removed on `/auth/callback` | `completeSignIn()` removes it |
| `stellar-oracle:auth-pkce-provider` | OAuth provider id for the in-flight attempt | Low | Single-use | `completeSignIn()` removes it |
| `stellar-oracle:auth-return-to` | Post-sign-in return path | Low | Single-use | `completeSignIn()` removes it |
| `api_version_warning_dismissed` | Server version for which the API-mismatch banner was dismissed | Low | Tab close | Tab close |
| `__supo_tab_id__` | Random per-tab id for WebSocket leader election | Low | Tab close | Tab close |
| `stellar-oracle-bot-secrets` | Telegram bot token + Discord webhook URL | **High** (bearer credentials) | Tab close | Tab close; also cleared by `clearBotSecrets()` when both channels are disabled |
| `hmr-*` (dynamic prefix) | Component state preserved across HMR updates (dev only) | Low | Tab close | `clearHmrState()` / tab close |
| `__kiro_tab_id_*` (dynamic prefix) | Per-channel tab id for BroadcastChannel sync | Low | Tab close | Tab close |

### What AuthContext persists (#1136)

`AuthContext` writes **four sessionStorage keys and zero localStorage keys**:

1. `stellar-oracle:auth-pkce-verifier` — PKCE `code_verifier`. This is the whole
   point of PKCE: the verifier is **not** a bearer secret because it is only
   usable together with the authorization code returned to the redirect URI,
   which the attacker cannot obtain without the code. It is single-use and is
   removed on the callback before any exchange happens.
2. `stellar-oracle:auth-pkce-state` — CSRF state nonce. Single-use.
3. `stellar-oracle:auth-pkce-provider` — provider id. Not sensitive.
4. `stellar-oracle:auth-return-to` — post-sign-in path. Not sensitive.

**No session token, refresh token, access token, or PII is persisted by
AuthContext.** The session cookie is set by the backend with `HttpOnly`,
`Secure`, and `SameSite=Lax` and is never readable from JavaScript
(`src/auth/authApi.ts` uses `credentials: 'include'`). This satisfies the
storage policy.

### What WalletContext persists (#1136)

`WalletContext` writes **one sessionStorage key and zero localStorage keys**:

- `stellar-oracle:wallet-was-connected` — the literal string `'true'` after a
  successful wallet connect, used only to decide whether to attempt silent
  reconnection on page load. It contains no address, no public key, no
  signature, and no balance.

**No public key, no balance, no address, and no signature is persisted.**
Wallet addresses and balances live in React state for the lifetime of the
component tree. A public key on its own is not sensitive, but the storage policy
asks for care anyway; the value stored here is a boolean hint, not the key.

## IndexedDB

| Store | Purpose | Sensitivity | Retention | Deletion path |
| --- | --- | --- | --- | --- |
| `prices` | Aggregated price cache | Low | 5 minutes | `clearAllData()`, LRU-evicted at 50 MB |
| `history` | Price history cache | Low | 5 minutes | `clearAllData()`, LRU-evicted at 50 MB |
| `preferences` | User preferences + local portfolio snapshots | Low | No expiry | `clearAllData()` |
| `tsPoints` | Time-series metric samples (raw / hourly / daily) | Low | Per-tier retention windows (see `docs/STORAGE_BUDGET.md`) | `clearAllData()`, `timeSeries.clearAll()` |
| `tsSeries` | Time-series registrations (retention policy) | Low | No expiry | `clearAllData()`, `timeSeries.clearAll()` |

Nothing sensitive is stored in IndexedDB. The `prices` and `history` stores are
cache-only; the `preferences` store carries the same categories as the
`localStorage` preferences (no secrets, no PII).

## Memory

| Field | Purpose | Sensitivity | Retention | Deletion path |
| --- | --- | --- | --- | --- |
| In-memory app state | Runtime UI state | Varies | Page unload | Reload / `clearAllData()` |
| In-memory caches | Request/derived caches | Low | Page unload | Reload / `clearAllData()` |
| Webhook signing secret | Session-only, in React state | **High** | Page unload | Reload |
| Wallet address + balance | Connected wallet state | Low (public) | Page unload | Reload / `disconnect()` |

## Retention enforcement

- **Time-series** (`tsPoints`) — pruned on write and on startup per the tier
  retention windows documented in `docs/STORAGE_BUDGET.md`.
- **Inbox** — capped at 250 items / 90 days, pruned on write.
- **Alert rule history** — capped at 50 versions per rule, compacted on write.
- **Field vitals** — pruned to 7 days / 500 samples per metric on write.
- **Developer events** — capped at 1000 entries on write.
- **Pair-search recent** — capped at 5 entries on write.
- **PWA dismissals** — timestamped; treated as "not dismissed" once the
  timestamp is in the past.
- **State-of-feeds dismissal** — a single date string; overwritten on the next
  dismissal. Treated as "not dismissed" once the stored date is not today.

## Verification

`src/utils/storage.test.ts` enforces four invariants and fails CI if any is
broken:

1. **Every `STORAGE_KEYS` value has a matching entry in
   `STORAGE_INVENTORY.localStorage`** — the `inventory drift guards` describe
   block. Adding a key to `STORAGE_KEYS` without adding it to the inventory
   (and therefore to this document) fails.
2. **Every `STORAGE_INVENTORY.localStorage` entry exists in `STORAGE_KEYS`** —
   the reverse drift guard. Adding an inventory entry without a corresponding
   key fails.
3. **Same drift guards for `SESSION_STORAGE_KEYS` ↔
   `STORAGE_INVENTORY.sessionStorage`.**
4. **No `STORAGE_KEYS` key matches the forbidden-shape regex**
   (`/token|secret|password|credential|apikey|api_key|session|auth/i`) —
   guarantees nothing that looks like a credential can be added to
   `localStorage` without changing the test.

`clearAllData()` is also tested to remove **every** `STORAGE_KEYS` key and
**every** `STORAGE_INVENTORY.localStorage` entry — two independent assertions
that the inventory and the key registry stay in sync with what the wipe does.

## Privacy surface

This inventory is linked from the in-app privacy surface so users can see what
is stored and how to delete it. The "delete everything" button on that surface
calls `clearAllData()`.
