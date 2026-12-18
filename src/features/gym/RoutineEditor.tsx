import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useCatalog } from '../../app/catalog'
import { confirmAsk } from '../../components/dialogs'
import { Icon } from '../../components/Icon'
import { type Field, Keypad } from '../../components/Keypad'
import { FIELD_NAME, fieldsFor, RestPicker, SetHead, setLabels, SetLine, SetTypeSheet } from '../../components/SetRowView'
import { Empty, Header, MenuItem, Sheet } from '../../components/ui'
import type { Exercise } from '../../data/catalog'
import { db, getSettings, newId } from '../../db/db'
import type { Routine, RoutineItem, RoutineSet } from '../../db/types'
import { fixSupersets, move, toggleSuperset } from '../../lib/domain'
import { ExercisePicker, muscleText, Thumb } from './ExercisesPage'

export async function createRoutine(): Promise<string> {
  const last = await db.routines.orderBy('order').last()
  const id = newId()
  await db.routines.add({ id, name: '', notes: '', order: (last?.order ?? -1) + 1, items: [], updatedAt: Date.now() })
  return id
}

export function RoutineEditor() {
  const { id = '' } = useParams()
  const [loaded, setLoaded] = useState<Routine | null>()
  useEffect(() => { void db.routines.get(id).then((r) => setLoaded(r ?? null)) }, [id])
  if (loaded === undefined) return null
  if (!loaded) return <><Header title="Rutina" back="/gym" /><Empty>Esta rutina ya no existe.</Empty></>
  return <Editor key={id} initial={loaded} />
}

/** Cada cambio se guarda solo. */
function Editor({ initial }: { initial: Routine }) {
  const go = useNavigate()
  const catalog = useCatalog()
  const settings = useLiveQuery(getSettings)
  const [r, setR] = useState(initial)
  const [adding, setAdding] = useState(false)
  const [menu, setMenu] = useState<string>()
  const [typeOf, setTypeOf] = useState<{ item: string; set: number }>()
  const [cell, setCell] = useState<{ item: string; set: number; field: Field }>()
  const latest = useRef(r)

  const save = (patch: Partial<Routine>) => {
    const next = { ...latest.current, ...patch, updatedAt: Date.now() }
    latest.current = next
    setR(next)
    void db.routines.put(next)
  }
  // Si se sale sin escribir nada, no queda una rutina vacía
  useEffect(() => () => {
    const x = latest.current
    if (!location.hash.includes(x.id) && !x.name.trim() && !x.items.length) void db.routines.delete(x.id)
  }, [])

  const setItems = (items: RoutineItem[]) => save({ items })
  const patchItem = (key: string, patch: Partial<RoutineItem>) =>
    setItems(latest.current.items.map((i) => (i.id === key ? { ...i, ...patch } : i)))
  const patchSet = (key: string, n: number, patch: Partial<RoutineSet>) => {
    const it = latest.current.items.find((i) => i.id === key)!
    const old = it.sets[n]
    // Las series siguientes con el mismo valor lo heredan
    patchItem(key, {
      sets: it.sets.map((s, k) => {
        if (k === n) return { ...s, ...patch }
        if (k < n || s.type !== old.type) return s
        const same = (['kg', 'reps', 'sec'] as const).filter((f) => f in patch && s[f] === old[f])
        return same.length ? { ...s, ...Object.fromEntries(same.map((f) => [f, patch[f]])) } : s
      }),
    })
  }
  const add = (list: Exercise[]) => {
    setItems([...latest.current.items, ...list.map((e): RoutineItem => ({
      id: newId(), exerciseId: e.id, sets: Array.from({ length: 3 }, () => ({ type: 'normal' as const })),
    }))])
    setAdding(false)
  }
  const index = r.items.findIndex((i) => i.id === menu), item = r.items[index]
  const active = cell && r.items.find((i) => i.id === cell.item)
  const fields = active ? fieldsFor(catalog.get(active.exerciseId)?.track ?? 'weight') : []
  const nextCell = () => {
    if (!cell || !active) return
    const f = fields.indexOf(cell.field)
    if (f < fields.length - 1) setCell({ ...cell, field: fields[f + 1] })
    else if (cell.set < active.sets.length - 1) setCell({ ...cell, set: cell.set + 1, field: fields[0] })
    else setCell(undefined)
  }
  const isLast = !!cell && !!active && cell.set === active.sets.length - 1 && cell.field === fields.at(-1)
  const typed = typeOf && r.items.find((i) => i.id === typeOf.item)

  return (
    <>
      <Header title={initial.name ? 'Editar rutina' : 'Nueva rutina'} back><button className="btn small primary" onClick={() => go('/gym')}>Listo</button></Header>
      <div className="form">
        <label>Nombre<input value={r.name} placeholder="Pecho y tríceps" maxLength={60} onChange={(e) => save({ name: e.target.value })} /></label>
      </div>
      {!r.items.length && <Empty>Agrega los ejercicios de esta rutina.</Empty>}
      {r.items.map((it, i) => {
        const e = catalog.get(it.exerciseId), track = e?.track ?? 'weight', labels = setLabels(it.sets)
        return (
          <section key={it.id} className={'card exercise' + (it.superset ? ' superset' : '')}>
            {it.superset && it.superset !== r.items[i - 1]?.superset && <p className="superset-tag"><Icon name="link" size={16} /> Superserie</p>}
            <div className="exercise-head">
              <Thumb e={e} />
              <Link className="grow" to={`/gym/ejercicios/${encodeURIComponent(it.exerciseId)}`}><b>{e?.name ?? 'Ejercicio eliminado'}</b><small>{e && muscleText(e)}</small></Link>
              <button className="icon-btn" aria-label="Opciones" onClick={() => setMenu(it.id)}><Icon name="more" /></button>
            </div>
            <SetHead track={track} />
            {it.sets.map((s, n) => (
              <SetLine key={n} track={track} type={s.type} label={labels[n]} values={s}
                active={cell?.item === it.id && cell.set === n ? cell.field : undefined}
                onType={() => setTypeOf({ item: it.id, set: n })} onField={(field) => setCell({ item: it.id, set: n, field })} />
            ))}
            <button className="btn ghost" onClick={() => patchItem(it.id, { sets: [...it.sets, { ...(it.sets.at(-1) ?? { type: 'normal' as const }) }] })}><Icon name="plus" size={18} /> Agregar serie</button>
          </section>
        )
      })}
      <button className="btn primary big" onClick={() => setAdding(true)}><Icon name="plus" /> Agregar ejercicios</button>

      {adding && <ExercisePicker onDone={add} onClose={() => setAdding(false)} />}
      {item && (
        <Sheet title={catalog.get(item.exerciseId)?.name ?? 'Ejercicio'} onClose={() => setMenu(undefined)}>
          <RestPicker value={item.restSec} fallback={catalog.get(item.exerciseId)?.override?.restSec ?? settings?.restSec ?? 90} onChange={(restSec) => patchItem(item.id, { restSec })} />
          <MenuItem icon="up" disabled={index === 0} onClick={() => setItems(fixSupersets(move(r.items, index, -1)))}>Subir</MenuItem>
          <MenuItem icon="down" disabled={index === r.items.length - 1} onClick={() => setItems(fixSupersets(move(r.items, index, 1)))}>Bajar</MenuItem>
          <MenuItem icon="link" disabled={index === r.items.length - 1} onClick={() => { setItems(toggleSuperset(r.items, index, newId())); setMenu(undefined) }}>
            {item.superset && item.superset === r.items[index + 1]?.superset ? 'Separar del siguiente' : 'Superserie con el siguiente'}</MenuItem>
          <MenuItem icon="trash" danger onClick={() => { setItems(fixSupersets(r.items.filter((x) => x.id !== item.id))); setMenu(undefined) }}>Quitar de la rutina</MenuItem>
        </Sheet>
      )}
      {typeOf && typed && (
        <SetTypeSheet type={typed.sets[typeOf.set].type} onClose={() => setTypeOf(undefined)} onPick={(type) => patchSet(typeOf.item, typeOf.set, { type })}
          onDelete={() => { setCell(undefined); patchItem(typeOf.item, { sets: typed.sets.filter((_, k) => k !== typeOf.set) }) }} />
      )}
      {cell && active && (
        <Keypad key={`${cell.item}-${cell.set}-${cell.field}`} field={cell.field} title={`${FIELD_NAME[cell.field]} objetivo`} value={active.sets[cell.set]?.[cell.field]}
          onChange={(v) => patchSet(cell.item, cell.set, { [cell.field]: v })} next={nextCell} nextLabel={isLast ? 'Listo' : 'Siguiente'} onClose={() => setCell(undefined)} />
      )}
    </>
  )
}

export async function deleteRoutine(r: Routine) {
  if (await confirmAsk({ title: `¿Eliminar «${r.name || 'Sin nombre'}»?`, text: 'Los entrenos que ya hiciste con ella se conservan.', ok: 'Eliminar', danger: true })) await db.routines.delete(r.id)
}
