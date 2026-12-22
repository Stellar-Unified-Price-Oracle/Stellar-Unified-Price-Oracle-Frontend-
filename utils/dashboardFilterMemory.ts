import { STORAGE_KEYS } from './storage';

export interface DashboardFilters {
  dateRange?: string;
  status?: string;
  category?: string;
  search?: string;
}

const LEGACY_UNDEFINED_KEY = 'undefined';

function getStorage(): Storage | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    // Storage may be unavailable (e.g. private mode / SSR).
  }
  return null;
}

/**
 * One-time migration for values that were previously written under the
 * literal `"undefined"` key because `STORAGE_KEYS.dashboardFilters` was not
 * registered. Moves the legacy value to the correct key and removes the
 * legacy entry so it is not migrated again.
 */
export function migrateLegacyDashboardFilters(): void {
  const storage = getStorage();
  if (!storage) return;

  try {
    const legacy = storage.getItem(LEGACY_UNDEFINED_KEY);
    if (legacy === null) return;

    const targetKey = STORAGE_KEYS.dashboardFilters;
    if (targetKey && storage.getItem(targetKey) === null) {
      storage.setItem(targetKey, legacy);
    }
    storage.removeItem(LEGACY_UNDEFINED_KEY);
  } catch {
    // Ignore storage errors during migration.
  }
}

export function loadDashboardFilters(): DashboardFilters | null {
  migrateLegacyDashboardFilters();

  const storage = getStorage();
  if (!storage) return null;

  try {
    const raw = storage.getItem(STORAGE_KEYS.dashboardFilters);
    if (!raw) return null;
    return JSON.parse(raw) as DashboardFilters;
  } catch {
    return null;
  }
}

export function saveDashboardFilters(filters: DashboardFilters): void {
  const storage = getStorage();
  if (!storage) return;

  try {
    storage.setItem(STORAGE_KEYS.dashboardFilters, JSON.stringify(filters));
  } catch {
    // Ignore storage errors.
  }
}

export function clearDashboardFilters(): void {
  const storage = getStorage();
  if (!storage) return;

  try {
    storage.removeItem(STORAGE_KEYS.dashboardFilters);
  } catch {
    // Ignore storage errors.
  }
}
