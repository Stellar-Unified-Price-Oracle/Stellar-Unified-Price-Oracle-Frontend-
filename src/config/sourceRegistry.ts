export interface OracleSourceMetadata {
  label: string
  badgeColor: string
  cardColor: string
  healthDotColor: string
}

export const SOURCE_REGISTRY = {
  chainlink: {
    label: 'Chainlink',
    badgeColor: 'bg-blue-500/20 text-blue-400 border-blue-500/30',
    cardColor: 'bg-blue-500/20 text-blue-300 border-blue-500/30',
    healthDotColor: 'bg-blue-500',
  },
  redstone: {
    label: 'Redstone',
    badgeColor: 'bg-red-500/20 text-red-400 border-red-500/30',
    cardColor: 'bg-red-500/20 text-red-300 border-red-500/30',
    healthDotColor: 'bg-red-500',
  },
  band: {
    label: 'Band',
    badgeColor: 'bg-purple-500/20 text-purple-400 border-purple-500/30',
    cardColor: 'bg-purple-500/20 text-purple-300 border-purple-500/30',
    healthDotColor: 'bg-purple-500',
  },
  reflector: {
    label: 'Reflector',
    badgeColor: 'bg-cyan-500/20 text-cyan-400 border-cyan-500/30',
    cardColor: 'bg-cyan-500/20 text-cyan-300 border-cyan-500/30',
    healthDotColor: 'bg-cyan-500',
  },
  dia: {
    label: 'DIA',
    badgeColor: 'bg-amber-500/20 text-amber-400 border-amber-500/30',
    cardColor: 'bg-amber-500/20 text-amber-300 border-amber-500/30',
    healthDotColor: 'bg-amber-500',
  },
} as const satisfies Record<string, OracleSourceMetadata>

export type SourceName = keyof typeof SOURCE_REGISTRY

export const SOURCE_NAMES = Object.freeze(Object.keys(SOURCE_REGISTRY) as SourceName[])
