import { MUSCLE_KEYS, MUSCLES } from '../data/labels'
import type { Muscle } from '../db/types'
import type { MuscleLoad } from '../lib/domain'
import { fmtNum } from '../lib/format'

// Dibujo propio. Solo se define la mitad izquierda; la derecha es su reflejo sobre x = 100.
const HALF = 'M100 12 Q84 12 84 31 Q85 42 91 48 L90 60 Q86 66 72 69 Q54 72 50 90 Q47 108 46 125 Q39 142 35 168 L32 198 Q26 210 30 222 Q35 228 40 219 Q44 208 43 199 Q52 175 57 152 Q61 135 64 116 Q70 136 71 156 Q65 180 64 206 Q61 242 68 282 Q63 308 69 338 Q73 364 74 384 Q65 396 72 399 L88 399 Q91 391 87 382 Q93 340 91 312 Q95 288 96 262 Q99 236 99 214 L100 214 Z'
const FRONT: [Muscle, string][] = [
  ['neck', 'M100 49 L92 49 L91 61 L100 69 Z'],
  ['traps', 'M90 60 Q84 66 74 69 L98 70 Z'],
  ['shoulders', 'M76 71 Q56 72 51 92 Q50 100 51 106 Q60 100 64 89 Q68 78 80 72 Z'],
  ['chest', 'M99 73 L82 73 Q70 78 66 91 Q65 102 74 107 Q88 112 99 105 Z'],
  ['biceps', 'M63 96 Q56 104 51 109 Q48 122 49 133 Q56 138 59 131 Q64 118 64 104 Z'],
  ['forearms', 'M48 136 Q40 152 37 176 L35 196 L42 198 Q50 176 55 154 Q58 144 57 137 Q52 141 48 136 Z'],
  ['abdominals', 'M99 109 Q90 113 83 112 Q80 130 82 150 Q85 178 99 198 Z'],
  ['abdominals', 'M80 111 L69 106 Q71 130 73 152 Q73 164 80 175 Q81 165 79 150 Q77 130 80 111 Z'],
  ['abductors', 'M72 162 Q66 182 65 204 Q72 198 77 184 Q77 172 72 162 Z'],
  ['quadriceps', 'M78 187 Q68 205 66 220 Q64 250 71 275 Q79 282 87 272 Q92 246 90 222 Q86 202 78 187 Z'],
  ['adductors', 'M83 187 Q90 204 93 226 Q95 240 94 252 Q98 232 98 208 Z'],
  ['calves', 'M70 290 Q66 310 71 334 L75 350 Q79 326 77 298 Z'],
  ['calves', 'M88 290 Q92 312 87 344 Q82 322 83 298 Z'],
]
const BACK: [Muscle, string][] = [
  ['traps', 'M100 50 L92 51 L90 62 Q84 67 73 70 Q85 76 90 90 L99 120 L100 120 Z'],
  ['shoulders', 'M70 71 Q56 73 51 92 Q50 100 51 106 Q60 100 64 90 Q68 80 78 76 Z'],
  ['middle back', 'M82 79 Q73 83 68 91 Q70 100 78 103 Q88 106 93 110 L87 91 Z'],
  ['lats', 'M67 95 Q65 108 69 122 Q72 140 82 151 Q92 140 96 122 Q92 110 77 106 Q70 103 67 95 Z'],
  ['lower back', 'M98 125 Q92 142 83 155 Q82 164 86 170 L99 173 Z'],
  ['triceps', 'M63 96 Q56 104 51 109 Q48 122 49 133 Q56 138 59 131 Q64 118 64 104 Z'],
  ['forearms', 'M48 136 Q40 152 37 176 L35 196 L42 198 Q50 176 55 154 Q58 144 57 137 Q52 141 48 136 Z'],
  ['abductors', 'M72 155 Q67 170 66 186 Q73 176 82 171 Q79 162 72 155 Z'],
  ['glutes', 'M99 176 Q84 171 74 179 Q65 192 67 208 Q80 218 98 209 Z'],
  ['hamstrings', 'M67 213 Q64 242 70 272 Q78 280 88 272 Q95 246 97 215 Q82 222 67 213 Z'],
  ['calves', 'M70 284 Q63 308 70 332 Q78 342 87 332 Q93 308 89 284 Q79 290 70 284 Z'],
]

export function ranked(load: MuscleLoad) {
  return MUSCLE_KEYS.filter((m) => load[m]).map((m) => ({ muscle: m, value: load[m]! })).sort((a, b) => b.value - a.value)
}

function Figure({ shapes, level, label }: { shapes: [Muscle, string][]; level: (m: Muscle) => number; label: string }) {
  const half = (
    <>
      <path d={HALF} className="skin" />
      {shapes.map(([m, d], i) => <path key={i} d={d} className={'muscle l' + level(m)}><title>{MUSCLES[m]}</title></path>)}
    </>
  )
  return (
    <figure>
      <svg viewBox="20 6 160 398" aria-hidden="true">
        <g>{half}</g>
        <g transform="translate(200 0) scale(-1 1)">{half}</g>
      </svg>
      <figcaption>{label}</figcaption>
    </figure>
  )
}

/** Cuatro tonos según la parte del músculo más trabajado. La lista da el número exacto. */
export function BodyMap({ load, list = true }: { load: MuscleLoad; list?: boolean }) {
  const rows = ranked(load), max = rows[0]?.value ?? 0
  const level = (m: Muscle) => (load[m] && max ? Math.ceil((load[m] / max) * 4) : 0)
  return (
    <div className="bodymap">
      <div className="figures" role="img" aria-label={rows.length ? `Músculos trabajados: ${rows.map((r) => MUSCLES[r.muscle]).join(', ')}` : 'Sin músculos trabajados'}>
        <Figure shapes={FRONT} level={level} label="Frente" />
        <Figure shapes={BACK} level={level} label="Espalda" />
      </div>
      {list && rows.length > 0 && (
        <>
          <ul className="loads">
            {rows.map((r) => (
              <li key={r.muscle}><span>{MUSCLES[r.muscle]}</span><i><b style={{ width: `${(r.value / max) * 100}%` }} className={'l' + level(r.muscle)} /></i><em>{fmtNum(r.value)}</em></li>
            ))}
          </ul>
          <p className="note">Series por músculo: 1 si es principal, 0,5 si es secundario. Sin calentamiento.</p>
        </>
      )}
    </div>
  )
}
