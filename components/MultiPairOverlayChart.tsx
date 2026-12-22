import React, { useMemo, useState, useCallback, useEffect } from 'react';
import {
  ComposedChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  ReferenceLine,
  Brush,
} from 'recharts';
import { PairData, ComparisonSummary } from '../types';
import { formatCurrency, formatPercent } from '../utils/formatters';

interface MultiPairOverlayChartProps {
  pairs: PairData[];
  summaries?: ComparisonSummary[];
  height?: number;
  showBrush?: boolean;
  normalize?: boolean;
}

interface ChartDataPoint {
  date: string;
  timestamp: number;
  [key: string]: string | number | null;
}

const COLORS = [
  '#3b82f6',
  '#ef4444',
  '#10b981',
  '#f59e0b',
  '#8b5cf6',
  '#ec4899',
  '#14b8a6',
  '#f97316',
];

const parseDateTimeInput = (value: string): number | null => {
  if (!value) return null;
  const parsed = new Date(value).getTime();
  return Number.isNaN(parsed) ? null : parsed;
};

const formatDateLabel = (timestamp: number): string => {
  const date = new Date(timestamp);
  return date.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: '2-digit',
  });
};

export const MultiPairOverlayChart: React.FC<MultiPairOverlayChartProps> = ({
  pairs,
  summaries = [],
  height = 400,
  showBrush = true,
  normalize = false,
}) => {
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');
  const [activePairs, setActivePairs] = useState<Record<string, boolean>>({});

  useEffect(() => {
    setActivePairs((prev) => {
      const next: Record<string, boolean> = {};
      pairs.forEach((pair) => {
        next[pair.symbol] = prev[pair.symbol] ?? true;
      });
      return next;
    });
  }, [pairs]);

  const togglePair = useCallback((symbol: string) => {
    setActivePairs((prev) => ({ ...prev, [symbol]: !prev[symbol] }));
  }, []);

  const { chartData, minTimestamp, maxTimestamp } = useMemo(() => {
    const startTs = parseDateTimeInput(startDate);
    const endTs = parseDateTimeInput(endDate);

    const visiblePairs = pairs.filter((pair) => activePairs[pair.symbol] !== false);

    const byTimestamp = new Map<number, ChartDataPoint>();
    let min = Infinity;
    let max = -Infinity;

    visiblePairs.forEach((pair) => {
      const basePrice = pair.data[0]?.price ?? 1;
      pair.data.forEach((point) => {
        const ts = new Date(point.date).getTime();
        if (Number.isNaN(ts)) return;
        if (startTs !== null && ts < startTs) return;
        if (endTs !== null && ts > endTs) return;

        if (ts < min) min = ts;
        if (ts > max) max = ts;

        const existing = byTimestamp.get(ts) ?? {
          date: formatDateLabel(ts),
          timestamp: ts,
        };

        const value = normalize ? (point.price / basePrice) * 100 : point.price;
        existing[pair.symbol] = value;
        byTimestamp.set(ts, existing);
      });
    });

    const sorted = Array.from(byTimestamp.values()).sort(
      (a, b) => a.timestamp - b.timestamp
    );

    return {
      chartData: sorted,
      minTimestamp: Number.isFinite(min) ? min : null,
      maxTimestamp: Number.isFinite(max) ? max : null,
    };
  }, [pairs, activePairs, startDate, endDate, normalize]);

  const visiblePairs = pairs.filter((pair) => activePairs[pair.symbol] !== false);

  const handleStartChange = (value: string) => {
    setStartDate(value);
  };

  const handleEndChange = (value: string) => {
    setEndDate(value);
  };

  const clearRange = () => {
    setStartDate('');
    setEndDate('');
  };

  const summaryBySymbol = useMemo(() => {
    const map = new Map<string, ComparisonSummary>();
    summaries.forEach((summary) => {
      map.set(summary.symbol, summary);
    });
    return map;
  }, [summaries]);

  return (
    <div className="multi-pair-overlay-chart">
      <div className="chart-controls">
        <div className="date-range-controls">
          <label>
            Start
            <input
              type="date"
              value={startDate}
              onChange={(e) => handleStartChange(e.target.value)}
              aria-label="Start date"
            />
          </label>
          <label>
            End
            <input
              type="date"
              value={endDate}
              onChange={(e) => handleEndChange(e.target.value)}
              aria-label="End date"
            />
          </label>
          {(startDate || endDate) && (
            <button type="button" onClick={clearRange}>
              Clear
            </button>
          )}
        </div>
        <div className="pair-toggles">
          {pairs.map((pair, index) => (
            <button
              key={pair.symbol}
              type="button"
              className={activePairs[pair.symbol] !== false ? 'active' : ''}
              onClick={() => togglePair(pair.symbol)}
              style={{ borderColor: COLORS[index % COLORS.length] }}
            >
              {pair.symbol}
            </button>
          ))}
        </div>
      </div>

      <ResponsiveContainer width="100%" height={height}>
        <ComposedChart data={chartData}>
          <CartesianGrid strokeDasharray="3 3" />
          <XAxis dataKey="date" />
          <YAxis
            tickFormatter={(value: number) =>
              normalize ? value.toFixed(1) : formatCurrency(value)
            }
          />
          <Tooltip
            formatter={(value: number, name: string) => [
              normalize ? value.toFixed(2) : formatCurrency(value),
              name,
            ]}
          />
          <Legend />
          {minTimestamp !== null && (
            <ReferenceLine x={formatDateLabel(minTimestamp)} stroke="#94a3b8" />
          )}
          {maxTimestamp !== null && (
            <ReferenceLine x={formatDateLabel(maxTimestamp)} stroke="#94a3b8" />
          )}
          {visiblePairs.map((pair, index) => (
            <Line
              key={pair.symbol}
              type="monotone"
              dataKey={pair.symbol}
              stroke={COLORS[index % COLORS.length]}
              dot={false}
              connectNulls
            />
          ))}
          {showBrush && chartData.length > 0 && <Brush dataKey="date" height={24} />}
        </ComposedChart>
      </ResponsiveContainer>

      {summaries.length > 0 && (
        <div className="comparison-summaries">
          {visiblePairs.map((pair) => {
            const summary = summaryBySymbol.get(pair.symbol);
            if (!summary) return null;
            return (
              <div key={pair.symbol} className="summary-row">
                <span>{pair.symbol}</span>
                <span>{formatPercent(summary.changePercent)}</span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default MultiPairOverlayChart;
