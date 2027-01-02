import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import {
  WalletError,
  connectFreighter,
  getFreighterNetwork,
  isFreighterAllowed,
  signTransactionWithFreighter,
} from './freighterClient'
import { assertWalletOnAppNetwork } from './networkGuard'
import { TxReviewDialog } from './TxReviewDialog'
import {
  attachSorobanSimulation,
  reviewTransaction,
  TxReviewError,
  type ReviewOptions,
  type TxSummary,
} from './txReview'
import { fetchNativeBalance } from './horizon'
import type { WalletContextValue, WalletErrorCode, WalletState } from './types'
import {
  SESSION_STORAGE_KEYS,
  readSessionRaw,
  writeSessionRaw,
  removeSession,
} from '../utils/storage'

const INITIAL_STATE: WalletState = {
  status: 'disconnected',
  address: null,
  network: null,
  networkPassphrase: null,
  balance: null,
  balanceLoading: false,
  error: null,
  errorCode: null,
}

const WalletContext = createContext<WalletContextValue | null>(null)

export function WalletProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<WalletState>(INITIAL_STATE)
  const [pendingReview, setPendingReview] = useState<{ summary: TxSummary; resolve: (ok: boolean) => void } | null>(null)
  // Avoids setting state after unmount if a connect/balance fetch is still in flight.
  const mountedRef = useRef(true)
  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
    }
  }, [])

  const loadBalance = useCallback(async (address: string, networkPassphrase: string) => {
    setState((prev) => ({ ...prev, balanceLoading: true }))
    try {
      const balance = await fetchNativeBalance(address, networkPassphrase)
      if (mountedRef.current) {
        setState((prev) => ({ ...prev, balance, balanceLoading: false }))
      }
    } catch {
      if (mountedRef.current) {
        setState((prev) => ({ ...prev, balance: null, balanceLoading: false }))
      }
    }
  }, [])

  const connect = useCallback(async () => {
    setState((prev) => ({ ...prev, status: 'connecting', error: null, errorCode: null }))
    try {
      const address = await connectFreighter()
      const { network, networkPassphrase } = await getFreighterNetwork()
      if (!mountedRef.current) return

      // Session-only: remembers that the user connected in this tab so a reload
      // can silently reconnect. Cleared when the tab closes — per storage policy
      // wallet connection state never goes to localStorage.
      writeSessionRaw(SESSION_STORAGE_KEYS.walletWasConnected, 'true')
      setState({
        status: 'connected',
        address,
        network,
        networkPassphrase,
        balance: null,
        balanceLoading: false,
        error: null,
        errorCode: null,
      })
      void loadBalance(address, networkPassphrase)
    } catch (err) {
      if (!mountedRef.current) return
      const code: WalletErrorCode = err instanceof WalletError ? err.code : 'unknown'
      const message = err instanceof Error ? err.message : 'Failed to connect wallet.'
      setState({ ...INITIAL_STATE, status: 'error', error: message, errorCode: code })
    }
  }, [loadBalance])

  const disconnect = useCallback(() => {
    removeSession(SESSION_STORAGE_KEYS.walletWasConnected)
    setState(INITIAL_STATE)
  }, [])

  const refreshBalance = useCallback(async () => {
    if (!state.address || !state.networkPassphrase) return
    await loadBalance(state.address, state.networkPassphrase)
  }, [state.address, state.networkPassphrase, loadBalance])

  const signTransaction = useCallback(
    async (transactionXdr: string, review?: ReviewOptions): Promise<string> => {
      if (!state.address || !state.networkPassphrase) {
        throw new WalletError('not-connected', 'Connect a wallet before signing a transaction.')
      }
      // Re-read the wallet's live network before EVERY signature (#632).
      const passphrase = await assertWalletOnAppNetwork()
      // Every signature goes through decode + allow-list + fee + intent checks, then explicit user approval (#631).
      let summary: TxSummary
      try {
        summary = reviewTransaction(transactionXdr, passphrase, review)
      } catch (e) {
        if (e instanceof TxReviewError) throw new WalletError('unknown', e.message)
        throw e
      }
      // Simulate Soroban transactions so CPU, memory and fee estimates are shown before signing (issue #1013).
      summary = await attachSorobanSimulation(summary, transactionXdr)
      const approved = await new Promise<boolean>((resolve) => setPendingReview({ summary, resolve }))
      setPendingReview(null)
      if (!approved) throw new WalletError('review-rejected', 'Signing cancelled at the review step.')
      return signTransactionWithFreighter(transactionXdr, {
        address: state.address,
        networkPassphrase: passphrase,
      })
    },
    [state.address, state.networkPassphrase],
  )

  // On mount, silently restore a prior session if this site is still authorized
  // in Freighter — otherwise leave the user in the disconnected empty state.
  useEffect(() => {
    if (readSessionRaw(SESSION_STORAGE_KEYS.walletWasConnected) !== 'true') return
    let cancelled = false
    void (async () => {
      const allowed = await isFreighterAllowed().catch(() => false)
      if (cancelled || !allowed) return
      await connect()
    })()
    return () => {
      cancelled = true
    }
    // Runs once on mount; `connect` is stable across the component's lifetime.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <WalletContext.Provider value={{ ...state, connect, disconnect, refreshBalance, signTransaction }}>
      {children}
      {pendingReview && (
        <TxReviewDialog
          summary={pendingReview.summary}
          onApprove={() => pendingReview.resolve(true)}
          onReject={() => pendingReview.resolve(false)}
        />
      )}
    </WalletContext.Provider>
  )
}

export function useWallet(): WalletContextValue {
  const ctx = useContext(WalletContext)
  if (!ctx) throw new Error('useWallet must be used within a WalletProvider')
  return ctx
}
