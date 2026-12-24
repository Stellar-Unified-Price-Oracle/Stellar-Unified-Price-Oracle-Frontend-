import { z } from 'zod'

/**
 * Strict Zod schema for {@link import('../types/price').PriceData}.
 * All fields are required. Extra properties are stripped.
 */
export const PriceDataSchema = z.object({
  assetPair: z.string().min(1),
  price: z.number().finite(),
  timestamp: z.number().int().min(0),
  confidence: z.number().min(0).max(1),
  sources: z.array(z.string().min(1)),
  pairMetadata: z
    .object({
      baseUnit: z.string().min(1).nullable(),
      quoteUnit: z.string().min(1).nullable(),
      priceScale: z.number().int().min(0).max(100).nullable(),
      feedSymbols: z
        .record(
          z.string().min(1),
          z.object({
            status: z.enum(['matched', 'renamed', 'unknown', 'missing']),
            canonicalSymbol: z.string().min(1).nullable(),
            observedSymbol: z.string().min(1).nullable(),
          }),
        )
        .optional(),
    })
    .optional(),
  sourcePrices: z.record(z.string().min(1), z.number().finite()).optional(),
  sourcePriceDecimals: z.record(z.string().min(1), z.number().int().min(0).max(100)).optional(),
})

/**
 * Strict Zod schema for {@link import('../types/price').PriceHistoryEntry}.
 * All fields are required. Extra properties are stripped.
 * `excludedSources` is optional — present only when the API includes exclusion metadata (#461).
 */
export const ExcludedSourceTickSchema = z.object({
  source: z.string().min(1),
  reportedPrice: z.number().finite(),
  reason: z.string(),
})

export const SourceTimestampSchema = z.object({
  source: z.string().min(1),
  timestamp: z.number().int().nonnegative(),
})

export const PriceHistoryEntrySchema = z.object({
  price: z.number().finite(),
  timestamp: z.number().int().min(0),
  confidence: z.number().min(0).max(1),
  sources: z.array(z.string().min(1)),
  excludedSources: z.array(ExcludedSourceTickSchema).optional(),
  sourceTimestamps: z.array(SourceTimestampSchema).optional(),
  volume: z.number().finite().nonnegative().optional(),
})

export const PriceHistoryResponseSchema = z.object({
  pair: z.string(),
  history: z.array(PriceHistoryEntrySchema),
})

export const BatchHistoryResponseSchema = z.array(PriceHistoryResponseSchema)

export const HealthSchema = z.object({
  status: z.string(),
  uptime: z.number(),
})

/** Per-source uptime windows for the public status page (#1159). */
export const SourceUptimeSchema = z.object({
  source: z.string().min(1),
  uptime24h: z.number().min(0).max(100),
  uptime7d: z.number().min(0).max(100),
  uptime30d: z.number().min(0).max(100),
  freshnessSeconds: z.number().min(0),
  healthy: z.boolean(),
})

export const StatusIncidentSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  status: z.enum(['investigating', 'identified', 'monitoring', 'resolved']),
  startedAt: z.string().min(1),
  resolvedAt: z.string().min(1).nullable().optional(),
})

export const StatusPageSchema = z.object({
  status: z.enum(['operational', 'degraded', 'outage']),
  generatedAt: z.string().min(1),
  sources: z.array(SourceUptimeSchema),
  lastIncident: StatusIncidentSchema.nullable(),
  websocket: z.object({
    connected: z.boolean(),
    latencyMs: z.number().min(0).nullable(),
    lastMessageAt: z.string().min(1).nullable(),
  }),
})

export type SourceUptime = z.infer<typeof SourceUptimeSchema>
export type StatusIncident = z.infer<typeof StatusIncidentSchema>
export type StatusPageData = z.infer<typeof StatusPageSchema>

/**
 * Strict Zod schema for {@link import('../types/onchain').OnChainPriceRecord}.
 * All fields are required. Extra properties are stripped.
 */
export const OnChainPriceRecordSchema = z.object({
  asset: z.string().min(1),
  network: z.enum(['mainnet', 'testnet', 'futurenet']),
  contractId: z.string().min(1),
  price: z.number().finite(),
  publishedAt: z.number().int().min(0),
  ledger: z.number().int().min(0),
})

// ── Compound condition / escalation schemas (#485, #487) ─────────────────────

const AlertConditionSchema = z.object({
  id: z.string(),
  field: z.enum(['price', 'percentageChange']),
  operator: z.enum(['gt', 'gte', 'lt', 'lte', 'eq']),
  value: z.number().finite(),
  window: z.enum(['5min', '15min', '1hr', '24hr']).optional(),
})

/** Recursive AND/OR condition group — a node is either a leaf condition or a nested group. */
const ConditionGroupSchema: z.ZodType<{
  id: string
  logic: 'AND' | 'OR'
  conditions: Array<z.infer<typeof AlertConditionSchema> | { id: string; logic: 'AND' | 'OR'; conditions: unknown[] }>
}> = z.lazy(() =>
  z.object({
    id: z.string(),
    logic: z.enum(['AND', 'OR']),
    conditions: z.array(z.union([AlertConditionSchema, ConditionGroupSchema])),
  }),
)

const NotificationChannelIdSchema = z.enum(['inApp', 'email', 'webPush', 'webhook', 'telegram', 'discord'])

const EscalationStepSchema = z.object({
  id: z.string(),
  channel: NotificationChannelIdSchema,
  delayMinutes: z.number().min(0),
})

const EscalationPolicySchema = z.object({
  enabled: z.boolean(),
  steps: z.array(EscalationStepSchema),
})

const EscalationRuntimeStateSchema = z.object({
  breachStartedAt: z.number(),
  firedStepIds: z.array(z.string()),
})

// Runtime retest state machine progress (#491) — see utils/retestDetector.ts.
const RetestPhaseSchema = z.enum(['idle', 'inBreach', 'exited'])
const RetestStateSchema = z.object({
  phase: RetestPhaseSchema,
  cycles: z.number().int().min(0),
  lastEventPrice: z.number(),
  lastEventAt: z.number(),
})

// ── Alert schema (localStorage deserialization) ──────────────────────────────

export const AlertSchema = z.object({
  id: z.string(),
  assetPair: z.string(),

  // Absolute threshold fields
  upperThreshold: z.number().nullable(),
  lowerThreshold: z.number().nullable(),

  // Alert type: one-time vs persistent (#312)
  triggerOnce: z.boolean(),
  notifyOnRecovery: z.boolean().default(false),
  breachActive: z.boolean().default(false),
  fireCount: z.number().int().min(0).default(0),

  // Percentage-based alert fields (#307)
  percentageMode: z.boolean().default(false),
  percentageThreshold: z.number().nullable().default(null),
  percentageWindow: z.enum(['5min', '15min', '1hr', '24hr']).nullable().default(null),
  percentageDirection: z.enum(['up', 'down', 'either']).nullable().default(null),
  percentageRelativeTo: z.enum(['open', 'previousClose', 'movingAverage']).nullable().default(null),
  percentageBaselinePrice: z.number().nullable().default(null),
  percentageBaselineTimestamp: z.number().nullable().default(null),

  // Snooze fields (#313)
  snoozedUntil: z.number().nullable().default(null),

  // Cooldown (#310) — minutes between re-fires of a persistent alert
  cooldownMinutes: z.number().min(0).default(5),

  // Compound conditions (#485) — absent on legacy records, filled in by
  // `migrateLegacyAlertConditions` the first time useAlerts loads them.
  conditionGroup: ConditionGroupSchema.nullable().default(null),

  // Escalation policy (#487)
  escalationPolicy: EscalationPolicySchema.nullable().default(null),
  escalationState: EscalationRuntimeStateSchema.nullable().default(null),

  // Per-alert channel routing (#492) — null/absent means "use global defaults".
  channels: z.array(NotificationChannelIdSchema).nullable().default(null),

  // Price-level retest detection (#491)
  retestMode: z.boolean().default(false),
  retestState: RetestStateSchema.nullable().default(null),

  // State fields
  active: z.boolean(),
  createdAt: z.number(),
  lastTriggeredAt: z.number().nullable(),
  expiresAt: z.number().nullable().default(null),
  reviewAt: z.number().nullable().default(null),
  archived: z.boolean().default(false),
})

export const AlertsArraySchema = z.array(AlertSchema)

// ── Alert history schema (localStorage deserialization, #309) ────────────────

export const AlertHistoryEntrySchema = z.object({
  id: z.string(),
  alertId: z.string(),
  assetPair: z.string(),
  triggeredAt: z
    .number()
    .finite()
    .refine((timestamp) => Number.isFinite(new Date(timestamp).getTime())),
  price: z.number(),
  triggerOnce: z.boolean(),
  percentageMode: z.boolean().default(false),
  upperThreshold: z.number().nullable().default(null),
  lowerThreshold: z.number().nullable().default(null),
  percentageThreshold: z.number().nullable().default(null),
  percentageWindow: z.enum(['5min', '15min', '1hr', '24hr']).nullable().default(null),
  percentageDirection: z.enum(['up', 'down', 'either']).nullable().default(null),
  evidence: z
    .object({
      timestamp: z.number().int().min(0),
      confidence: z.number().min(0).max(1),
      sources: z.array(z.string().min(1)),
      sourcePrices: z.record(z.string(), z.number().finite()).optional(),
    })
    .nullable()
    .optional(),
  // Escalation step metadata (#487) — present only on escalation-fired entries.
  escalation: z
    .object({ stepId: z.string(), channel: NotificationChannelIdSchema, delayMinutes: z.number() })
    .nullable()
    .optional(),
  // Retest-triggered fire metadata (#491).
  retest: z
    .object({ kind: z.enum(['breach', 'exit', 'retest']), cycle: z.number() })
    .nullable()
    .optional(),
})

export const AlertHistoryArraySchema = z.array(AlertHistoryEntrySchema)

// ── WebSocket message schemas ────────────────────────────────────────────────

export const WsPriceUpdateSchema = z.object({
  type: z.literal('price_update'),
  assetPair: z.string(),
  price: z.number(),
  timestamp: z.number(),
  confidence: z.number().min(0).max(1),
  sources: z.array(z.string()),
  /**
   * Optional per-source prices provided by the server.
   * Keys are source names; values are individual source prices.
   */
  sourcePrices: z.record(z.string(), z.number()).optional(),
  /** Optional monotonic sequence number for duplicate detection. */
  seq: z.number().optional(),
})

/** Server handshake response confirming the WS protocol version (#472). */
export const WsWelcomeMessageSchema = z.object({
  type: z.literal('welcome'),
  protocolVersion: z.number().int().min(0),
})

/** Server ack confirming inbound updates were paused/resumed for this connection (#469). */
export const WsPausedMessageSchema = z.object({ type: z.literal('paused') })
export const WsResumedMessageSchema = z.object({ type: z.literal('resumed') })

/**
 * Discriminated union of all known WebSocket message types.
 * Add new variants here as the server protocol evolves.
 */
export const WsMessageSchema = z.discriminatedUnion('type', [
  WsPriceUpdateSchema,
  WsWelcomeMessageSchema,
  WsPausedMessageSchema,
  WsResumedMessageSchema,
])

// ── On-chain price proof schemas ─────────────────────────────────────────────

/** Per-source signed contribution embedded in a {@link PriceProof}. */
const SourceContributionSchema = z.object({
  source: z.string(),
  price: z.number().finite(),
  timestamp: z.number().int().min(0),
  signature: z.string(),
  publicKey: z.string(),
})

/**
 * Validation schema for the on-chain price proof payload returned by
 * `GET /api/prices/:pair/proof`. Mirrors {@link import('../types/onChainPrice').PriceProof}.
 */
export const PriceProofSchema = z.object({
  record: z.object({
    assetPair: z.string(),
    price: z.number().finite(),
    priceScaled: z.string(),
    priceDecimals: z.number().int().min(0),
    timestamp: z.number().int().min(0),
    confidence: z.number().min(0).max(1),
    sources: z.array(z.string()),
    version: z.number().int().min(0),
  }),
  contributions: z.array(SourceContributionSchema),
  aggregateSignature: z.string(),
  contractId: z.string(),
  ledgerSequence: z.number().int().min(0),
  transactionHash: z.string(),
  network: z.enum(['testnet', 'mainnet']),
})

// ── Governance schemas ───────────────────────────────────────────────────────
//
// Strict by design. Unlike the price schemas (whose callers fall back to raw
// data so a feed outage degrades gracefully), a governance payload that fails
// validation is *dropped* — see `fetchGovernanceProposals`. A malformed or
// tampered tally must never reach the UI.

/** Non-negative whole vote count. */
export const VoteTallySchema = z.object({
  for: z.number().int().min(0),
  against: z.number().int().min(0),
  abstain: z.number().int().min(0),
})

// ── #851 Proposed parameter change schema ───────────────────────────────────

export const ProposedParameterChangeSchema = z.object({
  paramKey: z.string().min(1),
  paramName: z.string().min(1),
  category: z.string().min(1),
  currentValue: z.string().nullable(),
  proposedValue: z.string().nullable(),
  diffType: z.enum(['modify', 'add', 'remove']),
  rationale: z.string().nullable().optional(),
  unit: z.string().nullable().optional(),
})

export const ProposedParameterChangesSchema = z.array(ProposedParameterChangeSchema)

/**
 * Strict schema for {@link import('../types/governance').GovernanceProposal}.
 * All fields are required (nullable ones must be explicitly `null`, not absent)
 * so a server omission is caught here rather than silently rendered as zero.
 */
export const GovernanceProposalSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  summary: z.string(),
  status: z.enum(['pending', 'active', 'passed', 'rejected', 'cancelled', 'executed']),
  createdAt: z.number().int().min(0),
  closesAt: z.number().int().min(0).nullable(),
  tally: VoteTallySchema,
  quorum: z.number().finite().nonnegative().nullable(),
  totalVotingPower: z.number().finite().nonnegative().nullable(),
  category: z.string().nullable(),
  relatedSources: z.array(z.string()),
  proposedParameterChanges: z.array(ProposedParameterChangeSchema).nullable().optional(),
})

/** Response of `GET /api/governance/proposals`. */
export const GovernanceProposalsSchema = z.array(GovernanceProposalSchema)

// ── #698 Parameter registry schemas ──────────────────────────────────────────

export const ParameterEntrySchema = z.object({
  key: z.string().min(1),
  value: z.string(),
  description: z.string(),
  owner: z.string().min(1),
  updatedAt: z.number().int().min(0),
  category: z.string().min(1),
})

export const ParameterRegistrySchema = z.array(ParameterEntrySchema)

export const ParameterChangeLogEntrySchema = z.object({
  key: z.string().min(1),
  previousValue: z.string(),
  nextValue: z.string(),
  changedAt: z.number().int().min(0),
  changedBy: z.string().min(1),
  reason: z.string().nullable(),
})

export const ParameterChangeLogSchema = z.array(ParameterChangeLogEntrySchema)

// ── #697 Source reputation schemas ───────────────────────────────────────────

export const SourceReputationSchema = z.object({
  sourceId: z.string().min(1),
  score: z.number().min(0).max(1),
  decayedScore: z.number().min(0).max(1),
  sybilResistanceWeight: z.number().min(0).max(1),
  lastDecayAt: z.number().int().min(0),
  inactivePeriods: z.number().int().min(0),
})

export const SourceReputationsSchema = z.array(SourceReputationSchema)

// ── #696 Treasury schemas ─────────────────────────────────────────────────────

export const TreasuryEntrySchema = z.object({
  sourceId: z.string().min(1),
  accruedRewards: z.string().min(1),
  claimedRewards: z.string().min(1),
  pendingRewards: z.string().nullable(),
  uptimeScore: z.number().min(0).max(1),
  accuracyScore: z.number().min(0).max(1),
  lastSettledAt: z.number().int().min(0).nullable(),
})

export const TreasurySchema = z.array(TreasuryEntrySchema)

// ── Type inference from schemas ──────────────────────────────────────────────

export type PriceDataFromSchema = z.infer<typeof PriceDataSchema>
export type PriceHistoryResponseFromSchema = z.infer<typeof PriceHistoryResponseSchema>
export type BatchHistoryResponseFromSchema = z.infer<typeof BatchHistoryResponseSchema>
export type AlertFromSchema = z.infer<typeof AlertSchema>
export type AlertHistoryEntryFromSchema = z.infer<typeof AlertHistoryEntrySchema>
export type WsMessageFromSchema = z.infer<typeof WsMessageSchema>
export type PriceProofFromSchema = z.infer<typeof PriceProofSchema>
export type GovernanceProposalFromSchema = z.infer<typeof GovernanceProposalSchema>
export type DeveloperUsageResponseFromSchema = z.infer<typeof DeveloperUsageResponseSchema>

// ── #698 Parameter registry schemas ─────────────────────────────────────────

export const ParameterChangeEntrySchema = z.object({
  version: z.number().int().min(1),
  changedAt: z.number().int().min(0),
  changedBy: z.string().min(1),
  previousValue: z.string(),
  newValue: z.string(),
  reason: z.string(),
})

export const ParameterRecordSchema = z.object({
  key: z.string().min(1),
  label: z.string().min(1),
  category: z.string().min(1),
  currentValue: z.string(),
  owner: z.string().min(1),
  lastChangedAt: z.number().int().min(0).nullable(),
  history: z.array(ParameterChangeEntrySchema),
})

// ── #697 Reputation decay and sybil resistance schemas ──────────────────────

export const SourceReputationScoreSchema = z.object({
  sourceId: z.string().min(1),
  score: z.number().min(0).max(1).nullable(),
  rawScore: z.number().min(0).nullable(),
  decayHalfLifeMs: z.number().int().positive(),
  lastScoredAt: z.number().int().min(0).nullable(),
  lastDecayAt: z.number().int().min(0).nullable(),
  sybilRisk: z.enum(['low', 'medium', 'high', 'unknown']),
  sybilAttenuationFactor: z.number().min(0).max(1),
  sybilClusterId: z.string().nullable(),
})

// ── #696 Incentive accounting schemas ───────────────────────────────────────

export const IncentiveLedgerEntrySchema = z.object({
  seq: z.number().int().min(1),
  recordedAt: z.number().int().min(0),
  rewardType: z.enum(['accuracy', 'uptime', 'latency', 'staking', 'slash']),
  amount: z.string().min(1),
  runningBalance: z.string().min(1),
  note: z.string().nullable(),
})

export const SourceIncentiveSummarySchema = z.object({
  sourceId: z.string().min(1),
  period: z.enum(['epoch', 'daily', 'weekly', 'monthly']),
  periodStart: z.number().int().min(0),
  periodEnd: z.number().int().min(0),
  totalEarned: z.string().min(1),
  totalSlashed: z.string().min(1),
  netChange: z.string().min(1),
  cumulativeBalance: z.string().nullable(),
  ledger: z.array(IncentiveLedgerEntrySchema),
})

// ── #695 Dispute process schemas ─────────────────────────────────────────────

export const DisputeEvidenceSchema = z.object({
  id: z.string().min(1),
  submittedBy: z.string().min(1),
  submittedAt: z.number().int().min(0),
  description: z.string(),
  uri: z.string().nullable(),
})

export const DisputeCommentSchema = z.object({
  id: z.string().min(1),
  author: z.string().min(1),
  postedAt: z.number().int().min(0),
  body: z.string(),
})

export const DisputeStatusTransitionSchema = z.object({
  status: z.enum(['open', 'under_review', 'resolved_upheld', 'resolved_overturned', 'withdrawn']),
  timestamp: z.number().int().min(0),
  actor: z.string().nullable().optional(),
  note: z.string().nullable().optional(),
})

export const PriceDisputeSchema = z.object({
  id: z.string().min(1),
  assetPair: z.string().min(1),
  contestedAt: z.number().int().min(0),
  contestedPrice: z.string().min(1),
  challengerPrice: z.string().nullable(),
  challenger: z.string().min(1),
  status: z.enum(['open', 'under_review', 'resolved_upheld', 'resolved_overturned', 'withdrawn']),
  openedAt: z.number().int().min(0),
  resolutionDeadline: z.number().int().min(0).nullable(),
  rationale: z.string(),
  impliedSources: z.array(z.string()),
  evidence: z.array(DisputeEvidenceSchema),
  comments: z.array(DisputeCommentSchema),
  resolutionNote: z.string().nullable(),
  statusTransitions: z.array(DisputeStatusTransitionSchema).optional(),
})

export const PriceDisputesSchema = z.array(PriceDisputeSchema)
