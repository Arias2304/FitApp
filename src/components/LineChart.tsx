import { useEffect, useRef, useState } from 'react'
import { fmtDateYear } from '../lib/format'

export interface Point { at: number; value: number }
const H = 200, M = { top: 16, right: 14, bottom: 24, left: 46 }

/** Marcas redondas (1, 2, 2,5 o 5 × 10ⁿ) que cubren el rango. */
function ticks(min: number, max: number): number[] {
  const span = max - min || Math.max(1, max * 0.1)
  const raw = span / 3, p = 10 ** Math.floor(Math.log10(raw))
  const step = [1, 2, 2.5, 5, 10].map((k) => k * p).find((s) => s >= raw)!
  const from = Math.max(0, Math.floor((max === min ? min - span / 2 : min) / step)), out = []
  for (let i = from; ; i++) {
    out.push(Math.round(i * step * 1e6) / 1e6)
    if (i * step >= max) return out
  }
}

/** Con `trend` (un valor por punto), la línea es la tendencia y los datos quedan como puntos sueltos. */
export function LineChart({ points, label, format, trend, trendLabel = 'Tendencia', unitName = 'entrenos' }: {
  points: Point[]; label: string; format: (n: number) => string; trend?: number[]; trendLabel?: string; unitName?: string
}) {
  const box = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(320)
  const [hover, setHover] = useState<number | null>(null)
  useEffect(() => {
    const ro = new ResizeObserver(([e]) => setWidth(Math.max(220, e.contentRect.width)))
    ro.observe(box.current!)
    return () => ro.disconnect()
  }, [])
  useEffect(() => setHover(null), [points])

  const values = points.map((p) => p.value)
  const ys = ticks(Math.min(...values), Math.max(...values))
  const t0 = points[0].at, t1 = points.at(-1)!.at
  const x = (t: number) => (t1 === t0 ? (M.left + width - M.right) / 2 : M.left + ((t - t0) / (t1 - t0)) * (width - M.left - M.right))
  const y = (v: number) => H - M.bottom - ((v - ys[0]) / (ys.at(-1)! - ys[0])) * (H - M.top - M.bottom)
  const shown = hover != null && points[hover] ? hover : points.length - 1
  const p = points[shown]
  const pick = (clientX: number) => {
    const px = clientX - box.current!.getBoundingClientRect().left
    setHover(points.reduce((best, q, i) => (Math.abs(x(q.at) - px) < Math.abs(x(points[best].at) - px) ? i : best), 0))
  }
  return (
    <div className="chart" ref={box}>
      <p className="chart-value" aria-live="polite"><strong>{format(p.value)}</strong><span>{fmtDateYear(p.at)}</span></p>
      {trend && <p className="chart-key"><span><i className="key-dot" />{label}</span><span><i className="key-line" />{trendLabel}: <b>{format(trend[shown])}</b></span></p>}
      <svg width={width} height={H} role="img" tabIndex={0}
        aria-label={`${label}: de ${format(values[0])} a ${format(values.at(-1)!)} en ${points.length} ${unitName}`}
        onPointerDown={(e) => pick(e.clientX)} onPointerMove={(e) => pick(e.clientX)} onPointerLeave={(e) => { if (e.pointerType === 'mouse') setHover(null) }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowLeft') setHover(Math.max(0, shown - 1))
          if (e.key === 'ArrowRight') setHover(Math.min(points.length - 1, shown + 1))
        }}>
        {ys.map((v) => (
          <g key={v}><line x1={M.left} x2={width - M.right} y1={y(v)} y2={y(v)} className="grid" /><text x={M.left - 8} y={y(v) + 4} textAnchor="end">{format(v).replace(/ .*/, '')}</text></g>
        ))}
        <text x={M.left} y={H - 6}>{t1 === t0 ? '' : fmtDateYear(t0)}</text>
        <text x={width - M.right} y={H - 6} textAnchor="end">{fmtDateYear(t1)}</text>
        {hover != null && <line x1={x(p.at)} x2={x(p.at)} y1={M.top} y2={H - M.bottom} className="cross" />}
        <polyline points={points.map((q, i) => `${x(q.at)},${y(trend ? trend[i] : q.value)}`).join(' ')} className="line" />
        {(trend || points.length <= 12) && points.map((q, i) => <circle key={i} cx={x(q.at)} cy={y(q.value)} r={trend ? 3 : 4} className={trend ? 'dot raw' : 'dot'} />)}
        <circle cx={x(p.at)} cy={y(p.value)} r={6} className={trend ? 'dot raw on' : 'dot on'} />
      </svg>
    </div>
  )
}
