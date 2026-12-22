import type { PortfolioValuation } from '../types';

/**
 * Normalize a raw valuation payload from the `portfolio/` endpoint into the
 * `PortfolioValuation` shape consumed by `pages/Portfolio.tsx`.
 *
 * The backend may return holdings under `holdings` or `positions`, and may
 * signal incomplete pricing via `complete` or `pricingComplete`. This helper
 * guarantees both fields exist on the returned object so the page can render
 * the holdings table and the incomplete-pricing notice reliably.
 */
export function normalizePortfolioValuation(
  raw: Partial<PortfolioValuation> & {
    positions?: PortfolioValuation['holdings'];
    pricingComplete?: boolean;
  },
): PortfolioValuation {
  const holdings = raw.holdings ?? raw.positions ?? [];
  const complete =
    typeof raw.complete === 'boolean'
      ? raw.complete
      : typeof raw.pricingComplete === 'boolean'
        ? raw.pricingComplete
        : true;

  return {
    ...(raw as PortfolioValuation),
    holdings,
    complete,
  };
}
