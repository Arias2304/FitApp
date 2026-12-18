import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Link, useNavigate } from 'react-router-dom'
import { useBackClose } from '../../app/back'
import { useCatalog } from '../../app/catalog'
import { Icon } from '../../components/Icon'
import { Empty, GymTabs, Header } from '../../components/ui'
import { type Exercise, type Filter, filterExercises } from '../../data/catalog'
import { EQUIPMENT, MUSCLE_KEYS, MUSCLES } from '../../data/labels'
import type { Muscle } from '../../db/types'

export const Thumb = ({ e }: { e?: Exercise }) =>
  e?.images[0] ? <img className="thumb" src={e.images[0]} alt="" loading="lazy" width={64} height={48} />
    : <span className="thumb none"><Icon name="gym" /></span>
export const muscleText = (e: Exercise) => e.primaryMuscles.map((m) => MUSCLES[m]).join(', ')

// Se conserva al entrar a un ejercicio y volver
let lastFilter: Filter = { text: '', muscle: '', equipment: '' }

function ExerciseBrowser({ picked, onPick }: { picked?: string[]; onPick?: (e: Exercise) => void }) {
  const catalog = useCatalog()
  const [filter, setFilter] = useState<Filter>(onPick ? { text: '', muscle: '', equipment: '' } : lastFilter)
  const [limit, setLimit] = useState(40)
  const deferred = useDeferredValue(filter)
  const found = useMemo(() => filterExercises(catalog.values(), deferred), [catalog, deferred])
  const end = useRef<HTMLDivElement>(null)
  const set = (patch: Partial<Filter>) => {
    const f = { ...filter, ...patch }
    setFilter(f)
    setLimit(40)
    if (!onPick) lastFilter = f
  }
  useEffect(() => {
    const io = new IntersectionObserver(([x]) => { if (x.isIntersecting) setLimit((n) => n + 40) }, { rootMargin: '600px' })
    if (end.current) io.observe(end.current)
    return () => io.disconnect()
  }, [found, limit])

  const row = (e: Exercise) => (
    <>
      <Thumb e={e} />
      <span className="grow"><b>{e.name}</b><small>{muscleText(e)} · {EQUIPMENT[e.equipment]}
        {filter.muscle && !e.primaryMuscles.includes(filter.muscle) ? ` · ${MUSCLES[filter.muscle]} secundario` : ''}</small></span>
    </>
  )
  return (
    <>
      <div className="filters">
        <label className="search"><Icon name="search" size={20} />
          <input type="search" placeholder="Buscar ejercicio" value={filter.text} aria-label="Buscar ejercicio" onChange={(e) => set({ text: e.target.value })} /></label>
        <div className="row">
          <select aria-label="Músculo" value={filter.muscle} onChange={(e) => set({ muscle: e.target.value as Muscle | '' })}>
            <option value="">Músculo: todos</option>
            {MUSCLE_KEYS.map((m) => <option key={m} value={m}>{MUSCLES[m]}</option>)}
          </select>
          <select aria-label="Equipo" value={filter.onlyCustom ? '*' : filter.equipment}
            onChange={(e) => set(e.target.value === '*' ? { equipment: '', onlyCustom: true } : { equipment: e.target.value, onlyCustom: false })}>
            <option value="">Equipo: todo</option>
            <option value="*">Solo los míos</option>
            {Object.entries(EQUIPMENT).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </div>
      </div>
      <p className="note">{found.length === 1 ? '1 ejercicio' : `${found.length} ejercicios`}</p>
      <ul className="list">
        {found.slice(0, limit).map((e) => (
          <li key={e.id}>
            {onPick
              ? <button className="item" aria-pressed={picked?.includes(e.id)} onClick={() => onPick(e)}>{row(e)}<span className="tick"><Icon name={picked?.includes(e.id) ? 'check' : 'plus'} /></span></button>
              : <Link className="item" to={`/gym/ejercicios/${encodeURIComponent(e.id)}`}>{row(e)}</Link>}
          </li>
        ))}
      </ul>
      {!found.length && <Empty>No hay ejercicios con esos filtros.</Empty>}
      {limit < found.length && <div ref={end} className="sentinel" />}
    </>
  )
}

export function ExercisesPage() {
  const go = useNavigate()
  return (
    <>
      <Header title="Ejercicios"><button className="btn small primary" onClick={() => go('/gym/ejercicios/nuevo')}><Icon name="plus" size={18} /> Crear</button></Header>
      <GymTabs />
      <ExerciseBrowser />
    </>
  )
}

/** Pantalla completa para elegir uno o varios ejercicios. */
export function ExercisePicker({ onDone, onClose }: { onDone: (list: Exercise[]) => void; onClose: () => void }) {
  const [picked, setPicked] = useState<Exercise[]>([])
  useBackClose(true, onClose)
  useEffect(() => {
    document.body.classList.add('locked')
    return () => document.body.classList.remove('locked')
  }, [])
  return createPortal(
    <div className="overlay" role="dialog" aria-modal="true" aria-label="Agregar ejercicios">
      <header className="top">
        <button className="icon-btn" aria-label="Cerrar" onClick={onClose}><Icon name="close" /></button><h1>Agregar ejercicios</h1>
      </header>
      <ExerciseBrowser picked={picked.map((e) => e.id)}
        onPick={(e) => setPicked((l) => (l.some((x) => x.id === e.id) ? l.filter((x) => x.id !== e.id) : [...l, e]))} />
      <div className="overlay-foot"><button className="btn primary big" disabled={!picked.length} onClick={() => onDone(picked)}>
        {picked.length ? `Agregar ${picked.length}` : 'Elige uno o varios'}</button></div>
    </div>, document.body)
}
