import React, { useMemo, useState } from 'react';

export interface PriceSource {
  id: string;
  name: string;
  price: number;
  weight: number;
}

export interface PriceDetailProps {
  officialPrice: number;
  sources: PriceSource[];
  /**
   * Aggregation function shared with the official consensus calculation.
   * Given the same weights it must produce the same value as the official price.
   */
  aggregate: (sources: PriceSource[]) => number;
}

/**
 * PriceDetail shows the official consensus price and a clearly-labelled
 * client-side "what-if" simulation that lets integrators adjust per-source
 * weights without ever replacing the official value.
 */
export default function PriceDetail({
  officialPrice,
  sources,
  aggregate,
}: PriceDetailProps) {
  const [weights, setWeights] = useState<Record<string, number>>(() =>
    sources.reduce<Record<string, number>>((acc, source) => {
      acc[source.id] = source.weight;
      return acc;
    }, {}),
  );

  const whatIfPrice = useMemo(() => {
    const weightedSources = sources.map((source) => ({
      ...source,
      weight: weights[source.id] ?? source.weight,
    }));
    return aggregate(weightedSources);
  }, [sources, weights, aggregate]);

  const divergence = whatIfPrice - officialPrice;
  const divergencePercent =
    officialPrice !== 0 ? (divergence / officialPrice) * 100 : 0;

  const handleWeightChange = (id: string, value: number) => {
    setWeights((prev) => ({ ...prev, [id]: value }));
  };

  const resetWeights = () => {
    setWeights(
      sources.reduce<Record<string, number>>((acc, source) => {
        acc[source.id] = source.weight;
        return acc;
      }, {}),
    );
  };

  return (
    <div className="price-detail">
      <div className="price-detail__official">
        <span className="price-detail__label">Official price</span>
        <span className="price-detail__value">{officialPrice}</span>
      </div>

      <section
        className="price-detail__what-if"
        aria-label="What-if consensus simulation"
      >
        <header className="price-detail__what-if-header">
          <h3>What-if simulation</h3>
          <p className="price-detail__simulation-note">
            Simulation only — adjust source weights to preview how the
            consensus would change. The official price is not affected.
          </p>
        </header>

        <ul className="price-detail__sources">
          {sources.map((source) => {
            const weight = weights[source.id] ?? source.weight;
            return (
              <li key={source.id} className="price-detail__source">
                <label htmlFor={`weight-${source.id}`}>
                  {source.name} (price: {source.price})
                </label>
                <input
                  id={`weight-${source.id}`}
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={weight}
                  onChange={(e) =>
                    handleWeightChange(source.id, Number(e.target.value))
                  }
                />
                <span className="price-detail__weight-value">
                  {weight.toFixed(2)}
                </span>
              </li>
            );
          })}
        </ul>

        <div className="price-detail__what-if-result">
          <span className="price-detail__label">Simulated what-if price</span>
          <span className="price-detail__value">{whatIfPrice}</span>
        </div>

        <div className="price-detail__divergence">
          <span className="price-detail__label">Divergence from official</span>
          <span className="price-detail__value">
            {divergence >= 0 ? '+' : ''}
            {divergence} ({divergencePercent >= 0 ? '+' : ''}
            {divergencePercent.toFixed(2)}%)
          </span>
        </div>

        <button type="button" onClick={resetWeights}>
          Reset weights
        </button>
      </section>
    </div>
  );
}
