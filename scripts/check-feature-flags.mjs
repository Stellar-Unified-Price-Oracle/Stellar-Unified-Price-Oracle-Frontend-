#!/usr/bin/env node
/**
 * Feature-flag lint check (#1027).
 *
 * Parses src/config/featureFlags.ts without a TypeScript toolchain and fails
 * when any registered flag:
 *   - has no `owner`,
 *   - has a missing or unparsable `createdAt` / `expiresAt`,
 *   - is already past its expiry, or
 *   - was created more than 90 days ago (fully rolled-out flags must be removed).
 *
 * Wired into `npm run lint` via the `lint:flags` script.
 */
import fs from 'node:fs'
import path from 'node:path'

const FLAG_STALENESS_DAYS = 90
const dayMs = 24 * 60 * 60 * 1000

const file = path.resolve(process.cwd(), 'src/config/featureFlags.ts')
const source = fs.readFileSync(file, 'utf8')

const marker = 'export const FEATURE_FLAGS = {'
const start = source.indexOf(marker)
if (start === -1) {
  console.error(`check-feature-flags: ${marker} not found in ${file}`)
  process.exit(1)
}
const end = source.indexOf('} as const', start)
if (end === -1) {
  console.error(`check-feature-flags: could not find the end of FEATURE_FLAGS in ${file}`)
  process.exit(1)
}
const body = source.slice(start + marker.length, end)

const entries = [...body.matchAll(/(?:^|\n)\s{2}([A-Za-z0-9_]+): \{/g)].map((m) => m[1])
if (entries.length === 0) {
  console.log('check-feature-flags: no flags registered — nothing to audit')
  process.exit(0)
}

const issues = []
const now = Date.now()

for (const key of entries) {
  const blockMatch = body.match(new RegExp(`\\n\\s{2}${key}: \\{([\\s\\S]*?)\\n\\s{2}\\}`))
  if (!blockMatch) {
    issues.push(`${key}: could not parse the flag block`)
    continue
  }
  const block = blockMatch[1]

  const owner = block.match(/owner:\s*'([^']*)'/)?.[1]
  const createdAtRaw = block.match(/createdAt:\s*'([^']*)'/)?.[1]
  const expiresAtRaw = block.match(/expiresAt:\s*'([^']*)'/)?.[1]

  if (!owner || !owner.trim()) issues.push(`${key}: flag has no owner`)
  if (!createdAtRaw) issues.push(`${key}: flag has no createdAt`)
  if (!expiresAtRaw) issues.push(`${key}: flag has no expiresAt`)

  const createdAt = createdAtRaw ? Date.parse(createdAtRaw) : NaN
  const expiresAt = expiresAtRaw ? Date.parse(expiresAtRaw) : NaN

  if (Number.isNaN(createdAt)) issues.push(`${key}: createdAt '${createdAtRaw}' is not a valid ISO date`)
  if (Number.isNaN(expiresAt)) {
    issues.push(`${key}: expiresAt '${expiresAtRaw}' is not a valid ISO date`)
  } else {
    if (expiresAt < now) {
      issues.push(`${key}: expired on ${expiresAtRaw} — remove the flag or consciously renew its expiry`)
    }
    if (!Number.isNaN(createdAt) && expiresAt < createdAt + FLAG_STALENESS_DAYS * dayMs) {
      issues.push(
        `${key}: created ${createdAtRaw} and older than ${FLAG_STALENESS_DAYS} days without a renewed expiry (expiresAt ${expiresAtRaw}) — remove the fully rolled-out flag or consciously renew its expiry`,
      )
    }
    if (expiresAt - now > FLAG_STALENESS_DAYS * dayMs) {
      issues.push(
        `${key}: expiresAt ${expiresAtRaw} is more than ${FLAG_STALENESS_DAYS} days out — keep expiries short so flags cannot outlive their rollout`,
      )
    }
  }
}

if (issues.length > 0) {
  console.error(`check-feature-flags: ${issues.length} issue(s):`)
  for (const issue of issues) console.error(`  - ${issue}`)
  process.exit(1)
}

console.log(`check-feature-flags: ${entries.length} flag(s) ok — each has an owner and a non-stale expiry`)
