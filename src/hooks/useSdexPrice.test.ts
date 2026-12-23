import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { useSwr, type SwrResult } from './useSwr'
import { useSdexPrice } from './useSdexPrice'

vi.mock('./useSwr', () => ({ useSwr: vi.fn() }))

function horizonResponse(records: Array<Record<string, unknown>>): Response {
  return {
    ok: true,
    json: async () => ({ _embedded: { records } }),
  } as unknown as Response
}

const BUCKETS = [
  {
    timestamp: 1_700_003_600_000,
    trade_count: '5',
    base_volume: '100.0',
    counter_volume: '105.0',
    open: '1.04',
    high: '1.07',
    low: '1.03',
    close: '1.05',
    avg: '1.05',
  },
  {
    timestamp: 1_700_000_000_000,
    trade_count: '2',
    base_volume: '200.0',
    counter_volume: '200.0',
    open: '1.0',
    high: '1.0',
    low: '1.0',
    close: '1.0',
    avg: '1.0',
  },
  {
    timestamp: 1_699_996_400_000,
    trade_count: '0',
    base_volume: '0.0',
    counter_volume: '0.0',
    open: '1.0',
    high: '1.0',
    low: '1.0',
    close: '1.0',
    avg: '1.0',
  },
]

const swrEmpty: SwrResult<unknown> = {
  data: undefined,
  loading: false,
  error: null,
  errorMessage: null,
  isValidating: false,
  refetch: vi.fn(),
}

describe('useSdexPrice', () => {
  const fetchSpy = vi.spyOn(globalThis, 'fetch')

  beforeEach(() => {
    vi.clearAllMocks()
  })

  afterEach(() => {
    fetchSpy.mockReset()
  })

  it('fetches 24h of trade aggregations and exposes volume-bearing buckets for VWAP', async () => {
    fetchSpy.mockResolvedValue(horizonResponse(BUCKETS))
    let capturedFetcher: ((signal?: AbortSignal) => Promise<unknown>) | undefined
    vi.mocked(useSwr).mockImplementation(((_key, fetcher) => {
      capturedFetcher = fetcher
      return swrEmpty
    }) as typeof useSwr)

    useSdexPrice('XLM/USD', 1.06)
    const records = await capturedFetcher?.()
    expect(fetchSpy).toHaveBeenCalledWith(expect.stringContaining('limit=24'), expect.anything())
    expect(records).toEqual(BUCKETS)

    vi.mocked(useSwr).mockReturnValue({ ...swrEmpty, data: records })
    const result = useSdexPrice('XLM/USD', 1.06)
    expect(result.sdexVwap).toBe(1.05)
    expect(result.sdexMid).toBeCloseTo(1.045, 10)
    expect(result.tradeCount).toBe(5)
    expect(result.thinLiquidity).toBe(false)
    expect(result.deviationPct).toBeCloseTo(((1.06 - 1.045) / 1.045) * 100, 10)
    expect(result.volumeObservations).toEqual([
      { price: 1.05, volume: 100, timestamp: 1_700_003_600_000 },
      { price: 1, volume: 200, timestamp: 1_700_000_000_000 },
    ])
  })

  it('returns an empty volume list for unsupported pairs without fetching', () => {
    vi.mocked(useSwr).mockReturnValue(swrEmpty)
    const result = useSdexPrice('BTC/USD', 50_000)
    expect(result.volumeObservations).toEqual([])
    expect(result.sdexVwap).toBeNull()
    expect(fetchSpy).not.toHaveBeenCalled()
  })
})
