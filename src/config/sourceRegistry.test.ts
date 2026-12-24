import { describe, expect, it } from 'vitest'
import { SOURCE_COLORS } from '../utils/sourceColors'
import { KNOWN_SOURCES as FILTER_SOURCES } from '../components/FilterPanel'
import { KNOWN_SOURCES as COVERAGE_SOURCES } from '../utils/dataQualityScore'
import { KNOWN_SOURCES as HEALTH_SOURCES } from '../utils/sourceHealth'
import { SOURCE_NAMES, SOURCE_REGISTRY } from './sourceRegistry'

describe('source registry', () => {
  it('defines complete metadata for every registered source', () => {
    for (const source of SOURCE_NAMES) {
      const metadata = SOURCE_REGISTRY[source]
      expect(metadata.label).toBeTruthy()
      expect(metadata.badgeColor).toBeTruthy()
      expect(metadata.cardColor).toBeTruthy()
      expect(metadata.healthDotColor).toBeTruthy()
    }
  })

  it('drives health, source coverage, filters, and badge colors', () => {
    expect(HEALTH_SOURCES).toEqual(SOURCE_NAMES)
    expect(COVERAGE_SOURCES).toEqual(SOURCE_NAMES)
    expect(FILTER_SOURCES).toEqual(SOURCE_NAMES)
    expect(Object.keys(SOURCE_COLORS)).toEqual(SOURCE_NAMES)
    expect(SOURCE_NAMES).toContain('dia')
  })
})
