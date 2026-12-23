export interface SourcePrice {
  source: string;
  price: number;
}

export interface DivergenceResult {
  maxPairwiseDivergencePct: number;
  pair: [SourcePrice, SourcePrice] | null;
}

/**
 * Computes the maximum pairwise divergence (in percent) across a set of
 * source prices. Divergence between two sources is expressed relative to the
 * lower of the two prices, so a 100 -> 110 move is 10% divergence.
 */
export function maxPairwiseDivergence(sources: SourcePrice[]): DivergenceResult {
  const valid = sources.filter(
    (s) => Number.isFinite(s.price) && s.price > 0,
  );

  if (valid.length < 2) {
    return { maxPairwiseDivergencePct: 0, pair: null };
  }

  let maxPct = 0;
  let pair: [SourcePrice, SourcePrice] | null = null;

  for (let i = 0; i < valid.length; i++) {
    for (let j = i + 1; j < valid.length; j++) {
      const a = valid[i];
      const b = valid[j];
      const low = Math.min(a.price, b.price);
      const high = Math.max(a.price, b.price);
      const pct = ((high - low) / low) * 100;
      if (pct > maxPct) {
        maxPct = pct;
        pair = [a, b];
      }
    }
  }

  return { maxPairwiseDivergencePct: maxPct, pair };
}

export interface DivergenceAlertCondition {
  type: "divergence";
  /** Threshold in percent, e.g. 5 means 5%. */
  thresholdPct: number;
  /** Duration in minutes the condition must hold before firing. */
  durationMinutes: number;
}

export interface DivergenceSample {
  timestamp: number;
  sources: SourcePrice[];
}

/**
 * Evaluates a divergence alert condition against a time-ordered series of
 * samples. Returns true when the max pairwise divergence has exceeded the
 * threshold continuously for at least `durationMinutes`.
 */
export function evaluateDivergenceAlert(
  condition: DivergenceAlertCondition,
  samples: DivergenceSample[],
): boolean {
  if (samples.length === 0) return false;

  const ordered = [...samples].sort((a, b) => a.timestamp - b.timestamp);
  const windowMs = condition.durationMinutes * 60 * 1000;
  const latest = ordered[ordered.length - 1];

  // Walk backwards from the latest sample while the threshold is exceeded.
  let breachStart: number | null = null;
  for (let i = ordered.length - 1; i >= 0; i--) {
    const { maxPairwiseDivergencePct } = maxPairwiseDivergence(
      ordered[i].sources,
    );
    if (maxPairwiseDivergencePct > condition.thresholdPct) {
      breachStart = ordered[i].timestamp;
    } else {
      break;
    }
  }

  if (breachStart === null) return false;
  return latest.timestamp - breachStart >= windowMs;
}
