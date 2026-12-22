import { z } from 'zod';
import {
  OperatorDisclosureSchema,
  GovernanceEventSchema,
  SourceReputationScoreSchema,
  TreasurySchema,
  DisputeSchema,
} from './schemas';

// NOTE: This file previously imported OperatorDisclosureSchema from './schemas'
// but the schema was missing. It is now restored in ./schemas.

export type OperatorDisclosure = z.infer<typeof OperatorDisclosureSchema>;
export type GovernanceEvent = z.infer<typeof GovernanceEventSchema>;
export type SourceReputationScore = z.infer<typeof SourceReputationScoreSchema>;
export type Treasury = z.infer<typeof TreasurySchema>;
export type Dispute = z.infer<typeof DisputeSchema>;

export async function fetchOperatorDisclosures(): Promise<OperatorDisclosure[]> {
  const res = await fetch('/api/governance/operator-disclosures');
  if (!res.ok) {
    throw new Error(`Failed to fetch operator disclosures: ${res.status}`);
  }
  const data = await res.json();
  return z.array(OperatorDisclosureSchema).parse(data);
}

export async function fetchGovernanceEvents(): Promise<GovernanceEvent[]> {
  const res = await fetch('/api/governance/events');
  if (!res.ok) {
    throw new Error(`Failed to fetch governance events: ${res.status}`);
  }
  const data = await res.json();
  return z.array(GovernanceEventSchema).parse(data);
}

export async function fetchSourceReputations(): Promise<SourceReputationScore[]> {
  const res = await fetch('/api/governance/source-reputations');
  if (!res.ok) {
    throw new Error(`Failed to fetch source reputations: ${res.status}`);
  }
  const data = await res.json();
  return z.array(SourceReputationScoreSchema).parse(data);
}

export async function fetchTreasury(): Promise<Treasury> {
  const res = await fetch('/api/governance/treasury');
  if (!res.ok) {
    throw new Error(`Failed to fetch treasury: ${res.status}`);
  }
  const data = await res.json();
  return TreasurySchema.parse(data);
}

export async function fetchDisputes(): Promise<Dispute[]> {
  const res = await fetch('/api/governance/disputes');
  if (!res.ok) {
    throw new Error(`Failed to fetch disputes: ${res.status}`);
  }
  const data = await res.json();
  return z.array(DisputeSchema).parse(data);
}
