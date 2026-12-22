import type { Preferences } from './types';

/**
 * Keys of the preferences object that are managed as independent slices.
 *
 * `density` is included here so the density preference can be persisted and
 * migrated alongside the other preference slices.
 */
export type PreferenceSliceKey = keyof Preferences | 'density';

export type PreferenceSliceMap = {
  [K in PreferenceSliceKey]: K extends keyof Preferences ? Preferences[K] : unknown;
};

export interface PreferenceSliceDefinition<K extends PreferenceSliceKey = PreferenceSliceKey> {
  key: K;
  defaultValue: PreferenceSliceMap[K];
  migrate?: (value: unknown) => PreferenceSliceMap[K];
}

export const PREFERENCE_SLICE_KEYS: readonly PreferenceSliceKey[] = [
  'theme',
  'locale',
  'density',
  'explanationReappearPolicy',
] as const;

export function isPreferenceSliceKey(value: string): value is PreferenceSliceKey {
  return (PREFERENCE_SLICE_KEYS as readonly string[]).includes(value);
}
