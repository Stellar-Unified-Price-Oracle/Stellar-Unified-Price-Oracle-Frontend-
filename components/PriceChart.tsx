import React, { useMemo, useState } from 'react';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts';
import type { PricePoint, PriceQualityFlags } from '../types';

interface PriceChartProps {
  data: PricePoint[];
  showRollingStats?: boolean;
}

const ROLLING_STAT_KEYS = ['sma7', 'sma30', 'ema7', 'ema30'] as const;
type RollingStatKey = (typeof ROLLING_STAT_KEYS)[number];

const ROLLING_STAT_LABELS: Record<RollingStatKey, string> = {
  sma7: 'SMA 7',
  sma30: 'SMA 30',
  ema7: 'EMA 7',
  ema30: 'EMA 30',
};

const QUALITY_FLAG_LABELS: Record<keyof PriceQualityFlags, string> = {
  stale: 'Stale',
  synthetic: 'Synthetic',
  imputed: 'Imputed',
};

function computeSMA(values: number[], period: number): (number | null)[] {
  return values.map((_, i) => {
    if (i < period - 1) return null;
    const slice = values.slice(i - period + 1, i + 1);
    return slice.reduce((a, b) => a + b, 0) / period;
  });
}

function computeEMA(values: number[], period: number): (number | null)[] {
  const k = 2 / (period + 1);
  const result: (number | null)[] = [];
  let prev: number | null = null;
  values.forEach((v, i) => {
    if (i < period - 1) {
      result.push(null);
      return;
    }
    if (prev === null) {
      const slice = values.slice(0, i + 1);
      prev = slice.reduce((a, b) => a + b, 0) / slice.length;
    } else {
      prev = v * k + prev * (1 - k);
    }
    result.push(prev);
  });
  return result;
}

export const PriceChart: React.FC<PriceChartProps> = ({
  data,
  showRollingStats = false,
}) => {
  const [rollingEnabled, setRollingEnabled] = useState(showRollingStats);

  const chartData = useMemo(() => {
    const prices = data.map((d) => d.price);
    const sma7 = computeSMA(prices, 7);
    const sma30 = computeSMA(prices, 30);
    const ema7 = computeEMA(prices, 7);
    const ema30 = computeEMA(prices, 30);

    return data.map((d, i) => ({
      ...d,
      sma7: sma7[i],
      sma30: sma30[i],
      ema7: ema7[i],
      ema30: ema30[i],
    }));
  }, [data]);

  const qualityFlags = useMemo(() => {
    const flags: Record<keyof PriceQualityFlags, number> = {
      stale: 0,
      synthetic: 0,
      imputed: 0,
    };
    data.forEach((d) => {
      if (d.qualityFlags) {
        (Object.keys(flags) as (keyof PriceQualityFlags)[]).forEach((key) => {
          if (d.qualityFlags?.[key]) flags[key] += 1;
        });
      }
    });
    return flags;
  }, [data]);

  const activeQualityFlags = (
    Object.keys(qualityFlags) as (keyof PriceQualityFlags)[]
  ).filter((key) => qualityFlags[key] > 0);

  return (
    <div className="price-chart">
      <div className="price-chart__controls">
        <button
          type="button"
          onClick={() => setRollingEnabled((v) => !v)}
          aria-pressed={rollingEnabled}
        >
          {rollingEnabled ? 'Hide' : 'Show'} Rolling Stats
        </button>
      </div>

      {activeQualityFlags.length > 0 && (
        <div className="price-chart__quality-flags">
          {activeQualityFlags.map((key) => (
            <span key={key} className={`quality-flag quality-flag--${key}`}>
              {QUALITY_FLAG_LABELS[key]}: {qualityFlags[key]}
            </span>
          ))}
        </div>
      )}

      <ResponsiveContainer width="100%" height={400}>
        <LineChart data={chartData}>
          <CartesianGrid strokeDasharray="3 3" />
          <XAxis dataKey="timestamp" />
          <YAxis domain={['auto', 'auto']} />
          <Tooltip />
          <Legend />
          <Line
            type="monotone"
            dataKey="price"
            name="Price"
            stroke="#8884d8"
            dot={false}
          />
          {rollingEnabled &&
            ROLLING_STAT_KEYS.map((key) => (
              <Line
                key={key}
                type="monotone"
                dataKey={key}
                name={ROLLING_STAT_LABELS[key]}
                stroke="#82ca9d"
                dot={false}
                strokeDasharray="5 5"
              />
            ))}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
};

export default PriceChart;
