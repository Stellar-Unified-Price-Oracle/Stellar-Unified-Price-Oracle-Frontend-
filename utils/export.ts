import { PriceData } from '../api/schemas';

export interface ExportOptions {
  includeHeaders?: boolean;
  delimiter?: string;
}

const DEFAULT_DELIMITER = ',';

function escapeCsvValue(value: unknown, delimiter: string): string {
  if (value === null || value === undefined) {
    return '';
  }
  const str = String(value);
  if (str.includes(delimiter) || str.includes('"') || str.includes('\n') || str.includes('\r')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function toCsvRow(values: unknown[], delimiter: string): string {
  return values.map((v) => escapeCsvValue(v, delimiter)).join(delimiter);
}

export function exportPricesToCsv(prices: PriceData[], options: ExportOptions = {}): string {
  const { includeHeaders = true, delimiter = DEFAULT_DELIMITER } = options;
  const headers = [
    'id',
    'symbol',
    'price',
    'timestamp',
    'source',
    'qualityFlags',
    'sourceTickProvenanceUrl',
  ];
  const rows: string[] = [];
  if (includeHeaders) {
    rows.push(toCsvRow(headers, delimiter));
  }
  for (const price of prices) {
    rows.push(
      toCsvRow(
        [
          price.id,
          price.symbol,
          price.price,
          price.timestamp,
          price.source,
          price.qualityFlags ? price.qualityFlags.join('|') : '',
          price.sourceTickProvenanceUrl ?? '',
        ],
        delimiter,
      ),
    );
  }
  return rows.join('\n');
}

export function downloadCsv(filename: string, csvContent: string): void {
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function exportPrices(prices: PriceData[], filename = 'prices.csv', options: ExportOptions = {}): void {
  const csv = exportPricesToCsv(prices, options);
  downloadCsv(filename, csv);
}
