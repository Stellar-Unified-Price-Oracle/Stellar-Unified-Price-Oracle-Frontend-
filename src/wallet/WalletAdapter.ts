/**
 * Wallet adapter interface for Stellar Wallets Kit support (#1193).
 *
 * Wraps wallet access behind a common interface so the app can support
 * Freighter, xBull, Albedo, Lobstr and others without coupling to any single
 * SDK. The existing WalletContext keeps Freighter as the default; additional
 * adapters can be registered here and lazy-loaded.
 *
 * This file defines the interface and the Freighter adapter.
 * Other adapters are added as separate files and registered via
 * `registerWalletAdapter()` so they stay out of the entry chunk.
 */

export interface WalletAdapter {
  /** Display name shown in the wallet picker. */
  name: string
  /** Returns the user's public key, or null if not connected. */
  getPublicKey(): Promise<string | null>
  /** Signs a transaction XDR and returns the signed XDR. */
  signTransaction(xdr: string, opts?: { networkPassphrase?: string }): Promise<string>
  /** Whether this wallet is available in the current browser. */
  isAvailable(): boolean
}

const registry = new Map<string, WalletAdapter>()

export function registerWalletAdapter(adapter: WalletAdapter): void {
  registry.set(adapter.name, adapter)
}

export function getWalletAdapter(name: string): WalletAdapter | undefined {
  return registry.get(name)
}

export function listWalletAdapters(): WalletAdapter[] {
  return Array.from(registry.values())
}

/**
 * Freighter adapter (default). Uses the globally injected window.freighter
 * if present, so there is no hard import of the Freighter SDK here.
 */
export const FreighterAdapter: WalletAdapter = {
  name: 'Freighter',
  isAvailable() {
    return typeof window !== 'undefined' && 'freighter' in window
  },
  async getPublicKey() {
    if (!this.isAvailable()) return null
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      return await (window as any).freighter.getPublicKey()
    } catch {
      return null
    }
  },
  async signTransaction(xdr, opts) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return (window as any).freighter.signTransaction(xdr, opts)
  },
}

// Register Freighter as the default adapter on module load.
registerWalletAdapter(FreighterAdapter)
