import { z } from 'zod';

export const OperatorDisclosureSchema = z.object({
  id: z.string(),
  operator: z.string(),
  disclosureType: z.string(),
  status: z.string(),
  submittedAt: z.string(),
  reviewedAt: z.string().nullable().optional(),
  notes: z.string().optional(),
});

export type OperatorDisclosure = z.infer<typeof OperatorDisclosureSchema>;

export const GovernanceEventSchema = z.object({
  id: z.string(),
  type: z.string(),
  actor: z.string(),
  timestamp: z.string(),
  description: z.string(),
  metadata: z.record(z.unknown()).optional(),
});

export type GovernanceEvent = z.infer<typeof GovernanceEventSchema>;

export const PriceDataSchema = z.object({
  id: z.string(),
  operator: z.string(),
  price: z.number(),
  currency: z.string(),
  timestamp: z.string(),
  qualityFlags: z.array(z.string()).optional(),
  sourceTickProvenanceUrl: z.string().optional(),
});

export type PriceData = z.infer<typeof PriceDataSchema>;
