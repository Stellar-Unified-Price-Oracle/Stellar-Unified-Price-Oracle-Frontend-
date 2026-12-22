/**
 * Import portfolio holdings from the connected wallet (#1192).
 *
 * Reads account balances from Horizon for the connected wallet address
 * (read-only, no signing). Maps balances to oracle-covered pairs and
 * returns a list of holdings and a list of unsupported assets.
 *
 * Usage:
 *   const { holdings, unsupported, loading } = useWalletHoldings()
 */
import { useState, useEffect } from 'react'
import { usePriceContext } from '../context/PriceContext'
import { useWallet } from '../wallet/WalletContext'

export interface WalletHolding {
  assetCode: string
  balance: number
  /** Oracle pair this maps to, e.g. "XLM/USD". Null if not oracle-covered. */
  oraclePair: string | null
}

interface HorizonBalance {
  asset_type: string
  asset_code?: string
  balance: string
}

export function useWalletHoldings() {
  const { publicKey } = useWallet()
  const { prices } = usePriceContext()
  const [holdings, setHoldings] = useState<WalletHolding[]>([])
  const [unsupported, setUnsupported] = useState<WalletHolding[]>([])
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (!publicKey) { setHoldings([]); setUnsupported([]); return }
    setLoading(true)
    fetch(`https://horizon.stellar.org/accounts/${publicKey}`)
      .then((r) => r.json())
      .then((data: { balances?: HorizonBalance[] }) => {
        const balances = data.balances ?? []
        const oracleBases = new Set(
          Object.keys(prices ?? {}).map((p) => p.split('/')[0].split('-')[0])
        )
        const h: WalletHolding[] = []
        const u: WalletHolding[] = []
        for (const b of balances) {
          const code = b.asset_type === 'native' ? 'XLM' : (b.asset_code ?? '')
          const balance = parseFloat(b.balance)
          const oraclePair = oracleBases.has(code)
            ? Object.keys(prices ?? {}).find((p) => p.startsWith(code + '/') || p.startsWith(code + '-')) ?? null
            : null
          const entry: WalletHolding = { assetCode: code, balance, oraclePair };
          (oraclePair ? h : u).push(entry)
        }
        setHoldings(h)
        setUnsupported(u)
      })
      .catch(() => { /* silent: wallet may not exist on testnet yet */ })
      .finally(() => setLoading(false))
  }, [publicKey, prices])

  return { holdings, unsupported, loading }
}
