import { useLiveQuery } from 'dexie-react-hooks'
import { type ReactNode, useDeferredValue, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Icon } from '../../components/Icon'
import { Empty } from '../../components/ui'
import { type Food, searchFoods } from '../../data/foods'
import { recentFoodIds } from '../../db/food'
import { fmtNum, fmtNum1 } from '../../lib/format'
import { useFoods } from './foods'

export const FoodRow = ({ food, onClick }: { food: Food; onClick: () => void }) => (
  <button className="item food" onClick={onClick}>
    <span className="grow">
      <b>{food.name}</b>
      {food.name !== food.originalName && <small className="original">{food.originalName}</small>}
      {food.brand && <small>{food.brand}</small>}
      <small>P {fmtNum1(food.per.protein)} · C {fmtNum1(food.per.carbs)} · G {fmtNum1(food.per.fat)}</small>
    </span>
    <span className="kcal"><strong>{fmtNum(Math.round(food.per.kcal))}</strong><small>kcal/100 {food.base}</small></span>
  </button>
)

type View = 'recent' | 'favorites' | 'mine' | 'meals'
/** Buscador de alimentos. `meals` agrega la pestaña de comidas guardadas; sin `create` no ofrece salir a crear uno. */
export function FoodPicker({ onPick, meals, create = true }: { onPick: (f: Food) => void; meals?: ReactNode; create?: boolean }) {
  const foods = useFoods()
  const [text, setText] = useState('')
  const [view, setView] = useState<View>('recent')
  const query = useDeferredValue(text)
  const found = useMemo(() => searchFoods(foods.values(), query), [foods, query])
  const recent = useLiveQuery(() => recentFoodIds())
  const list = useMemo(() => {
    if (view === 'recent') return (recent ?? []).map((id) => foods.get(id)).filter((f): f is Food => !!f && !f.archived)
    return [...foods.values()].filter((f) => !f.archived && (view === 'mine' ? f.custom : f.favorite)).sort((a, b) => a.name.localeCompare(b.name, 'es'))
  }, [foods, view, recent])
  const searching = query.trim() !== ''
  const pick = (f: Food) => { onPick(f); setText('') }
  return (
    <>
      <label className="search"><Icon name="search" size={20} />
        <input type="search" placeholder="Buscar: arroz, pechuga, huevo…" aria-label="Buscar alimento" value={text} onChange={(e) => setText(e.target.value)} /></label>
      {searching ? (
        <div className="list">
          {found.map((f) => <FoodRow key={f.id} food={f} onClick={() => pick(f)} />)}
          {!found.length && <Empty>No hay resultados. Prueba con otra palabra, o escríbelo en inglés.</Empty>}
          {create && <Link className="btn" to={`/alimentacion/alimentos/nuevo?nombre=${encodeURIComponent(query.trim())}`}><Icon name="plus" size={20} />Crear alimento propio</Link>}
        </div>
      ) : (
        <>
          <div className="segments">
            {([['recent', 'Recientes'], ['favorites', 'Favoritos'], ['mine', 'Míos'], ...(meals ? [['meals', 'Comidas']] : [])] as [View, string][]).map(([k, label]) => (
              <button key={k} aria-pressed={view === k} onClick={() => setView(k)}>{label}</button>
            ))}
          </div>
          {view === 'meals' ? meals : (
            <div className="list">
              {list.map((f) => <FoodRow key={f.id} food={f} onClick={() => pick(f)} />)}
              {!list.length && recent && <Empty>{view === 'recent' ? 'Aquí verás lo último que anotes. Empieza buscando un alimento.' : view === 'favorites' ? 'Marca alimentos como favoritos para tenerlos a mano.' : 'Crea aquí los alimentos que no encuentres, con los datos de su etiqueta.'}</Empty>}
              {create && view === 'mine' && <Link className="btn" to="/alimentacion/alimentos/nuevo"><Icon name="plus" size={20} />Crear alimento</Link>}
            </div>
          )}
        </>
      )}
    </>
  )
}
