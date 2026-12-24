// Governance domain fetchers now live in ./governance; re-exported here for
// backwards compatibility with existing consumers.
export {
  fetchOperatorDisclosures,
  fetchGovernanceEvents,
  fetchSourceReputations,
  fetchTreasury,
  fetchDisputes,
} from './governance';
export type {
  OperatorDisclosure,
  GovernanceEvent,
  SourceReputationScore,
  Treasury,
  Dispute,
} from './governance';
