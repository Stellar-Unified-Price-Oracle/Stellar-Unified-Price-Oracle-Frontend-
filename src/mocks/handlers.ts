import { http, HttpResponse } from 'msw';

const API_BASE = '/api';

export const handlers = [
  http.get(`${API_BASE}/governance/operator-disclosures`, () => {
    return HttpResponse.json([
      {
        id: 'disc-1',
        operatorId: 'op-1',
        operatorName: 'Example Operator',
        disclosureType: 'ownership',
        status: 'published',
        publishedAt: '2024-01-15T00:00:00.000Z',
        summary: 'Operator ownership disclosure',
      },
    ]);
  }),

  http.get(`${API_BASE}/governance/events`, () => {
    return HttpResponse.json([
      {
        id: 'evt-1',
        type: 'proposal_created',
        title: 'Governance proposal created',
        description: 'A new governance proposal was created',
        timestamp: '2024-01-15T00:00:00.000Z',
        actor: 'op-1',
      },
    ]);
  }),
];
