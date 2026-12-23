/**
 * Getting-started checklist progress (#1022, finished in #1150).
 *
 * Steps tick off from real user actions rather than self-reported checkboxes:
 * "pin a pair" derives from the pinned-pair snapshots the app already keeps,
 * and "create an alert" derives from the persisted alert list. The remaining
 * checkpoints (export, API docs) are marked at the call sites where those
 * actions happen. Everything routes through `utils/storage.ts`.
 */

import { readJson, readRaw, remove, writeJson, STORAGE_KEYS } from './storage'
import { loadPinnedPairs } from './pinnedPairs'

export type OnboardingStepId = 'pin-pair' | 'create-alert' | 'try-export' | 'open-api-docs'

export interface OnboardingChecklistState {
  pinPair: boolean
  createAlert: boolean
  tryExport: boolean
  openApiDocs: boolean
  dismissed: boolean
}

export interface OnboardingChecklistStep {
  id: OnboardingStepId
  title: string
  detail: string
  done: boolean
}

export const DEFAULT_ONBOARDING_CHECKLIST: OnboardingChecklistState = {
  pinPair: false,
  createAlert: false,
  tryExport: false,
  openApiDocs: false,
  dismissed: false,
}

const STEP_IDS: OnboardingStepId[] = ['pin-pair', 'create-alert', 'try-export', 'open-api-docs']

function isChecklistState(value: unknown): value is OnboardingChecklistState {
  if (typeof value !== 'object' || value === null) return false
  const candidate = value as Record<string, unknown>
  return (
    typeof candidate.pinPair === 'boolean' &&
    typeof candidate.createAlert === 'boolean' &&
    typeof candidate.tryExport === 'boolean' &&
    typeof candidate.openApiDocs === 'boolean' &&
    typeof candidate.dismissed === 'boolean'
  )
}

/** Reads stored progress. Absent or corrupt data yields a fresh checklist. */
export function readOnboardingChecklist(): OnboardingChecklistState {
  return readJson(STORAGE_KEYS.onboardingChecklist, DEFAULT_ONBOARDING_CHECKLIST, isChecklistState)
}

/** Persists progress. Returns `false` when storage is unavailable. */
export function saveOnboardingChecklist(state: OnboardingChecklistState): boolean {
  return writeJson(STORAGE_KEYS.onboardingChecklist, state)
}

/** Marks one checkpoint done and persists the result. */
export function markOnboardingStepDone(
  state: OnboardingChecklistState,
  step: OnboardingStepId,
): OnboardingChecklistState {
  const next: OnboardingChecklistState = { ...state, [stepIdToFlag(step)]: true }
  saveOnboardingChecklist(next)
  return next
}

/** Maps a checklist step id to the progress flag it sets. */
export function stepIdToFlag(step: OnboardingStepId): keyof OnboardingChecklistState {
  switch (step) {
    case 'pin-pair':
      return 'pinPair'
    case 'create-alert':
      return 'createAlert'
    case 'try-export':
      return 'tryExport'
    case 'open-api-docs':
      return 'openApiDocs'
  }
}

/** True when the persisted alert list holds at least one rule. */
export function hasStoredAlert(): boolean {
  const raw = readRaw(STORAGE_KEYS.alerts)
  if (raw === null) return false
  try {
    const parsed: unknown = JSON.parse(raw)
    return Array.isArray(parsed) && parsed.length > 0
  } catch {
    return false
  }
}

/**
 * Overlays action-derived checkpoints onto stored progress, so steps tick off
 * from what the user actually did (pins, alerts) even when they happened on
 * another route and never touched the checklist itself.
 */
export function hydrateOnboardingChecklist(
  state: OnboardingChecklistState = readOnboardingChecklist(),
): OnboardingChecklistState {
  const next: OnboardingChecklistState = {
    ...state,
    pinPair: state.pinPair || loadPinnedPairs().length > 0,
    createAlert: state.createAlert || hasStoredAlert(),
  }
  if (next !== state) saveOnboardingChecklist(next)
  return next
}

/** Ordered checklist rows with completion derived from progress. */
export function getOnboardingSteps(state: OnboardingChecklistState): OnboardingChecklistStep[] {
  const done: Record<OnboardingStepId, boolean> = {
    'pin-pair': state.pinPair,
    'create-alert': state.createAlert,
    'try-export': state.tryExport,
    'open-api-docs': state.openApiDocs,
  }
  const copy: Record<OnboardingStepId, Omit<OnboardingChecklistStep, 'id' | 'done'>> = {
    'pin-pair': {
      title: 'Pin a pair',
      detail: 'Pin any pair on its detail page to keep its last price available offline.',
    },
    'create-alert': {
      title: 'Create an alert',
      detail: 'Set a threshold on a price card so the market can come to you.',
    },
    'try-export': {
      title: 'Try an export',
      detail: 'Download the current market summary as CSV or JSON.',
    },
    'open-api-docs': {
      title: 'Open the API docs',
      detail: 'Skim the endpoint and SDK snippets to pull prices yourself.',
    },
  }
  return STEP_IDS.map((id) => ({ id, ...copy[id], done: done[id] }))
}

/** The checklist stops showing once every checkpoint is done. */
export function isOnboardingComplete(state: OnboardingChecklistState): boolean {
  return state.pinPair && state.createAlert && state.tryExport && state.openApiDocs
}

/** Clears stored progress (used by tests and by `clearAllData` consumers). */
export function clearOnboardingChecklist(): void {
  remove(STORAGE_KEYS.onboardingChecklist)
}
