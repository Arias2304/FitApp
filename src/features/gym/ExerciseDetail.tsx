import { useLiveQuery } from 'dexie-react-hooks'
import { useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useCatalog } from '../../app/catalog'
import { confirmAsk } from '../../components/dialogs'
import { Icon } from '../../components/Icon'
import { LineChart } from '../../components/LineChart'
import { RestPicker, setLabels } from '../../components/SetRowView'
import { Empty, Header, Sheet } from '../../components/ui'
import type { Exercise } from '../../data/catalog'
import { CATEGORIES, EQUIPMENT, LEVELS, MUSCLES, TRACKS } from '../../data/labels'
import { db, getSettings, saveOverride } from '../../db/db'
import type { Track } from '../../db/types'
import { historyOf } from '../../db/workouts'
import { type Metric, METRICS, metricsFor, personalRecords, sessions } from '../../lib/domain'
import { fmtDateYear, fmtNum, fmtNum1, fmtSet, fmtTime } from '../../lib/format'

export const fmtMetric = (m: Metric, v: number) =>
  m === 'maxSec' ? fmtTime(v) : `${m === 'maxKg' || m === 'maxReps' ? fmtNum(v) : fmtNum1(v)} ${METRICS[m].unit}`

export function ExerciseDetail() {
  const { id = '' } = useParams()
  const e = useCatalog().get(id)
  const [tab, setTab] = useState<'info' | 'progreso'>('info')
  const [editing, setEditing] = useState(false)
  if (!e) return <><Header title="Ejercicio" back="/gym/ejercicios" /><Empty>Este ejercicio ya no existe.</Empty></>
  return (
    <>
      <Header title={e.name} back><button className="icon-btn" aria-label="Personalizar" onClick={() => setEditing(true)}><Icon name="edit" /></button></Header>
      <div className="segments">
        <button aria-pressed={tab === 'info'} onClick={() => setTab('info')}>Información</button>
        <button aria-pressed={tab === 'progreso'} onClick={() => setTab('progreso')}>Progreso</button>
      </div>
      {tab === 'info' ? <Info e={e} /> : <Progress e={e} />}
      {editing && <Customize e={e} onClose={() => setEditing(false)} />}
    </>
  )
}

function Info({ e }: { e: Exercise }) {
  const spanish = e.override?.instructionsEs?.trim()
  const steps = spanish ? spanish.split('\n').filter((s) => s.trim()) : e.instructions
  return (
    <>
      {e.images.length > 0
        ? <div className="photos">{e.images.map((src, i) => <img key={src} src={src} alt={`${e.name}, posición ${i + 1}`} />)}</div>
        : !e.custom && <p className="note">La base de ejercicios no incluye imágenes para este.</p>}
      <section className="card facts">
        {e.name !== e.originalName && <p><small>Nombre original</small>{e.originalName}</p>}
        <p><small>Músculos principales</small>{e.primaryMuscles.map((m) => MUSCLES[m]).join(', ')}</p>
        <p><small>Músculos secundarios</small>{e.secondaryMuscles.map((m) => MUSCLES[m]).join(', ') || 'Ninguno'}</p>
        <p><small>Equipo</small>{EQUIPMENT[e.equipment]}</p>
        <p><small>Categoría</small>{CATEGORIES[e.category]}{e.level ? ` · ${LEVELS[e.level]}` : ''}</p>
        <p><small>Se anota</small>{TRACKS[e.track]}</p>
      </section>
      {e.override?.notes && <section className="card"><h2>Mis notas</h2><p className="pre">{e.override.notes}</p></section>}
      <section className="card"><h2>Instrucciones</h2>
        {steps.length
          ? <ol className="steps" lang={spanish || e.custom ? 'es' : 'en'}>{steps.map((s, i) => <li key={i}>{s}</li>)}</ol>
          : <p className="muted">{e.custom ? 'Sin instrucciones.' : 'La base de ejercicios no incluye instrucciones para este.'}</p>}
        {!spanish && !e.custom && steps.length > 0 && <p className="note">Texto original en inglés. Con el lápiz puedes escribir tu versión.</p>}
      </section>
    </>
  )
}

function Progress({ e }: { e: Exercise }) {
  const rows = useLiveQuery(() => historyOf(e.id), [e.id])
  const names = useLiveQuery(async () => new Map((await db.workouts.toArray()).map((w) => [w.id, w.name])))
  const metrics = metricsFor(e.track)
  const [chosen, setMetric] = useState<Metric>(metrics[0])
  const metric = metrics.includes(chosen) ? chosen : metrics[0]
  const list = useMemo(() => sessions(rows ?? []), [rows])
  const points = useMemo(() => list.filter((s) => s.metrics[metric] > 0).map((s) => ({ at: s.at, value: s.metrics[metric] })), [list, metric])
  if (!rows) return null
  if (!list.length) return <Empty>Aún no has registrado este ejercicio. Tu progreso aparecerá al terminar un entreno.</Empty>
  return (
    <>
      <section className="card">
        <h2><Icon name="trophy" size={20} /> Récords personales</h2>
        <div className="stats">{personalRecords(list, e.track).map((r) => (
          <Link key={r.metric} to={`/gym/historial/${r.workoutId}`}><small>{METRICS[r.metric].name}</small><strong>{fmtMetric(r.metric, r.value)}</strong><small>{fmtDateYear(r.at)}</small></Link>
        ))}</div>
      </section>
      <section className="card">
        {metrics.length > 1 && <div className="segments small">{metrics.map((m) => <button key={m} aria-pressed={m === metric} onClick={() => setMetric(m)}>{METRICS[m].name}</button>)}</div>}
        {points.length ? <LineChart points={points} label={METRICS[metric].name} format={(v) => fmtMetric(metric, v)} /> : <p className="muted">Sin datos para esta gráfica.</p>}
        {metric === 'e1rm' && <p className="note">Estimado con Epley: kg × (1 + reps ÷ 30). Es menos preciso con muchas repeticiones.</p>}
      </section>
      <section className="card"><h2>Entrenos</h2>
        {[...list].reverse().map((s) => {
          const ordered = [...s.sets].sort((a, b) => a.order - b.order), labels = setLabels(ordered)
          return (
            <Link key={s.workoutId} className="session" to={`/gym/historial/${s.workoutId}`}>
              <b>{fmtDateYear(s.at)}</b><small>{names?.get(s.workoutId)}</small>
              <span>{ordered.map((x, i) => <span key={x.id}><i className={'tag ' + x.type}>{labels[i]}</i>{fmtSet(x)}</span>)}</span>
            </Link>
          )
        })}
      </section>
    </>
  )
}

function Customize({ e, onClose }: { e: Exercise; onClose: () => void }) {
  const go = useNavigate()
  const o = e.override
  const settings = useLiveQuery(getSettings)
  const [nameEs, setName] = useState(o?.nameEs ?? '')
  const [notes, setNotes] = useState(o?.notes ?? '')
  const [text, setText] = useState(o?.instructionsEs ?? '')
  const [track, setTrack] = useState<Track>(e.track)
  const [restSec, setRest] = useState(o?.restSec)
  const save = async () => {
    await saveOverride(e.id, {
      nameEs: nameEs.trim() || undefined, notes: notes.trim() || undefined, instructionsEs: text.trim() || undefined,
      track: track === e.track ? o?.track : track, restSec,
    })
    onClose()
  }
  const archive = async () => {
    if (!(await confirmAsk({ title: '¿Quitar este ejercicio?', text: 'Dejará de salir en la lista. Tus entrenos guardados no cambian.', ok: 'Quitar', danger: true }))) return
    await db.customExercises.update(e.id, { archived: true, updatedAt: Date.now() })
    go('/gym/ejercicios', { replace: true })
  }
  return (
    <Sheet title="Personalizar" onClose={onClose}>
      <div className="form">
        {e.custom
          ? <button className="btn" onClick={() => go(`/gym/ejercicios/${e.id}/editar`)}>Editar nombre, músculos y equipo</button>
          : <label>Nombre en español<input value={nameEs} placeholder={e.originalName} maxLength={80} onChange={(x) => setName(x.target.value)} /></label>}
        <label>Mis notas<textarea rows={2} value={notes} placeholder="Ajuste de la máquina, agarre…" onChange={(x) => setNotes(x.target.value)} /></label>
        <label>Qué se anota<select value={track} onChange={(x) => setTrack(x.target.value as Track)}>{Object.entries(TRACKS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
        <RestPicker value={restSec} fallback={settings?.restSec ?? 90} onChange={setRest} />
        {!e.custom && <label>Instrucciones en español (una por línea)<textarea rows={4} value={text} onChange={(x) => setText(x.target.value)} /></label>}
        <button className="btn primary big" onClick={save}>Guardar</button>
        {e.custom && !e.archived && <button className="btn ghost danger-text" onClick={archive}>Quitar ejercicio</button>}
      </div>
    </Sheet>
  )
}
