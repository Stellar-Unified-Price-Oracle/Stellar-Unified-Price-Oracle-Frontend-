# Architecture Overview

**Issue:** #1206

This document describes the data flow from REST/WebSocket to UI, the provider hierarchy, storage, workers, and module ownership.

---

## Boot sequence

```
index.html
  └─ main.tsx
       └─ <App>
            ├─ providers (see below)
            └─ <BrowserRouter> → <Routes> → lazy page chunks
```

Providers mount in the order declared in `App.tsx`. Each provider that needs data waits for its dependency via context.

---

## Provider hierarchy

```
ErrorReporterProvider
  PreferencesProvider        — user preferences (localStorage)
    AuthProvider             — SSO session
      WalletProvider         — Freighter / wallet adapters
        QueryClientProvider  — TanStack Query cache
          PriceProvider      — REST poll + WebSocket ticks
            AlertsProvider   — alert rules, evaluation, delivery
              ToastProvider
                CommandRegistryProvider
                  CommandPaletteProvider
                    KeyboardShortcutsProvider
                      <Layout> + <Routes>
```

---

## Data flow

### REST path

```
src/api/rest.ts  (fetch wrapper)
  └─ TanStack Query (useQuery)
       └─ PriceContext (aggregated prices map)
            └─ selectors/  (memoized derived views)
                 └─ components
```

### WebSocket path

```
src/api/realtimeClient.ts  (SseTransport | WebSocket)
  └─ leader election (src/workers/leaderElection.ts)
       └─ live tick broadcast → PriceContext.livePrice
            └─ components (via usePriceContext)
```

---

## Storage

| Key prefix | Location | Contents |
|---|---|---|
| `alerts:*` | localStorage | Alert rules, snooze state |
| `inbox:*` | localStorage | Notification inbox items |
| `preferences:*` | localStorage | User preferences |
| `idb:priceHistory` | IndexedDB | Price history time-series |

---

## Workers

| File | Purpose |
|---|---|
| `src/workers/leaderElection.ts` | Elect one tab as the WebSocket leader |
| `public/sw.js` | Service worker: caching + Web Push |

---

## Module ownership

| Area | Key files |
|---|---|
| Prices | `src/context/PriceContext.tsx`, `src/api/rest.ts` |
| Alerts | `src/hooks/useAlerts.tsx`, `src/utils/alertEvaluator.ts` |
| Realtime | `src/api/realtimeClient.ts`, `src/realtime/` |
| Storage | `src/utils/storage.ts`, `src/services/indexedDB.ts` |
| SDK | `src/sdk/` |
| i18n | `src/i18n/` |
| Wallet | `src/wallet/WalletContext.tsx` |

---

*Linked from [README.md](../README.md) and [AGENTS.md](../AGENTS.md).*
