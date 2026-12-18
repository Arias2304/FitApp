import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { Navigate, useLocation, useNavigate, useParams } from 'react-router-dom'
import { useBackClose } from '../../app/back'
import { confirmAsk } from '../../components/dialogs'
import { Icon } from '../../components/Icon'
import { Empty } from '../../components/ui'
import type { Food } from '../../data/foods'
import { db, newId } from '../../db/db'
import { refresh } from '../../db/food'
import type { Amount, Meal } from '../../db/types'
import { fmtNum } from '../../lib/format'
import { total } from '../../lib/nutrition'
import { AmountSheet, amountText, kcalText } from './AmountSheet'
import { FoodPicker } from './FoodPicker'
import { useFoods } from './foods'

export function MealEditor() {
  const { id = 'nueva' } = useParams()
  const state = useLocation().state as { items?: Amount[] } | null
  const data = useLiveQuery(async () => ({ id, meal: await db.meals.get(id) }), [id])
  if (!data || data.id !== id) return null
  if (id !== 'nueva' && !data.meal) return <Navigate to="/alimentacion/mis-alimentos" replace />
  return <Editor key={id} meal={data.meal} start={data.meal?.items ?? state?.items ?? []} />
}

function Editor({ meal, start }: { meal?: Meal; start: Amount[] }) {
  const foods = useFoods()
  const go = useNavigate()
  const [name, setName] = useState(meal?.name ?? '')
  const [items, setItems] = useState(() => start.map((i) => refresh(i, foods)))
  const [picking, setPicking] = useState(false)
  const [edit, setEdit] = useState<{ food: Food; index?: number }>()
  const [error, setError] = useState('')
  const [first] = useState(() => JSON.stringify([name, meal ? items : []]))
  const dirty = JSON.stringify([name, items]) !== first
  const leave = async () => {
    if (!dirty || await confirmAsk({ title: '¿Salir sin guardar?', text: 'Se perderán los cambios de esta comida.', ok: 'Salir', cancel: 'Seguir editando', danger: true })) go(-1)
  }
  useBackClose(dirty, () => void leave())
  useBackClose(picking, () => setPicking(false))
  const { sum } = total(items)
  const save = async () => {
    if (!name.trim()) return setError('Escribe un nombre.')
    if (!items.length) return setError('Agrega al menos un alimento.')
    await db.meals.put({ id: meal?.id ?? newId(), name: name.trim(), items, updatedAt: Date.now() })
    go(-1)
  }
  const remove = async () => {
    if (!(await confirmAsk({ title: '¿Eliminar esta comida?', text: 'Lo que anotaste en el diario se conserva.', ok: 'Eliminar', danger: true }))) return
    await db.meals.delete(meal!.id)
    go(-1)
  }
  return (
    <>
      <header className="top"><button className="icon-btn" aria-label="Volver" onClick={leave}><Icon name="back" /></button><h1>{meal ? 'Editar comida' : 'Nueva comida'}</h1></header>
      <div className="form"><label>Nombre<input value={name} maxLength={80} placeholder="Desayuno de siempre" onChange={(e) => setName(e.target.value)} /></label></div>
      <section className="card slot">
        <div className="split"><h2>Alimentos</h2><span className="muted">{items.length > 0 && kcalText(sum.kcal)}</span></div>
        {items.map((a, index) => {
          const food = foods.get(a.foodId)
          return (
            <div className="entry-line" key={index}>
              <button className="entry" disabled={!food} onClick={() => setEdit({ food: food!, index })}>
                <span className="grow"><b>{a.name}</b><small>{amountText(a)}</small></span><span>{kcalText((a.per.kcal * a.grams) / 100)}</span>
              </button>
              <button className="icon-btn" aria-label={`Quitar ${a.name}`} onClick={() => setItems(items.filter((_, j) => j !== index))}><Icon name="close" size={20} /></button>
            </div>
          )
        })}
        {!items.length && <Empty>Agrega lo que lleva esta comida.</Empty>}
        {items.length > 0 && <p className="muted">Proteína {fmtNum(Math.round(sum.protein))} g · Carbohidratos {fmtNum(Math.round(sum.carbs))} g · Grasa {fmtNum(Math.round(sum.fat))} g</p>}
        <button className="btn" onClick={() => setPicking(true)}><Icon name="plus" size={20} />Agregar alimento</button>
      </section>
      {error && <p className="error" role="alert">{error}</p>}
      <button className="btn primary big" onClick={save}>Guardar comida</button>
      {meal && <button className="btn danger-text" onClick={remove}><Icon name="trash" size={20} />Eliminar comida</button>}
      {picking && (
        <div className="overlay">
          <header className="top"><button className="icon-btn" aria-label="Volver" onClick={() => setPicking(false)}><Icon name="back" /></button><h1>Agregar alimento</h1></header>
          <FoodPicker create={false} onPick={(food) => setEdit({ food })} />
        </div>
      )}
      {edit && (
        <AmountSheet stay food={edit.food} initial={edit.index != null ? items[edit.index] : undefined} okLabel={edit.index != null ? 'Guardar' : 'Agregar'} onClose={() => setEdit(undefined)}
          onSave={(a) => { setItems(edit.index != null ? items.map((x, j) => (j === edit.index ? a : x)) : [...items, a]); setEdit(undefined); setPicking(false); setError('') }} />
      )}
    </>
  )
}
