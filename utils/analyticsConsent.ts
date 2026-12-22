import { STORAGE_KEYS } from './storage';

export type AnalyticsConsent = 'granted' | 'denied' | 'unset';

const LEGACY_UNDEFINED_KEY = 'undefined';
const MIGRATION_FLAG_KEY = 'supo:analytics-consent-migrated';

function safeGet(key: string): string | null {
  try {
    return typeof localStorage !== 'undefined' ? localStorage.getItem(key) : null;
  } catch {
    return null;
  }
}

function safeSet(key: string, value: string): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(key, value);
    }
  } catch {
    // ignore storage failures (private mode, quota, etc.)
  }
}

function safeRemove(key: string): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(key);
    }
  } catch {
    // ignore storage failures
  }
}

/**
 * One-time migration: older builds wrote consent to the literal key
 * "undefined" because STORAGE_KEYS.analyticsConsent was not registered.
 * Move any such value to the correct key and remove the legacy entry.
 */
export function migrateLegacyAnalyticsConsent(): void {
  if (safeGet(MIGRATION_FLAG_KEY) === '1') {
    return;
  }

  const legacyValue = safeGet(LEGACY_UNDEFINED_KEY);
  if (legacyValue !== null) {
    const current = safeGet(STORAGE_KEYS.analyticsConsent);
    if (current === null) {
      safeSet(STORAGE_KEYS.analyticsConsent, legacyValue);
    }
    safeRemove(LEGACY_UNDEFINED_KEY);
  }

  safeSet(MIGRATION_FLAG_KEY, '1');
}

export function getAnalyticsConsent(): AnalyticsConsent {
  migrateLegacyAnalyticsConsent();
  const value = safeGet(STORAGE_KEYS.analyticsConsent);
  if (value === 'granted' || value === 'denied') {
    return value;
  }
  return 'unset';
}

export function setAnalyticsConsent(consent: Exclude<AnalyticsConsent, 'unset'>): void {
  migrateLegacyAnalyticsConsent();
  safeSet(STORAGE_KEYS.analyticsConsent, consent);
}

export function clearAnalyticsConsent(): void {
  safeRemove(STORAGE_KEYS.analyticsConsent);
  safeRemove(LEGACY_UNDEFINED_KEY);
}

export function hasAnalyticsConsent(): boolean {
  return getAnalyticsConsent() === 'granted';
}
