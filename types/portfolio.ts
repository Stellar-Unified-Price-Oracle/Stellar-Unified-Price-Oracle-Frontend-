export interface PortfolioHolding {
  assetId: string;
  symbol: string;
  name?: string;
  quantity: number;
  price?: number | null;
  value?: number | null;
  weight?: number;
}

export interface PortfolioValuation {
  totalValue: number;
  currency?: string;
  holdings: PortfolioHolding[];
  complete: boolean;
  missingPrices?: string[];
  updatedAt?: string;
}
