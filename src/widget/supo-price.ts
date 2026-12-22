/**
 * Embeddable price widget — `<supo-price pair="XLM-USD">` (#1198).
 *
 * A minimal Web Component that fetches the latest price from the public
 * REST API and renders it inside a shadow DOM. No framework dependency.
 * Include via a separate <script> tag pointing to the widget bundle.
 *
 * Usage on any HTML page:
 *   <script src="https://cdn.example.com/supo-price.js"></script>
 *   <supo-price pair="XLM-USD"></supo-price>
 *
 * CSP: the script needs connect-src for the API origin.
 * Caching: the fetch has Cache-Control: max-age=10 via the API; the
 *   component polls every 30 s to stay fresh.
 */

const API_BASE = 'https://api.stellar-price-oracle.example.com'
const POLL_INTERVAL_MS = 30_000

class SupoPrice extends HTMLElement {
  private _shadow: ShadowRoot
  private _timer: ReturnType<typeof setInterval> | null = null

  constructor() {
    super()
    this._shadow = this.attachShadow({ mode: 'open' })
  }

  connectedCallback() {
    this._render('Loading…')
    this._fetch()
    this._timer = setInterval(() => this._fetch(), POLL_INTERVAL_MS)
  }

  disconnectedCallback() {
    if (this._timer !== null) clearInterval(this._timer)
  }

  private async _fetch() {
    const pair = this.getAttribute('pair') ?? 'XLM-USD'
    try {
      const res = await fetch(`${API_BASE}/api/prices/${encodeURIComponent(pair)}`)
      if (!res.ok) throw new Error(`${res.status}`)
      const data = await res.json() as { price?: number; confidence?: number; timestamp?: number }
      const price = data.price
      if (typeof price !== 'number') throw new Error('no price')
      const freshness = data.timestamp ? Math.round((Date.now() - data.timestamp) / 1000) : null
      this._render(price.toLocaleString(undefined, { maximumFractionDigits: 6 }), freshness)
    } catch {
      this._render('—')
    }
  }

  private _render(priceText: string, freshnessSec: number | null = null) {
    const pair = this.getAttribute('pair') ?? 'XLM-USD'
    this._shadow.innerHTML = `
      <style>
        :host { display: inline-block; font-family: system-ui, sans-serif; }
        .wrap { display: inline-flex; align-items: baseline; gap: 4px; }
        .pair { font-size: 0.75em; color: #9ca3af; }
        .price { font-variant-numeric: tabular-nums; }
        .fresh { font-size: 0.65em; color: #6b7280; }
        .attr { font-size: 0.6em; color: #6b7280; }
      </style>
      <span class="wrap" aria-label="${pair} price: ${priceText}">
        <span class="pair">${pair}</span>
        <span class="price">${priceText}</span>
        ${freshnessSec !== null ? `<span class="fresh">(${freshnessSec}s ago)</span>` : ''}
      </span>
      <div class="attr">Stellar Unified Price Oracle</div>
    `
  }
}

customElements.define('supo-price', SupoPrice)
