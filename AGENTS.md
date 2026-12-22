# AI Agent Guide — Stellar Unified Price Oracle (Frontend)

## Project Overview

A real-time price feed dashboard for the Stellar ecosystem. Aggregates prices from
Chainlink, Redstone, Band, and Reflector oracles into a unified view with live
WebSocket updates, configurable alerts, and export capabilities.

## Tech Stack

| Layer     | Technology                       |
| --------- | -------------------------------- |
| Framework | React 19 + TypeScript 6          |
| Build     | Vite 8                           |
| Styling   | Tailwind CSS v4                  |
| Charts    | Recharts                         |
| Routing   | react-router-dom v7              |
| Testing   | Vitest 4 (unit) + Playwright (E2E) |
| Linting   | ESLint 9 + Prettier              |
| Hooks     | Husky (git hooks)                |

## Directory Layout
.github/
ISSUE_TEMPLATE/ — Bug report / feature request templates
workflows/ — CI + release + security workflows (11 total; see below)
.husky/ — Git hooks (commit-msg, pre-commit, pre-push)
.storybook/ — Storybook config
.vscode/ — Recommended extensions + launch config
.zap/ — OWASP ZAP scan rules
docker/ — nginx.conf for the container image
docs/ — Architecture + operational docs (DATA_INVENTORY, THREAT_MODEL, …)
e2e/ — Playwright E2E tests + visual regression snapshots
public/ — Static assets (favicon, manifest, service worker, theme-init.js)
scripts/ — One-off Node scripts (bundle budgets, SBOM, fixture servers, …)
sdk/ — Standalone SDK package (published via publish-sdk.yml)
src/
analytics/ — Cohort, alert-outcome, and source-attribution analytics
api/ — REST + WebSocket clients, version negotiation, schemas
auth/ — OAuth2/OIDC + PKCE sign-in, session helpers, authz scopes
chart/ — Canvas chart engine
components/ — Reusable UI components (PriceCard, Layout, …)
config/ — Runtime config (env vars, defaults, feature flags)
context/ — React context providers (PriceContext, ToastContext, …)
data/ — Static data + aggregation harness
hooks/ — Custom hooks (useSwr, useAlerts, useExport, …)
i18n/ — i18next setup + locale bundles
lib/ — Cross-cutting utilities (network registry, on-chain client, …)
mocks/ — MSW handlers for dev/testing
pages/ — Route-level page components (Dashboard, NotFound, …)
perf/ — Performance instrumentation entry points
portfolio/ — Portfolio holdings + snapshots
preferences/ — User preferences system (IndexedDB-backed, undo/redo)
realtime/ — WebSocket reconnection, resync, and leader-election glue
sdk/ — SDK surface re-exported from sdk/
selectors/ — Memoized selectors (priceSelectors, …)
services/ — Side-effecting modules (notifications, inbox, exports, …)
settlement/ — Settlement timeline + on-chain reconciliation
storage/ — IndexedDB time-series store (backing utils/storage.ts)
store/ — Store primitives (state atoms)
stores/ — Zustand stores
telemetry/ — Web-vitals + field-vitals wiring
test/ — Test helpers (FakeWebSocket, a11y utilities)
types/ — TypeScript type definitions
utils/ — Formatting, export helpers, storage.ts, logger.ts
wallet/ — Freighter wallet integration + tx review
workers/ — Web Workers (price parsing, export, chart)
App.tsx — Root app with routing
main.tsx — Entry point
index.css — Global styles (Tailwind)

text

## Key Commands

```sh
npm run dev          # Start Vite dev server
npm run build        # Type-check + production build
npm run typecheck    # TypeScript check only (no emit)
npm run lint         # ESLint
npm run test:run     # Vitest (CI mode)
npm test             # Vitest (watch mode)
npm run test:e2e     # Playwright E2E tests
npm run format       # Prettier
Verification (run before marking any task done)
npm run typecheck — zero TypeScript errors

npm run lint — zero lint errors

npm run build — production build succeeds

npm run test:run — all unit tests pass

If E2E affected: npm run test:e2e — all Playwright tests pass

CI Pipeline (.github/workflows/)
11 workflows, not a single ci.yml. The relevant ones:

Workflow	Purpose
ci.yml	Typecheck → lint → build → unit tests on push/PR to main
security.yml	Security checks (npm audit, Snyk/scorecards, etc.)
dast.yml	OWASP ZAP dynamic scan against the preview
secret-scan.yml	gitleaks on every push
scorecards.yml	OpenSSF Scorecard on a schedule
lighthouse.yml	Lighthouse CI against the preview
preview.yml	Per-PR preview deploy
promote-to-production.yml	Manual promotion to production
release.yml	Semantic-release tag + GitHub release
publish-sdk.yml	Publish sdk/ to npm on tag
dependabot-bundle-size.yml	Bundle-size delta on Dependabot PRs
Git Hooks
pre-commit — runs lint-staged (ESLint --fix + Prettier on staged files)

pre-push — runs typecheck, lint, build, and unit tests. Push is
aborted if any of the four fails.

What to Push / Not Push
Push	Never Push
Source files under src/	node_modules/ (gitignored)
Config files (tsconfig, vite.config, etc.)	dist/ (gitignored)
Tests (.test.ts, .test.tsx, e2e/)	.env / .env.local (gitignored)
CI workflows (.github/workflows/)	.kiro/ or any AI-agent directories
Husky hooks (.husky/)	Local IDE config (.vscode/, .idea/)
AGENTS.md updates	Snapshot files that don't change
package.json / package-lock.json	Bundle analysis reports (reports/)
Don't edit generated or truncated files
Some files in the repo are generated, or have been truncated by a tool. Before
editing anything in src/ or scripts/:

Don't edit generated files — check whether the file has a "generated by"
header, or is produced by one of the scripts (generate-sbom.js,
generate-webhook-payload-docs.mjs, build-hash.js). Edit the script or the
source, not the output.

Don't edit truncated files — if a file ends mid-block or its line count
doesn't match what the code around it references, it was clipped by a tool.
Restore the full file from git checkout or re-clone rather than writing new
code into the truncated state. A common symptom is a vite.config.ts that
ends mid-defineConfig or a component whose JSX doesn't close.

CI enforces this: `scripts/check-truncation-markers.mjs` (run in
`.github/workflows/ci.yml` right after the SRI check) greps every git-tracked
text file for the markers `truncated ... chars`, `... rest of file`, and
`// existing code here`, and fails the build when any match is found. Run it
locally with `node scripts/check-truncation-markers.mjs` before pushing.

Known Issues
Tests fail on SVGPathElement: jsdom doesn't implement SVGPathElement.
The workaround in src/test/setup.ts mocks getTotalLength. If tests crash
with SVGPathElement is not defined, the setup hasn't been applied.

This is a frontend-only repo: There is no backend, contracts, or smart
contract build in this repository. Any CI jobs for those would go elsewhere.

Confidence values are 0–1 (decimal): The PriceData type uses a 0–1 scale,
not 0–100. Filter comparisons must use > 0.8, not > 80.

Style Conventions
No semicolons in JS/TS

Single quotes for strings (Prettier default)

2-space indentation

Tailwind utility classes for styling (no CSS modules)

Named exports for components and hooks

memo() wrapping for frequently re-rendered components

Memoization Convention (useCallback / useMemo)
Memoize when it changes behaviour, not by reflex. Wrap a callback in useCallback when
any of these hold:

It is passed as a prop to a memo() component. An unmemoized callback gives that
component a new prop identity every render, which defeats the memo() entirely.

It appears in a useEffect / useMemo / useCallback dependency array. A fresh
identity each render makes the effect re-run every render.

It is returned from a custom hook or put on a context value, where the caller cannot
see how it was built.

Do not wrap handlers passed only to host elements — <button onClick={...}>,
<input onChange={...}>. React does not re-render a DOM node because a listener's
identity changed, so the hook adds a dependency array to maintain and buys nothing.

Same rule for useMemo: use it for genuinely expensive work (filtering or sorting the
price list) or to stabilize an object/array identity that feeds rule 1 or 2. Do not use
it for cheap arithmetic or string building.

Passing per-item callbacks to a memoized list child
The trap this convention exists to prevent:

tsx
// Defeats PriceCard's memo() — a new closure per card, every render.
{
  items.map((p) => <PriceCard key={p.assetPair} price={p} onClick={() => handleCardClick(p.assetPair)} />)
}
Give the child the identity instead and let it call back with it, so one stable handler
serves the whole list:

tsx
// PriceCard invokes onClick(price.assetPair) internally.
{
  items.map((p) => <PriceCard key={p.assetPair} price={p} onClick={handleCardClick} />)
}
Property-Based Testing Convention
Pure modules carry a .property.test.ts sibling next to their example-based spec
(see src/utils/backtest.property.test.ts, divergence.property.test.ts,
dataQualityScore.property.test.ts, format.property.test.ts,
storage.property.test.ts, src/selectors/priceSelectors.property.test.ts).
They use fast-check (import fc from 'fast-check'), run in
the normal Vitest pass, and assert invariants — things that must hold for every
input, not the hand-picked cases an example suite covers.

Rules of thumb, learned the hard way:

Scope the domain honestly. Constrain generators to the input range callers
actually produce (fc.pre(...), tighter arbitraries), and note in a comment why.
A property that fails outside the real domain (e.g. timeAgo on future timestamps
yields "-3s ago") is a documentation fix, not a code bug.

Assert algebraic properties with a relative tolerance (|a−b| ≤ ε·scale), never
toBeCloseTo with fixed decimals — prices legitimately span 1e-8 to 1e12+, and
fixed-digit tolerances are fp noise at those magnitudes. Reserve exact equality for
inputs small enough that every intermediate operation is exact (e.g. consensus
prices ≤ 1e13 with n ≤ 10 sources).

Statelessness is part of the property. beforeEach cleanup does not run between
generated iterations — if the code under test touches localStorage or any shared
sink, clear it inside the property body (see the key-isolation tests in
storage.property.test.ts).

A shrunk counterexample that reveals a wrong property, not a wrong module, gets
fixed by deleting or rescoping the property — with a comment explaining why the
property cannot hold (e.g. percentage divergence is not antisymmetric under price
swap; (a−b)/b ≠ −(b−a)/a unless a = b).

Keep default numRuns for most properties; raise to 300–800 only for cheap pure
functions where the extra coverage is nearly free.

Client Storage Convention
All localStorage and sessionStorage access goes through
src/utils/storage.ts — never call either directly. Keys are
registered in STORAGE_KEYS (localStorage) and SESSION_STORAGE_KEYS (sessionStorage),
reads and writes tolerate storage being unavailable, and clearAllData() can wipe
everything the app owns in localStorage + IndexedDB.

Never persist tokens, API keys, signing secrets, passwords, or PII. localStorage is
plain text and readable by any script on the origin, so one XSS bug leaks all of it.
Secrets stay in memory for the session (see the webhook secret in
NotificationChannelsModal) or move behind an httpOnly cookie set by the backend.
Session-scoped secrets (e.g. bot credentials) may live in sessionStorage and are
cleared on tab close.

The ESLint rule no-restricted-globals enforces this for src/**/*.{ts,tsx} — the only
file exempt is src/utils/storage.ts itself.

Logging Convention
console.log is banned by ESLint in src/. Use devLog / devGroup / devGroupEnd /
devTable from src/utils/logger.ts for development-time
diagnostics — these are gated by import.meta.env.DEV and tree-shaken from production
builds. console.warn and console.error are allowed and stay as-is (they are
intentional signal, not debug noise).

The ESLint rule no-console allows warn and error only, with overrides for
scripts/**, e2e/**, **/*.test.{ts,tsx}, **/*.stories.{ts,tsx}, and
src/**/*.property.test.ts.

Security Practices
XSS Prevention
React auto-escaping is default — All JSX content is auto-escaped by default.
Never use dangerouslySetInnerHTML without first sanitizing with DOMPurify (see below).

Input sanitization — User search input is sanitized via sanitizeSearchInput() in utils/sanitize.ts.
All other user inputs (email, webhook URL, etc.) are validated by Zod before storage or use.

URL validation — Use sanitizeUrl() from utils/htmlSanitizer.ts to block dangerous protocols
(javascript:, data:, vbscript:) when accepting user-provided URLs for href or src attributes.

Never persist secrets — Webhook signing secrets are session-only (stored in React state,
not localStorage). Users must re-enter them after a reload.

Centralized storage access — Use src/utils/storage.ts for all localStorage/sessionStorage.
Keys are namespaced and registered in STORAGE_KEYS / SESSION_STORAGE_KEYS.

Environment variable validation — All env vars are validated by Zod at startup
(src/config/validateEnv.ts). URLs used in href, src, or API calls are safe.

JSON parsing — All JSON parsing is wrapped with Zod schema validation
(src/api/schemas.ts). Invalid JSON is logged and replaced with safe defaults.

HTML Content
If raw HTML ever needs to be rendered (e.g., Markdown, rich text):

tsx
import { sanitizeHtml } from '../utils/htmlSanitizer'

const clean = sanitizeHtml(userHtml)
<div dangerouslySetInnerHTML={{ __html: clean }} />
For plain text only, use stripHtml() to remove all formatting:

tsx
import { stripHtml } from '../utils/htmlSanitizer'

const plainText = stripHtml(userInput)
<p>{plainText}</p>
Content Security Policy
CSP headers enforce script-src 'self' (no inline scripts).
Startup JavaScript lives in public/theme-init.js, not inline <script> tags.
See vercel.json for the full security header list.

Security Resources
XSS Audit: See XSS_AUDIT_REPORT.md for a comprehensive audit of all XSS vectors.


**Diff summary for reviewers:**

- Tech Stack: `Vite 6 → Vite 8`, `TypeScript → TypeScript 6`, `Vitest (unit) → Vitest 4 (unit)`, `ESLint + Prettier → ESLint 9 + Prettier`
- Directory Layout: added `analytics/`, `api/`, `auth/`, `chart/`, `data/`, `i18n/`, `lib/`, `perf/`, `portfolio/`, `realtime/`, `sdk/`, `services/`, `settlement/`, `storage/`, `store/`, `stores/`, `telemetry/`, `wallet/`, `workers/`; also `.github/ISSUE_TEMPLATE/`, `.storybook/`, `.vscode/`, `.zap/`, `docker/`, `docs/`, `e2e/`, `scripts/`, `sdk/` at the top level
- CI Pipeline: replaced "single ci.yml" with a table of the 11 workflows
- Git Hooks: pre-push now lists all 4 checks (typecheck, lint, build, tests) + pre-commit + commit-msg
- Added: "Don't edit generated or truncated files" section
- Storage Convention: updated to mention `SESSION_STORAGE_KEYS`, the ESLint `no-restricted-globals` rule, and the sessionStorage exception for session-scoped secrets
- Logging Convention: new section describing `devLog` / `no-console` rule
- Security Practices: updated the "keys are namespaced" line (removed the stale `supo:*` example — keys are now individual non-namespaced strings) and updated the "centralized storage access" line

**Note on the "no `@ts-ignore`/`@ts-nocheck`" enforcement (`#1138`):** that rule is independent of `AGENTS.md`. If you want to add it now, add this block to `eslint.config.js` inside the main `rules` object (after `no-console`):

```js
// #1138 — no bare suppressions. @ts-expect-error is allowed only with a
// description (a `-- reason` suffix); @ts-ignore and @ts-nocheck are banned
// outright. `eslint-disable` comments without a rule name are also banned.
'@typescript-eslint/ban-ts-comment': [
  'error',
  {
    'ts-ignore': true,
    'ts-nocheck': true,
    'ts-expect-error': 'allow-with-description',
    'ts-check': false,
    minimumDescriptionLength: 10,
  },
],
