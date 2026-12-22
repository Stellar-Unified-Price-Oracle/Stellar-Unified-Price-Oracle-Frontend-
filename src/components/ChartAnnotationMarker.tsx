/**
 * Chart annotation markers for incidents and governance events (#1194).
 *
 * Renders a row of labelled markers below a price chart. Each marker is
 * keyboard-accessible and announces its details on activation.
 * Callers pass the same timestamp scale used by the chart so markers
 * align correctly.
 */
import { useState } from 'react'

export interface ChartAnnotation {
  id: string
  /** Timestamp in ms */
  timestamp: number
  kind: 'incident' | 'governance' | 'outage'
  label: string
  detail: string
}

interface Props {
  annotations: ChartAnnotation[]
  /** Chart domain start in ms */
  domainStart: number
  /** Chart domain end in ms */
  domainEnd: number
}

const KIND_STYLES: Record<ChartAnnotation['kind'], string> = {
  incident: 'bg-red-500 text-white',
  governance: 'bg-purple-500 text-white',
  outage: 'bg-yellow-500 text-black',
}

const KIND_LABELS: Record<ChartAnnotation['kind'], string> = {
  incident: 'I',
  governance: 'G',
  outage: 'O',
}

export function ChartAnnotationMarker({ annotations, domainStart, domainEnd }: Props) {
  const [activeId, setActiveId] = useState<string | null>(null)
  const span = domainEnd - domainStart
  if (span <= 0 || annotations.length === 0) return null

  const visible = annotations.filter((a) => a.timestamp >= domainStart && a.timestamp <= domainEnd)

  return (
    <div className="relative h-6 w-full" aria-label="Chart annotations">
      {visible.map((a) => {
        const pct = ((a.timestamp - domainStart) / span) * 100
        return (
          <button
            key={a.id}
            type="button"
            onClick={() => setActiveId((id) => (id === a.id ? null : a.id))}
            aria-expanded={activeId === a.id}
            aria-label={`${a.kind} annotation: ${a.label}`}
            style={{ left: `${pct}%` }}
            className={`absolute -translate-x-1/2 w-5 h-5 rounded-full text-[10px] font-bold flex items-center justify-center focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-1 focus-visible:ring-blue-400 ${KIND_STYLES[a.kind]}`}
          >
            {KIND_LABELS[a.kind]}
          </button>
        )
      })}

      {activeId && (() => {
        const a = visible.find((x) => x.id === activeId)
        if (!a) return null
        const pct = ((a.timestamp - domainStart) / span) * 100
        return (
          <div
            role="tooltip"
            style={{ left: `${Math.min(pct, 80)}%` }}
            className="absolute top-7 z-10 w-56 p-2 rounded-lg bg-gray-900 border border-gray-700 text-xs shadow-lg"
          >
            <p className="font-semibold mb-0.5">{a.label}</p>
            <p className="text-gray-400">{a.detail}</p>
            <p className="text-gray-500 mt-1">{new Date(a.timestamp).toLocaleString()}</p>
          </div>
        )
      })()}
    </div>
  )
}
