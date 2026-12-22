import { z } from "zod";

export const explanationReappearPolicySchema = z.enum([
  "always",
  "once",
  "never",
]);

export type ExplanationReappearPolicy = z.infer<
  typeof explanationReappearPolicySchema
>;

export const densitySchema = z.enum(["comfortable", "compact", "spacious"]);

export type Density = z.infer<typeof densitySchema>;

export const preferencesSchema = z.object({
  theme: z.enum(["light", "dark", "system"]).default("system"),
  density: densitySchema.default("comfortable"),
  explanationReappearPolicy: explanationReappearPolicySchema.default("once"),
  reducedMotion: z.boolean().default(false),
  language: z.string().default("en"),
});

export type Preferences = z.infer<typeof preferencesSchema>;

export const DEFAULT_PREFERENCES: Preferences = preferencesSchema.parse({});

export const PREFERENCES_SCHEMA_VERSION = 2;

export const storedPreferencesSchema = preferencesSchema.extend({
  schemaVersion: z.number().int().default(PREFERENCES_SCHEMA_VERSION),
});

export type StoredPreferences = z.infer<typeof storedPreferencesSchema>;

export const portablePreferencesSchema = preferencesSchema;

export type PortablePreferences = z.infer<typeof portablePreferencesSchema>;

export function migratePreferences(raw: unknown): StoredPreferences {
  const input =
    raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const version =
    typeof input.schemaVersion === "number" ? input.schemaVersion : 1;

  const migrated: Record<string, unknown> = { ...input };

  if (version < 2) {
    if (migrated.explanationReappearPolicy === undefined) {
      migrated.explanationReappearPolicy =
        DEFAULT_PREFERENCES.explanationReappearPolicy;
    }
    if (migrated.density === undefined) {
      migrated.density = DEFAULT_PREFERENCES.density;
    }
  }

  migrated.schemaVersion = PREFERENCES_SCHEMA_VERSION;

  return storedPreferencesSchema.parse(migrated);
}

export function parsePreferences(raw: unknown): Preferences {
  return preferencesSchema.parse(raw);
}

export function exportPreferences(preferences: Preferences): string {
  return JSON.stringify(portablePreferencesSchema.parse(preferences));
}

export function importPreferences(serialized: string): Preferences {
  const parsed = JSON.parse(serialized) as unknown;
  return portablePreferencesSchema.parse(parsed);
}
