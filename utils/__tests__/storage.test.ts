import { describe, it, expect, beforeEach, vi } from 'vitest';
import { STORAGE_KEYS, clearAllData, migrateLegacyUndefinedKey } from '../storage';

describe('STORAGE_KEYS analyticsConsent and dashboardFilters', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it('registers analyticsConsent and dashboardFilters keys', () => {
    expect(STORAGE_KEYS.analyticsConsent).toBe('supo:analytics-consent');
    expect(STORAGE_KEYS.dashboardFilters).toBe('supo:dashboard-filters');
  });

  it('clearAllData removes analyticsConsent and dashboardFilters', () => {
    localStorage.setItem(STORAGE_KEYS.analyticsConsent, 'true');
    localStorage.setItem(STORAGE_KEYS.dashboardFilters, JSON.stringify({ status: 'open' }));

    clearAllData();

    expect(localStorage.getItem(STORAGE_KEYS.analyticsConsent)).toBeNull();
    expect(localStorage.getItem(STORAGE_KEYS.dashboardFilters)).toBeNull();
  });

  it('migrates a legacy value stored under the "undefined" key', () => {
    localStorage.setItem('undefined', 'true');

    migrateLegacyUndefinedKey();

    expect(localStorage.getItem(STORAGE_KEYS.analyticsConsent)).toBe('true');
    expect(localStorage.getItem('undefined')).toBeNull();
  });

  it('does not overwrite an existing analyticsConsent value during migration', () => {
    localStorage.setItem(STORAGE_KEYS.analyticsConsent, 'false');
    localStorage.setItem('undefined', 'true');

    migrateLegacyUndefinedKey();

    expect(localStorage.getItem(STORAGE_KEYS.analyticsConsent)).toBe('false');
    expect(localStorage.getItem('undefined')).toBeNull();
  });
});
