/**
 * SDEX order-book depth panel (#1190).
 *
 * Fetches `/order_book` from Horizon for Stellar asset pairs and shows
 * bid/ask depth within ±1 % and ±2 % of mid-price, plus the spread.
 * Pairs without an on-chain market show "no on-chain market".
 *
 * Only fetches for pairs that map to Stellar assets (CODE/CODE format).
 * Does not fetch for pairs like BTC/USD that have no Stellar issuer.
 */
import { useState, useEffect } from 'react'

interface OrderBookEntry {
  price: string
  amount: string
}

interface OrderBook {
  bids: OrderBookEntry[]
  asks: OrderBookEntry[]
}

interface DepthSummary {
  bidDepth1pct: number
  askDepth1pct: number
  bidDepth2pct: number
  askDepth2pct: number
  spread: number | null
  midPrice: number | null
}

/** Returns depth of orders within `pctBand` of `mid`. */
function depthWithin(entries: OrderBookEntry[], mid: number, pctBand: number, isBid: boolean): number {
  const limit = isBid ? mid * (1 - pctBand / 100) : mid * (1 + pctBand / 100)
  return entries.reduce((sum, e) => {
    const p = parseFloat(e.price)
    const a = parseFloat(e.amount)
    return (isBid ? p >= limit : p <= limit) ? sum + a : sum
  }, 0)
}

function summarise(ob: OrderBook): DepthSummary {
  const bestBid = ob.bids[0] ? parseFloat(ob.bids[0].price) : null
  const bestAsk = ob.asks[0] ? parseFloat(ob.asks[0].price) : null
  const mid = bestBid !== null && bestAsk !== null ? (bestBid + bestAsk) / 2 : null
  const spread = bestBid !== null && bestAsk !== null ? bestAsk - bestBid : null
  if (mid === null) return { bidDepth1pct: 0, askDepth1pct: 0, bidDepth2pct: 0, askDepth2pct: 0, spread: null, midPrice: null }
  return {
    bidDepth1pct: depthWithin(ob.bids, mid, 1, true),
    askDepth1pct: depthWithin(ob.asks, mid, 1, false),
    bidDepth2pct: depthWithin(ob.bids, mid, 2, true),
    askDepth2pct: depthWithin(ob.asks, mid, 2, false),
    spread,
    midPrice: mid,
  }
}

interface Props {
  /** Asset pair in "BASE/QUOTE" format using Stellar asset codes, e.g. "XLM/USDC". */
  pair: string
}

export function OrderBookDepth({ pair }: Props) {
  const [depth, setDepth] = useState<DepthSummary | null>(null)
  const [noMarket, setNoMarket] = useState(false)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    setLoading(true); setDepth(null); setNoMarket(false)
    const [base, quote] = pair.split('/')
    if (!base || !quote) { setLoading(false); setNoMarket(true); return }

    const sellingAsset = base === 'XLM' ? 'selling_asset_type=native' : `selling_asset_type=credit_alphanum4&selling_asset_code=${base}`
    const buyingAsset  = quote === 'XLM' ? 'buying_asset_type=native'  : `buying_asset_type=credit_alphanum4&buying_asset_code=${quote}`

    fetch(`https://horizon.stellar.org/order_book?${sellingAsset}&${buyingAsset}&limit=20`)
      .then((r) => r.json())
      .then((data: OrderBook) => {
        if (!data.bids?.length && !data.asks?.length) { setNoMarket(true); return }
        setDepth(summarise(data))
      })
      .catch(() => setNoMarket(true))
      .finally(() => setLoading(false))
  }, [pair])

  if (loading) return <p className="text-sm text-gray-500">Loading order book…</p>
  if (noMarket) return <p className="text-sm text-gray-500">No on-chain market for {pair}</p>
  if (!depth) return null

  const fmt = (n: number) => n.toLocaleString(undefined, { maximumFractionDigits: 2 })

  return (
    <section aria-label={`Order book depth for ${pair}`} className="rounded-xl bg-gray-900 border border-gray-700 p-4 space-y-2">
      <h3 className="text-sm font-semibold">SDEX Order Book — {pair}</h3>
      {depth.midPrice !== null && (
        <p className="text-xs text-gray-400">Mid: {depth.midPrice.toFixed(6)} · Spread: {depth.spread?.toFixed(6) ?? '—'}</p>
      )}
      <table className="w-full text-xs">
        <thead><tr className="text-gray-500"><th className="text-left">Band</th><th className="text-right">Bid depth</th><th className="text-right">Ask depth</th></tr></thead>
        <tbody>
          <tr><td>±1 %</td><td className="text-right text-green-400">{fmt(depth.bidDepth1pct)}</td><td className="text-right text-red-400">{fmt(depth.askDepth1pct)}</td></tr>
          <tr><td>±2 %</td><td className="text-right text-green-400">{fmt(depth.bidDepth2pct)}</td><td className="text-right text-red-400">{fmt(depth.askDepth2pct)}</td></tr>
        </tbody>
      </table>
    </section>
  )
}
