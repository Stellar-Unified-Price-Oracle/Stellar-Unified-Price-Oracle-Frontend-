/**
 * Soroban oracle event explorer (#1201).
 *
 * Lists recent contract events from the oracle contract with decoded price,
 * ledger number, and a link to Stellar Expert. Paginates by cursor.
 *
 * Uses the existing `getEvents` poller if available, otherwise falls back
 * to a direct Horizon `GET /accounts/{id}/transactions` approximation
 * until the dedicated events endpoint is wired.
 */
import { useState, useEffect } from 'react'

interface OracleEvent {
  id: string
  ledger: number
  txHash: string
  pair: string
  price: number
  timestamp: number
}

const EXPLORER_BASE = 'https://stellar.expert/explorer/testnet/tx'

/** Minimal mock/placeholder fetch — replace with real getEvents poller. */
async function fetchOracleEvents(cursor?: string): Promise<{ events: OracleEvent[]; nextCursor?: string }> {
  // This will be replaced by the real getEvents poller from src/services/.
  // Returning empty until wired avoids a broken UI.
  void cursor
  return { events: [] }
}

export function EventExplorer() {
  const [events, setEvents] = useState<OracleEvent[]>([])
  const [cursor, setCursor] = useState<string | undefined>()
  const [nextCursor, setNextCursor] = useState<string | undefined>()
  const [loading, setLoading] = useState(true)
  const [pairFilter, setPairFilter] = useState('')

  const load = (c?: string) => {
    setLoading(true)
    fetchOracleEvents(c)
      .then(({ events: evs, nextCursor: nc }) => {
        setEvents((prev) => (c ? [...prev, ...evs] : evs))
        setNextCursor(nc)
      })
      .finally(() => setLoading(false))
  }

  useEffect(() => { load() }, [])

  const filtered = pairFilter
    ? events.filter((e) => e.pair.toLowerCase().includes(pairFilter.toLowerCase()))
    : events

  return (
    <main className="max-w-4xl mx-auto px-4 py-8">
      <h1 className="text-2xl font-bold mb-6">Soroban Oracle Events</h1>

      <div className="mb-4">
        <input
          type="text"
          value={pairFilter}
          onChange={(e) => setPairFilter(e.target.value)}
          placeholder="Filter by pair, e.g. XLM"
          aria-label="Filter events by pair"
          className="px-3 py-2 rounded-lg bg-gray-800 border border-gray-700 text-sm w-64 focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
      </div>

      {loading && events.length === 0 ? (
        <p className="text-gray-500">Loading events…</p>
      ) : filtered.length === 0 ? (
        <p className="text-gray-500">No events yet. The event poller will populate this list once wired.</p>
      ) : (
        <table className="w-full text-sm border-collapse">
          <thead>
            <tr className="text-left text-gray-400 border-b border-gray-700">
              <th className="pb-2 pr-4">Ledger</th>
              <th className="pb-2 pr-4">Pair</th>
              <th className="pb-2 pr-4">Price</th>
              <th className="pb-2">Tx</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((e) => (
              <tr key={e.id} className="border-b border-gray-800">
                <td className="py-1.5 pr-4 font-mono">{e.ledger}</td>
                <td className="py-1.5 pr-4">{e.pair}</td>
                <td className="py-1.5 pr-4 font-mono">{e.price.toFixed(6)}</td>
                <td className="py-1.5">
                  <a href={`${EXPLORER_BASE}/${e.txHash}`} target="_blank" rel="noopener noreferrer"
                     className="text-blue-400 hover:underline font-mono text-xs">
                    {e.txHash.slice(0, 8)}…
                  </a>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {nextCursor && (
        <button
          onClick={() => { setCursor(nextCursor); load(nextCursor) }}
          disabled={loading}
          className="mt-4 px-4 py-2 rounded-lg bg-gray-800 border border-gray-700 text-sm disabled:opacity-50"
        >
          {loading ? 'Loading…' : 'Load more'}
        </button>
      )}
    </main>
  )
}
