import { useEffect, useState } from 'react'
import { ORACLE_NETWORKS, type OracleNetwork } from '../lib/contractRegistry'
import { getActiveNetwork } from '../lib/onChainClient'
import { isNetworkSwitchEnabled, onNetworkChange, setSelectedNetwork } from '../lib/networkRegistry'

/** Developer-only network selector (#633). Renders nothing unless the dev flag is on. */
export function NetworkSelector({ onChange }: { onChange?: (n: OracleNetwork) => void }) {
  const [value, setValue] = useState<OracleNetwork>(getActiveNetwork())
  // Keep the control in sync when the network is changed elsewhere (e.g. another tab).
  useEffect(() => onNetworkChange(setValue), [])
  if (!isNetworkSwitchEnabled()) return null
  return (
    <label className="flex items-center gap-1 text-xs text-gray-500 dark:text-gray-400">
      <span className="sr-only sm:not-sr-only">Network</span>
      <select
        aria-label="Network"
        value={value}
        onChange={(e) => {
          const n = e.target.value as OracleNetwork
          setValue(n)
          setSelectedNetwork(n)
          onChange?.(n)
        }}
        className="min-h-[44px] rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 px-2 text-sm text-gray-700 dark:text-gray-200"
      >
        {ORACLE_NETWORKS.map((n) => (
          <option key={n} value={n}>
            {n}
          </option>
        ))}
      </select>
    </label>
  )
}

/** Non-mainnet banner (#1161): warns that on-chain data is not production mainnet data. */
export function NonMainnetBanner({ network }: { network: OracleNetwork }) {
  if (network === 'mainnet') return null
  return (
    <div
      role="status"
      className="border-b border-amber-300 bg-amber-50 px-4 py-2 text-center text-xs font-medium text-amber-900 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-200"
    >
      You are viewing <strong>{network}</strong> data — not Stellar mainnet. On-chain prices and contracts are
      test values.
    </div>
  )
}
