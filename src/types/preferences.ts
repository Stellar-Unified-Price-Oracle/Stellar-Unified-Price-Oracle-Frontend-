export type DashboardDensity = 'comfortable' | 'compact';

export type ExplanationReappearPolicy = 'always' | 'session' | 'never';

export interface Preferences {
  theme: 'light' | 'dark' | 'system';
  language: string;
  notifications: boolean;
  emailDigest: boolean;
  explanationReappearPolicy: ExplanationReappearPolicy;
  density: DashboardDensity;
}

export const DEFAULT_PREFERENCES: Preferences = {
  theme: 'system',
  language: 'en',
  notifications: true,
  emailDigest: false,
  explanationReappearPolicy: 'session',
  density: 'comfortable',
};

export type PortablePreferences = Preferences;

export const PREFERENCES_SCHEMA_VERSION = 2;

export interface StoredPreferences extends Partial<Preferences> {
  schemaVersion?: number;
}

/**
 * Migrates stored/imported preferences to the current schema, filling in
 * defaults for fields added after the stored payload was written.
 */
export function migratePreferences(stored: StoredPreferences | null | undefined): Preferences {
  const source = stored ?? {};
  return {
    ...DEFAULT_PREFERENCES,
    ...source,
    explanationReappearPolicy:
      source.explanationReappearPolicy ?? DEFAULT_PREFERENCES.explanationReappearPolicy,
    density: source.density ?? DEFAULT_PREFERENCES.density,
  };
}
