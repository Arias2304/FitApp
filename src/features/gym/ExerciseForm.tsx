import { type FormEvent, useState } from 'react'
import { Navigate, useNavigate, useParams } from 'react-router-dom'
import { useCatalog } from '../../app/catalog'
import { Chips, Header } from '../../components/ui'
import { defaultTrack } from '../../data/catalog'
import { CATEGORIES, EQUIPMENT, MUSCLE_KEYS, MUSCLES, TRACKS } from '../../data/labels'
import { db, newId } from '../../db/db'
import type { Muscle, Track } from '../../db/types'

const OPTIONS = MUSCLE_KEYS.map((m) => [m, MUSCLES[m]] as [Muscle, string])
const toggle = (l: Muscle[], m: Muscle) => (l.includes(m) ? l.filter((x) => x !== m) : [...l, m])

/** Crear o editar un ejercicio propio. */
export function ExerciseForm() {
  const { id } = useParams()
  const go = useNavigate()
  const old = useCatalog().get(id ?? '')
  const [name, setName] = useState(old?.originalName ?? '')
  const [primary, setPrimary] = useState<Muscle[]>(old?.primaryMuscles ?? [])
  const [secondary, setSecondary] = useState<Muscle[]>(old?.secondaryMuscles ?? [])
  const [equipment, setEquipment] = useState(old?.equipment ?? 'barbell')
  const [category, setCategory] = useState(old?.category ?? 'strength')
  const [track, setTrack] = useState<Track | ''>(old?.track ?? '')
  const [steps, setSteps] = useState(old?.instructions.join('\n') ?? '')
  const [error, setError] = useState('')
  if (id && !old?.custom) return <Navigate to="/gym/ejercicios" replace />

  const save = async (e: FormEvent) => {
    e.preventDefault()
    if (!name.trim()) return setError('Escribe un nombre.')
    if (!primary.length) return setError('Elige al menos un músculo principal.')
    const key = id ?? `propio-${newId()}`
    const value = track || defaultTrack(category, equipment)
    await db.customExercises.put({
      id: key, name: name.trim(), primaryMuscles: primary, secondaryMuscles: secondary.filter((m) => !primary.includes(m)),
      equipment, category, track: value, archived: old?.archived ?? false, updatedAt: Date.now(),
      instructions: steps.split('\n').map((s) => s.trim()).filter(Boolean),
    })
    if (old?.override?.track) await db.exerciseOverrides.update(key, { track: value, updatedAt: Date.now() })
    if (id) go(-1)
    else go(`/gym/ejercicios/${key}`, { replace: true })
  }
  return (
    <>
      <Header title={id ? 'Editar ejercicio' : 'Nuevo ejercicio'} back />
      <form className="form" onSubmit={save}>
        <label>Nombre<input value={name} maxLength={80} onChange={(e) => setName(e.target.value)} /></label>
        <fieldset><legend>Músculos principales</legend><Chips options={OPTIONS} value={primary} onToggle={(m) => setPrimary(toggle(primary, m))} /></fieldset>
        <fieldset><legend>Músculos secundarios</legend><Chips options={OPTIONS.filter(([m]) => !primary.includes(m))} value={secondary} onToggle={(m) => setSecondary(toggle(secondary, m))} /></fieldset>
        <div className="row">
          <label>Equipo<select value={equipment} onChange={(e) => setEquipment(e.target.value)}>{Object.entries(EQUIPMENT).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
          <label>Categoría<select value={category} onChange={(e) => setCategory(e.target.value)}>{Object.entries(CATEGORIES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
        </div>
        <label>Qué se anota<select value={track || defaultTrack(category, equipment)} onChange={(e) => setTrack(e.target.value as Track)}>{Object.entries(TRACKS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
        <label>Instrucciones (una por línea, opcional)<textarea rows={5} value={steps} onChange={(e) => setSteps(e.target.value)} /></label>
        {error && <p className="error" role="alert">{error}</p>}
        <button className="btn primary big">Guardar</button>
      </form>
    </>
  )
}
