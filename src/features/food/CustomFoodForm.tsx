import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { confirmAsk } from '../../components/dialogs'
import { Icon } from '../../components/Icon'
import { Header } from '../../components/ui'
import { db, newId } from '../../db/db'
import type { CustomFood, FoodUnit, Nutrients } from '../../db/types'
import { numText, parseNum } from '../../lib/format'
import { KEYS, macroKcal, NUTRIENTS } from '../../lib/nutrition'

const REQUIRED = ['kcal', 'protein', 'carbs', 'fat'] as const

export function CustomFoodForm() {
  const { id = 'nuevo' } = useParams()
  const data = useLiveQuery(async () => ({ id, food: await db.foods.get(id) }), [id])
  if (!data || data.id !== id) return null
  if (id !== 'nuevo' && !data.food) return <Navigate to="/alimentacion/mis-alimentos" replace />
  return <Form key={id} food={data.food} />
}

function Form({ food }: { food?: CustomFood }) {
  const go = useNavigate()
  const [params] = useSearchParams()
  const [name, setName] = useState(food?.name ?? params.get('nombre') ?? '')
  const [brand, setBrand] = useState(food?.brand ?? '')
  const [base, setBase] = useState(food?.base ?? 'g')
  const [perServing, setPerServing] = useState(false)
  const [size, setSize] = useState('')
  const [values, setValues] = useState(() => Object.fromEntries(KEYS.map((k) => [k, numText(food?.per[k])])) as Record<keyof Nutrients, string>)
  const [units, setUnits] = useState<{ name: string; grams: string }[]>(food?.units.map((u) => ({ name: u.name, grams: numText(u.grams) })) ?? [])
  const [error, setError] = useState('')

  const save = async () => {
    if (!name.trim()) return setError('Escribe el nombre.')
    const serving = perServing ? parseNum(size) : 100
    if (!serving) return setError('Escribe el tamaño de la porción.')
    const per = {} as Nutrients
    for (const k of KEYS) {
      const v = parseNum(values[k])
      if (v == null) {
        if (values[k].trim()) return setError(`Revisa ${NUTRIENTS[k].name.toLowerCase()}: escribe solo el número.`)
        if ((REQUIRED as readonly string[]).includes(k)) return setError(`Falta ${NUTRIENTS[k].name.toLowerCase()}. Si la etiqueta dice cero, escribe 0.`)
        continue
      }
      // Sin cambios al editar: se conserva el valor exacto en vez del redondeado que se muestra.
      per[k] = !perServing && food?.per[k] != null && values[k] === numText(food.per[k]) ? food.per[k] : (v / serving) * 100
    }
    if (base === 'g' && per.protein + per.carbs + per.fat > 105) return setError('Los macros suman más que el peso. Revisa si los valores son por 100 g o por porción.')
    if (base === 'g' && per.kcal > 950) return setError('Son demasiadas calorías para 100 g. Revisa si los valores son por 100 g o por porción.')
    const good: FoodUnit[] = []
    for (const u of units) {
      const grams = parseNum(u.grams), label = u.name.trim()
      if (!label && !u.grams.trim()) continue
      if (!label || !grams) return setError('Cada medida necesita un nombre y su peso.')
      if (label === base || good.some((g) => g.name === label)) return setError(`La medida «${label}» está repetida.`)
      good.push({ name: label, grams })
    }
    if (perServing && !good.some((u) => u.name === 'porción')) good.unshift({ name: 'porción', grams: serving })
    // Solo un aviso: la fibra y los polialcoholes explican diferencias normales.
    const expected = macroKcal(per)
    if (Math.abs(expected - per.kcal) > Math.max(40, per.kcal * 0.3) && !(await confirmAsk({
      title: 'Revisa las calorías', text: `Con esos macros serían cerca de ${Math.round(expected)} kcal por 100 ${base}, y anotaste ${Math.round(per.kcal)}. Puede ser correcto si lleva alcohol, fibra o edulcorantes.`,
      ok: 'Guardar así', cancel: 'Corregir',
    }))) return
    await db.foods.put({ id: food?.id ?? newId(), name: name.trim(), brand: brand.trim(), base, per, units: good, archived: false, updatedAt: Date.now() })
    go(-1)
  }
  const remove = async () => {
    if (!(await confirmAsk({ title: '¿Eliminar este alimento?', text: 'Ya no saldrá al buscar. Lo que anotaste en el diario se conserva.', ok: 'Eliminar', danger: true }))) return
    await db.foods.update(food!.id, { archived: true, updatedAt: Date.now() })
    go(-1)
  }
  return (
    <>
      <Header title={food ? 'Editar alimento' : 'Nuevo alimento'} back />
      <form className="form" onSubmit={(e) => { e.preventDefault(); void save() }}>
        <label>Nombre<input value={name} maxLength={120} onChange={(e) => setName(e.target.value)} /></label>
        <label>Marca (opcional)<input value={brand} maxLength={80} onChange={(e) => setBrand(e.target.value)} /></label>
        <div className="segments" role="group" aria-label="Se mide en">
          <button type="button" aria-pressed={base === 'g'} onClick={() => setBase('g')}>Gramos</button>
          <button type="button" aria-pressed={base === 'ml'} onClick={() => setBase('ml')}>Mililitros</button>
        </div>
        <section className="card form"><h2>Valores de la etiqueta</h2>
          <div className="segments small" role="group" aria-label="Los valores son por">
            <button type="button" aria-pressed={!perServing} onClick={() => setPerServing(false)}>Por 100 {base}</button>
            <button type="button" aria-pressed={perServing} onClick={() => setPerServing(true)}>Por porción</button>
          </div>
          {perServing && <label>Tamaño de la porción ({base})<input inputMode="decimal" value={size} onChange={(e) => setSize(e.target.value)} /></label>}
          <div className="grid2">
            {KEYS.map((k) => (
              <label key={k}>{NUTRIENTS[k].name} ({NUTRIENTS[k].unit}){!(REQUIRED as readonly string[]).includes(k) && ' · opcional'}
                <input inputMode="decimal" value={values[k]} onChange={(e) => setValues({ ...values, [k]: e.target.value })} /></label>
            ))}
          </div>
        </section>
        <section className="card form"><h2>Medidas (opcional)</h2>
          {units.map((u, i) => (
            <div className="unit-row" key={i}>
              <input aria-label="Nombre de la medida" placeholder="unidad, taza, tajada…" value={u.name} maxLength={40} onChange={(e) => setUnits(units.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))} />
              <input aria-label={`Peso en ${base}`} placeholder={base} inputMode="decimal" value={u.grams} onChange={(e) => setUnits(units.map((x, j) => (j === i ? { ...x, grams: e.target.value } : x)))} />
              <button type="button" className="icon-btn" aria-label="Quitar medida" onClick={() => setUnits(units.filter((_, j) => j !== i))}><Icon name="close" /></button>
            </div>
          ))}
          <button type="button" className="btn" onClick={() => setUnits([...units, { name: '', grams: '' }])}><Icon name="plus" size={20} />Agregar medida</button>
        </section>
        {error && <p className="error" role="alert">{error}</p>}
        <button className="btn primary big">Guardar alimento</button>
        {food && <button type="button" className="btn danger-text" onClick={remove}><Icon name="trash" size={20} />Eliminar alimento</button>}
      </form>
    </>
  )
}
