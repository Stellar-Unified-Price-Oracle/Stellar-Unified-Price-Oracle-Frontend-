export interface SourceWeight {
  source: string;
  weight: number;
}

export interface WeightedSource {
  source: string;
  value: number;
  weight?: number;
}

export interface WhatIfResult {
  value: number;
  divergence: number;
  divergencePercent: number;
  weights: SourceWeight[];
}

/**
 * Aggregate source values into a single consensus value using weighted average.
 * Sources with non-positive weights are ignored. If no weights are provided,
 * all sources are weighted equally.
 */
export function aggregateConsensus(sources: WeightedSource[]): number {
  const usable = sources.filter(
    (s) => Number.isFinite(s.value) && (s.weight === undefined || s.weight > 0),
  );
  if (usable.length === 0) {
    return 0;
  }

  let weightedSum = 0;
  let totalWeight = 0;
  for (const source of usable) {
    const weight = source.weight === undefined ? 1 : source.weight;
    weightedSum += source.value * weight;
    totalWeight += weight;
  }

  if (totalWeight <= 0) {
    return 0;
  }

  return weightedSum / totalWeight;
}

/**
 * Compute a client-side what-if consensus given per-source weights.
 * The official value is passed in only to compute divergence; it is never
 * modified or replaced by this function.
 */
export function computeWhatIfConsensus(
  sources: WeightedSource[],
  officialValue: number,
): WhatIfResult {
  const weights: SourceWeight[] = sources.map((s) => ({
    source: s.source,
    weight: s.weight === undefined ? 1 : s.weight,
  }));

  const value = aggregateConsensus(sources);
  const divergence = value - officialValue;
  const divergencePercent =
    officialValue === 0 ? 0 : (divergence / officialValue) * 100;

  return { value, divergence, divergencePercent, weights };
}
