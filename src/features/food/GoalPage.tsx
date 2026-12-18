import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Header } from '../../components/ui'
import { db } from '../../db/db'
import { lastWeight, saveGoal } from '../../db/food'
import type { ActivityLevel, Aim, NutritionGoal, Profile } from '../../db/types'
import { fmtNum, isoDay, numText, parseNum } from '../../lib/format'
import { ACTIVITY, ageOn, AIMS, goalOn, macroKcal, MACROS, NUTRIENTS, suggestGoal } from '../../lib/nutrition'

export function GoalPage() {
  const data = useLiveQuery(async () => {
    const [profile, goals, weight] = await Promise.all([db.profile.get('me'), db.nutritionGoals.toArray(), lastWeight()])
    return { profile, goal: goalOn(goals, isoDay()), kg: weight?.weightKg }
  })
  return data ? <Form {...data} /> : null
}

function Form({ profile, goal, kg }: { profile?: Profile; goal?: NutritionGoal; kg?: number }) {
  const go = useNavigate()
  const [c, setC] = useState({
    sex: profile?.sex ?? ('' as 'male' | 'female' | ''), birthDate: profile?.birthDate ?? '', height: numText(profile?.heightCm), weight: numText(kg),
    activity: goal?.activity ?? ('' as ActivityLevel | ''), aim: goal?.aim ?? ('keep' as Aim), adjust: String(goal?.adjust ?? 300),
  })
  const result = (x: typeof c) => {
    const w = parseNum(x.weight), cm = parseNum(x.height), adjust = x.aim === 'keep' ? 0 : parseNum(x.adjust)
    if (!x.sex || !x.birthDate || !x.activity || w == null || cm == null || adjust == null) return undefined
    const age = ageOn(x.birthDate, isoDay())
    if (!(w >= 25 && w <= 400)) return 'Revisa el peso en kg.'
    if (!(cm >= 80 && cm <= 250)) return 'Revisa la estatura en cm.'
    if (age < 0 || age > 120) return 'Revisa la fecha de nacimiento.'
    if (age < 18) return 'Esta fórmula es para personas adultas. Puedes escribir una meta que te haya dado un profesional.'
    if (adjust > 1000) return 'Usa un ajuste de 1.000 kcal como máximo.'
    return { ...suggestGoal({ sex: x.sex, kg: w, cm, age, activity: x.activity, aim: x.aim, adjust }) }
  }
  const calc = result(c)
  const [target, setTarget] = useState({ kcal: numText(goal?.kcal), protein: numText(goal?.protein), carbs: numText(goal?.carbs), fat: numText(goal?.fat) })
  const [error, setError] = useState('')
  // Al cambiar un dato del cálculo, la meta se recalcula; después se puede ajustar a mano.
  const apply = (r: typeof calc) => {
    if (r && typeof r === 'object') setTarget({ kcal: String(r.kcal), protein: String(r.protein), carbs: String(r.carbs), fat: String(r.fat) })
  }
  const change = (patch: Partial<typeof c>) => {
    const next = { ...c, ...patch }
    setC(next)
    apply(result(next))
  }
  const [kcal, protein, carbs, fat] = [target.kcal, target.protein, target.carbs, target.fat].map(parseNum)
  const full = kcal != null && protein != null && carbs != null && fat != null
  const fromMacros = full ? Math.round(macroKcal({ protein, carbs, fat })) : 0
  const save = async () => {
    if (!full || !(kcal >= 500 && kcal <= 10000)) return setError('Completa calorías, proteína, carbohidratos y grasa.')
    const w = parseNum(c.weight), cm = parseNum(c.height)
    const changed = c.sex !== (profile?.sex ?? '') || c.birthDate !== (profile?.birthDate ?? '') || cm !== profile?.heightCm
    const valid = (!c.birthDate || c.birthDate <= isoDay()) && (cm == null || (cm >= 80 && cm <= 250)) && (w == null || (w >= 25 && w <= 400))
    if (!valid) return setError('Revisa el peso, la estatura y la fecha de nacimiento.')
    await saveGoal({ kcal, protein, carbs, fat, activity: c.activity || undefined, aim: c.aim, adjust: parseNum(c.adjust) }, w,
      changed ? { sex: c.sex || undefined, birthDate: c.birthDate || undefined, heightCm: cm } : undefined)
    go('/alimentacion', { replace: true })
  }
  return (
    <>
      <Header title="Mi meta" back="/alimentacion" />
      <form className="form" onSubmit={(e) => { e.preventDefault(); void save() }}>
        <section className="card form"><h2>Mis datos</h2>
          <div className="row">
            <label>Sexo<select value={c.sex} onChange={(e) => change({ sex: e.target.value as 'male' | 'female' | '' })}><option value="">Elegir</option><option value="male">Hombre</option><option value="female">Mujer</option></select></label>
            <label>Nacimiento<input type="date" max={isoDay()} value={c.birthDate} onChange={(e) => change({ birthDate: e.target.value })} /></label>
          </div>
          <div className="row">
            <label>Peso (kg)<input inputMode="decimal" value={c.weight} onChange={(e) => change({ weight: e.target.value })} /></label>
            <label>Estatura (cm)<input inputMode="decimal" value={c.height} onChange={(e) => change({ height: e.target.value })} /></label>
          </div>
          <label>Actividad<select value={c.activity} onChange={(e) => change({ activity: e.target.value as ActivityLevel | '' })}><option value="">Elegir</option>
            {Object.entries(ACTIVITY).map(([k, a]) => <option key={k} value={k}>{a.name}: {a.hint.toLowerCase()}</option>)}</select></label>
          <div className="segments small" role="group" aria-label="Objetivo de peso">
            {(Object.entries(AIMS) as [Aim, string][]).map(([k, label]) => <button type="button" key={k} aria-pressed={c.aim === k} onClick={() => change({ aim: k })}>{label}</button>)}
          </div>
          {c.aim !== 'keep' && <label>{c.aim === 'lose' ? 'Restar' : 'Sumar'} cada día (kcal)<input inputMode="numeric" value={c.adjust} onChange={(e) => change({ adjust: e.target.value })} /></label>}
          {calc == null && <p className="note">Completa tus datos para calcular la meta, o escríbela abajo.</p>}
          {typeof calc === 'string' && <p className="error" role="alert">{calc}</p>}
          {typeof calc === 'object' && <>
            <div className="stats compact"><div><small>En reposo</small><strong>{fmtNum(calc.rest)} kcal</strong></div><div><small>Con actividad</small><strong>{fmtNum(calc.spend)} kcal</strong></div></div>
            {(['kcal', 'protein', 'carbs', 'fat'] as const).some((k) => String(calc[k]) !== target[k])
              && <button type="button" className="btn" onClick={() => apply(calc)}>Usar el cálculo: {fmtNum(calc.kcal)} kcal</button>}
            {calc.kcal < calc.rest && <p className="warn-text">Esta meta queda por debajo de tu gasto en reposo. Considera un ajuste menor o consulta a un profesional.</p>}
          </>}
        </section>
        <section className="card form"><h2>Meta diaria</h2>
          <label>Calorías (kcal)<input inputMode="numeric" value={target.kcal} onChange={(e) => setTarget({ ...target, kcal: e.target.value })} /></label>
          <div className="row">
            {MACROS.map((k) => <label key={k}>{k === 'carbs' ? 'Carbos' : NUTRIENTS[k].name} (g)<input inputMode="numeric" value={target[k]} onChange={(e) => setTarget({ ...target, [k]: e.target.value })} /></label>)}
          </div>
          {full && <p className={Math.abs(fromMacros - kcal) > 50 ? 'warn-text' : 'note'}>Los macros suman {fmtNum(fromMacros)} kcal{Math.abs(fromMacros - kcal) > 50 ? ', distinto de tus calorías.' : '.'}</p>}
        </section>
        {error && <p className="error" role="alert">{error}</p>}
        <button className="btn primary big">Guardar meta</button>
        <p className="note">Rige desde hoy; los días anteriores conservan la suya. Es una estimación general (Mifflin-St Jeor), no una indicación médica.</p>
      </form>
    </>
  )
}
