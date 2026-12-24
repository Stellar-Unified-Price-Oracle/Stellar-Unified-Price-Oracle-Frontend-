import { SOURCE_REGISTRY } from '../config/sourceRegistry'

/** Badge color classes for known oracle sources, shared by PriceDetail and the price Proof tab. */
export const SOURCE_COLORS: Record<string, string> = Object.fromEntries(
  Object.entries(SOURCE_REGISTRY).map(([source, metadata]) => [source, metadata.badgeColor]),
)

/** Badge color classes for a confidence score, bucketed at >0.9 (high) and >0.8 (medium). */
export function getConfidenceColor(confidence: number): string {
  if (confidence > 0.9) {
    return 'bg-green-500/20 text-green-400 border-green-500/30'
  }
  if (confidence > 0.8) {
    return 'bg-yellow-500/20 text-yellow-400 border-yellow-500/30'
  }
  return 'bg-red-500/20 text-red-400 border-red-500/30'
}
