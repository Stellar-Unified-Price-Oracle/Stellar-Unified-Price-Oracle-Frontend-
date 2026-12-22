import type {
  Dispute,
  SourceReputationScore,
  TreasurySummary,
} from '../api/schemas';

export const mockSourceReputations: SourceReputationScore[] = [
  {
    source: 'github',
    score: 92,
    decayedScore: 88,
    lastUpdated: '2024-01-15T00:00:00.000Z',
  },
  {
    source: 'twitter',
    score: 74,
    decayedScore: 70,
    lastUpdated: '2024-01-14T00:00:00.000Z',
  },
  {
    source: 'discord',
    score: 81,
    decayedScore: 79,
    lastUpdated: '2024-01-13T00:00:00.000Z',
  },
];

export const mockTreasury: TreasurySummary = {
  balance: 125000,
  currency: 'USD',
  inflows: 42000,
  outflows: 18500,
  lastUpdated: '2024-01-15T00:00:00.000Z',
};

export const mockDisputes: Dispute[] = [
  {
    id: 'dispute-1',
    title: 'Contribution attribution',
    status: 'open',
    openedBy: 'alice',
    createdAt: '2024-01-10T00:00:00.000Z',
  },
  {
    id: 'dispute-2',
    title: 'Payout calculation',
    status: 'resolved',
    openedBy: 'bob',
    createdAt: '2024-01-05T00:00:00.000Z',
  },
];
