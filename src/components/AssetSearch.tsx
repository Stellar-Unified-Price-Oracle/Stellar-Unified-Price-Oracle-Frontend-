/**
 * Asset discovery: search any Stellar asset via Horizon /assets (#1191).
 *
 * Searches `https://horizon.stellar.org/assets?asset_code=CODE` and renders
 * matching assets. Non-oracle assets are labelled "not oracle-covered".
 * Oracle coverage is checked against the VALID_PAIRS list from context.
 */
import { useState } from 'react'
import { usePriceContext } from '../context/PriceContext'

interface HorizonAsset {
  asset_code: string
  asset_issuer: string
  home_domain?: string
  amount: string
}

export function AssetSearch() {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<HorizonAsset[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const { prices } = usePriceContext()

  // Build a set of oracle-covered base assets from active price data
  const oracleAssets = new Set(
    Object.keys(prices ?? {}).map((pair) => pair.split('/')[0].split('-')[0])
  )

  const search = async () => {
    if (!query.trim()) return
    setLoading(true)
    setError(null)
    try {
      const res = await fetch(
        `https://horizon.stellar.org/assets?asset_code=${encodeURIComponent(query.trim().toUpperCase())}&limit=10`
      )
      if (!res.ok) throw new Error(`Horizon error ${res.status}`)
      const data = await res.json() as { _embedded?: { records?: HorizonAsset[] } }
      setResults(data._embedded?.records ?? [])
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Search failed')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex gap-2">
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && search()}
          placeholder="Asset code, e.g. USDC"
          aria-label="Search Stellar asset"
          className="flex-1 px-3 py-2 rounded-lg bg-gray-800 border border-gray-700 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
        <button
          onClick={search}
          disabled={loading}
          className="px-4 py-2 rounded-lg bg-blue-600 text-sm font-medium disabled:opacity-50"
        >
          {loading ? 'Searching…' : 'Search'}
        </button>
      </div>

      {error && <p className="text-sm text-red-400">{error}</p>}

      {results.length > 0 && (
        <ul className="space-y-2" aria-label="Search results">
          {results.map((asset) => {
            const covered = oracleAssets.has(asset.asset_code)
            return (
              <li key={`${asset.asset_code}-${asset.asset_issuer}`}
                  className="p-3 rounded-lg bg-gray-800 border border-gray-700 text-sm">
                <div className="flex items-center justify-between">
                  <span className="font-mono font-medium">{asset.asset_code}</span>
                  {covered
                    ? <span className="text-xs text-green-400 border border-green-700 rounded px-1.5 py-0.5">oracle-covered</span>
                    : <span className="text-xs text-gray-500 border border-gray-700 rounded px-1.5 py-0.5">not oracle-covered</span>
                  }
                </div>
                {asset.home_domain && <p className="text-gray-400 mt-0.5">{asset.home_domain}</p>}
                <p className="text-gray-500 font-mono text-xs mt-0.5 truncate">{asset.asset_issuer}</p>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
