import { sanitizeUrl } from '../utils/htmlSanitizer'

/**
 * SEP-1 issuer metadata resolved from `https://<home_domain>/.well-known/stellar.toml`.
 */
export interface IssuerMetadata {
  /** Issuer account the metadata was resolved for. */
  issuer: string
  /** `home_domain` the TOML was fetched from. */
  homeDomain: string
  /** `[DOCUMENTATION] org_name`, when present. */
  orgName: string | null
  /** Sanitized `[DOCUMENTATION] org_logo` URL, or `null` when absent/unsafe. */
  orgLogo: string | null
  /** `[DOCUMENTATION] org_url`, sanitized. */
  orgUrl: string | null
  /** `true` when a matching `[[CURRENCIES]]` entry was found and parsed. */
  verified: boolean
  /** `[[CURRENCIES]] issuer` matched the requested issuer. */
  currencyCode: string | null
}

/** Cache lifetime for resolved metadata (24 h). */
export const ISSUER_METADATA_TTL_MS = 24 * 60 * 60 * 1000

const CACHE_KEY = 'supo:issuerMetadata'

interface CacheEntry {
  fetchedAt: number
  metadata: IssuerMetadata
}

type CacheMap = Record<string, CacheEntry>

function readCache(): CacheMap {
  try {
    const raw = localStorage.getItem(CACHE_KEY)
    if (!raw) return {}
    const parsed = JSON.parse(raw) as CacheMap
    return parsed && typeof parsed === 'object' ? parsed : {}
  } catch {
    return {}
  }
}

function writeCache(cache: CacheMap): void {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(cache))
  } catch {
    // Ignore quota/private-mode failures — cache is best-effort.
  }
}

/** Clears the persisted issuer metadata cache (used by tests). */
export function clearIssuerMetadataCache(): void {
  try {
    localStorage.removeItem(CACHE_KEY)
  } catch {
    // ignore
  }
}

/** Strips inline comments and surrounding quotes from a TOML scalar value. */
function parseScalar(raw: string): string {
  let value = raw.trim()
  // Remove trailing comment (outside of quotes).
  if (!value.startsWith('"') && !value.startsWith("'")) {
    const hash = value.indexOf('#')
    if (hash >= 0) value = value.slice(0, hash).trim()
  }
  if (
    (value.startsWith('"') && value.endsWith('"') && value.length >= 2) ||
    (value.startsWith("'") && value.endsWith("'") && value.length >= 2)
  ) {
    value = value.slice(1, -1)
  }
  return value.trim()
}

interface ParsedToml {
  documentation: Record<string, string>
  currencies: Array<Record<string, string>>
}

/**
 * Minimal, dependency-free parser for the subset of TOML used by SEP-1
 * `stellar.toml`: `[DOCUMENTATION]` tables and `[[CURRENCIES]]` array tables.
 * Malformed input yields empty collections rather than throwing.
 */
export function parseStellarToml(text: string): ParsedToml {
  const documentation: Record<string, string> = {}
  const currencies: Array<Record<string, string>> = []
  let current: Record<string, string> | null = null

  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim()
    if (!line || line.startsWith('#')) continue

    if (line.startsWith('[[') && line.endsWith(']]')) {
      const name = line.slice(2, -2).trim().toUpperCase()
      if (name === 'CURRENCIES') {
        current = {}
        currencies.push(current)
      } else {
        current = null
      }
      continue
    }

    if (line.startsWith('[') && line.endsWith(']')) {
      const name = line.slice(1, -1).trim().toUpperCase()
      current = name === 'DOCUMENTATION' ? documentation : null
      continue
    }

    if (!current) continue
    const eq = line.indexOf('=')
    if (eq <= 0) continue
    const key = line.slice(0, eq).trim().toLowerCase()
    const value = parseScalar(line.slice(eq + 1))
    if (key) current[key] = value
  }

  return { documentation, currencies }
}

/** Builds the SEP-1 TOML URL for a home domain, or `null` when unsafe. */
export function stellarTomlUrl(homeDomain: string): string | null {
  const domain = homeDomain.trim().replace(/^https?:\/\//i, '').replace(/\/+$/, '')
  if (!domain || /[\s/]/.test(domain)) return null
  return sanitizeUrl(`https://${domain}/.well-known/stellar.toml`) || null
}

/**
 * Resolves SEP-1 issuer metadata for an issuer + home domain, caching results
 * for 24 h. Never throws: failures resolve to an `unverified` record.
 */
export async function fetchIssuerMetadata(
  issuer: string,
  homeDomain: string,
  options: { fetchImpl?: typeof fetch; now?: number } = {},
): Promise<IssuerMetadata> {
  const now = options.now ?? Date.now()
  const cacheKey = `${issuer}:${homeDomain}`
  const cache = readCache()
  const cached = cache[cacheKey]
  if (cached && now - cached.fetchedAt < ISSUER_METADATA_TTL_MS) {
    return cached.metadata
  }

  const unverified: IssuerMetadata = {
    issuer,
    homeDomain,
    orgName: null,
    orgLogo: null,
    orgUrl: null,
    verified: false,
    currencyCode: null,
  }

  const url = stellarTomlUrl(homeDomain)
  if (!url) return unverified

  const fetchImpl = options.fetchImpl ?? (typeof fetch === 'function' ? fetch : undefined)
  if (!fetchImpl) return unverified

  let metadata = unverified
  try {
    const response = await fetchImpl(url)
    if (response.ok) {
      const parsed = parseStellarToml(await response.text())
      const currency = parsed.currencies.find((c) => c.issuer === issuer)
      const orgName = parsed.documentation.org_name || null
      const orgLogo = parsed.documentation.org_logo ? sanitizeUrl(parsed.documentation.org_logo) || null : null
      const orgUrl = parsed.documentation.org_url ? sanitizeUrl(parsed.documentation.org_url) || null : null
      metadata = {
        issuer,
        homeDomain,
        orgName,
        orgLogo,
        orgUrl,
        verified: Boolean(currency),
        currencyCode: currency?.code ?? null,
      }
    }
  } catch {
    metadata = unverified
  }

  cache[cacheKey] = { fetchedAt: now, metadata }
  writeCache(cache)
  return metadata
}
