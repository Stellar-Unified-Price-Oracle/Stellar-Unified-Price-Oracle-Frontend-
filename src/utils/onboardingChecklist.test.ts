import { afterEach, describe, expect, it } from 'vitest'
import { writeJson, STORAGE_KEYS } from './storage'
import {
  DEFAULT_ONBOARDING_CHECKLIST,
  clearOnboardingChecklist,
  getOnboardingSteps,
  hasStoredAlert,
  hydrateOnboardingChecklist,
  isOnboardingComplete,
  markOnboardingStepDone,
  readOnboardingChecklist,
} from './onboardingChecklist'

afterEach(() => {
  localStorage.clear()
})

describe('onboardingChecklist', () => {
  it('reads defaults when nothing is stored', () => {
    clearOnboardingChecklist()
    expect(readOnboardingChecklist()).toEqual(DEFAULT_ONBOARDING_CHECKLIST)
  })

  it('falls back to defaults when stored data has the wrong shape', () => {
    localStorage.setItem('onboarding-checklist', JSON.stringify({ pinPair: 'yes' }))
    expect(readOnboardingChecklist()).toEqual(DEFAULT_ONBOARDING_CHECKLIST)
  })

  it('marks a step done and persists it', () => {
    const next = markOnboardingStepDone(DEFAULT_ONBOARDING_CHECKLIST, 'pin-pair')
    expect(next.pinPair).toBe(true)
    expect(readOnboardingChecklist().pinPair).toBe(true)
  })

  it('derives the pin and alert checkpoints from real stored actions', () => {
    writeJson(STORAGE_KEYS.pinnedPairs, [
      { assetPair: 'XLM/USD', price: 0.12, timestamp: 1, savedAt: 2 },
    ])
    localStorage.setItem('price-alerts', JSON.stringify([{ assetPair: 'XLM/USD' }]))

    const hydrated = hydrateOnboardingChecklist(DEFAULT_ONBOARDING_CHECKLIST)
    expect(hydrated.pinPair).toBe(true)
    expect(hydrated.createAlert).toBe(true)
    expect(readOnboardingChecklist().pinPair).toBe(true)
  })

  it('treats a corrupt alert payload as "no alert yet"', () => {
    localStorage.setItem('price-alerts', '{not json')
    expect(hasStoredAlert()).toBe(false)
  })

  it('is complete exactly when every checkpoint is done', () => {
    expect(isOnboardingComplete(DEFAULT_ONBOARDING_CHECKLIST)).toBe(false)
    const done = {
      ...DEFAULT_ONBOARDING_CHECKLIST,
      pinPair: true,
      createAlert: true,
      tryExport: true,
      openApiDocs: true,
    }
    expect(isOnboardingComplete(done)).toBe(true)
    expect(getOnboardingSteps(done).every((step) => step.done)).toBe(true)
  })
})
