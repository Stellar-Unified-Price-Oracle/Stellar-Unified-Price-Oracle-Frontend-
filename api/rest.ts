import { z } from 'zod';
import {
  OperatorDisclosureSchema,
  GovernanceEventSchema,
} from './schemas';

// NOTE: This file previously imported OperatorDisclosureSchema from './schemas'
// but the schema was missing. It is now restored in ./schemas.

export type OperatorDisclosure = z.infer<typeof OperatorDisclosureSchema>;
export type GovernanceEvent = z.infer<typeof GovernanceEventSchema>;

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
