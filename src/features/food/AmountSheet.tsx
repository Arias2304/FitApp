import { useLiveQuery } from 'dexie-react-hooks'
import { type ReactNode, useState } from 'react'
import { Link } from 'react-router-dom'
import { Icon } from '../../components/Icon'
import { Sheet } from '../../components/ui'
import type { Food } from '../../data/foods'
import { amountOf, lastAmount, saveFoodOverride } from '../../db/food'
import type { Amount, Nutrients } from '../../db/types'
import { fmtNum, fmtNum1, numText, parseNum } from '../../lib/format'
import { KEYS, NUTRIENTS, scale } from '../../lib/nutrition'

export const kcalText = (n: number) => `${fmtNum(Math.round(n))} kcal`
export const amountText = (a: Pick<Amount, 'qty' | 'unit' | 'base' | 'grams'>) =>
  a.unit === a.base ? `${fmtNum1(a.qty)} ${a.base}` : `${fmtNum(a.qty)} × ${a.unit} (${fmtNum(Math.round(a.grams))} ${a.base})`

export function NutrientTable({ values, missing }: { values: Nutrients; missing?: Set<keyof Nutrients> }) {
  return (
    <dl className="nutrients">
      {KEYS.map((k) => (
        <div key={k} className={k === 'satFat' || k === 'sugar' || k === 'fiber' ? 'sub' : ''}>
          <dt>{NUTRIENTS[k].name}</dt>
          <dd>{values[k] == null ? <span className="muted">sin dato</span>
            : `${k === 'kcal' || k === 'sodium' ? fmtNum(Math.round(values[k])) : fmtNum1(values[k])} ${NUTRIENTS[k].unit}${missing?.has(k) ? ' *' : ''}`}</dd>
        </div>
      ))}
    </dl>
  )
}

interface Props {
  food: Food; initial?: Amount; okLabel: string; children?: ReactNode
  /** Oculta el enlace para editar el alimento, que saldría de una pantalla sin guardar */
  stay?: boolean
  onSave: (a: Amount) => void; onClose: () => void
}
/** Elige la cantidad. Propone la última que se usó de ese alimento. */
export function AmountSheet(p: Props) {
  const last = useLiveQuery(async () => ({ amount: p.initial ?? await lastAmount(p.food.id) }), [p.food.id])
  return last ? <AmountForm {...p} start={last.amount} /> : null
}

function AmountForm({ food, initial, start, okLabel, children, stay, onSave, onClose }: Props & { start?: Amount }) {
  const units = [{ name: food.base, grams: 1 }, ...food.units]
  const known = start && units.some((u) => u.name === start.unit)
  const [unit, setUnit] = useState<string>(known ? start.unit : food.base)
  const [text, setText] = useState(numText(known ? start.qty : start?.grams ?? 100))
  const [naming, setNaming] = useState<string>()
  const isBase = unit === food.base
  const qty = parseNum(text)
  const amount = qty != null && qty > 0 ? amountOf(food, qty, unit) : undefined
  const ok = amount != null && amount.grams <= 10000
  // Al editar se conservan los valores con que se anotó, aunque el alimento haya cambiado después.
  const per = initial?.per ?? food.per
  const step = (d: number) => setText(numText(Math.max(0, (qty ?? 0) + d * (isBase ? 10 : 0.5))))
  const change = (name: string) => {
    const grams = amount?.grams
    setUnit(name)
    setText(name === food.base ? numText(grams ?? 100) : '1')
  }
  return (
    <Sheet title={food.name} onClose={onClose}>
      <p className="note">{food.name !== food.originalName && <>{food.originalName} · </>}{[food.brand, food.source].filter(Boolean).join(' · ')}</p>
      <form className="form" onSubmit={(e) => { e.preventDefault(); if (ok) onSave({ ...amount, per }) }}>
        <div className="stepper">
          <button type="button" className="btn" aria-label="Menos" onClick={() => step(-1)}>−</button>
          <input aria-label="Cantidad" inputMode="decimal" value={text} onChange={(e) => setText(e.target.value)} onFocus={(e) => e.target.select()} />
          <button type="button" className="btn" aria-label="Más" onClick={() => step(1)}>+</button>
        </div>
        <label>Medida<select value={unit} onChange={(e) => change(e.target.value)}>
          {units.map((u) => <option key={u.name} value={u.name}>{u.name === food.base ? (food.base === 'g' ? 'gramos' : 'mililitros') : `${u.name} (${fmtNum1(u.grams)} ${food.base})`}</option>)}
        </select></label>
        {children}
        {!ok && <p className="error" role="alert">Escribe una cantidad entre 0 y 10.000 {food.base}.</p>}
        <button className="btn primary big" disabled={!ok}>{okLabel}{ok && ` · ${kcalText((per.kcal * amount.grams) / 100)}`}</button>
      </form>
      {ok && <NutrientTable values={scale(per, amount.grams)} />}
      {naming == null ? (
        <div className="row">
          <button className="btn small" aria-pressed={food.favorite} onClick={() => void saveFoodOverride(food.id, { favorite: !food.favorite })}>
            <Icon name="star" size={18} />{food.favorite ? 'Quitar favorito' : 'Favorito'}</button>
          {food.custom ? !stay && <Link className="btn small" to={`/alimentacion/alimentos/${food.id}`}><Icon name="edit" size={18} />Editar</Link>
            : <button className="btn small" onClick={() => setNaming(food.name)}><Icon name="edit" size={18} />Cambiar nombre</button>}
        </div>
      ) : (
        <form className="form" onSubmit={async (e) => { e.preventDefault(); await saveFoodOverride(food.id, { nameEs: naming.trim() || undefined }); setNaming(undefined) }}>
          <label>Nombre en español<input value={naming} maxLength={120} onChange={(e) => setNaming(e.target.value)} /></label>
          <p className="note">Déjalo vacío para volver al nombre inicial.</p>
          <button className="btn">Guardar nombre</button>
        </form>
      )}
    </Sheet>
  )
}
