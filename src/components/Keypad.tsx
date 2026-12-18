import { useEffect, useRef, useState } from 'react'
import { useBackClose } from '../app/back'
import { fmtTime } from '../lib/format'
import { Icon } from './Icon'

export type Field = 'kg' | 'reps' | 'sec'
const STEP: Record<Field, number> = { kg: 2.5, reps: 1, sec: 5 }
const UNIT: Record<Field, string> = { kg: 'kg', reps: 'reps', sec: 'min:seg' }
const MAX: Record<Field, number> = { kg: 2000, reps: 9999, sec: 359999 }

const toDraft = (f: Field, v?: number) => {
  if (v == null) return ''
  if (f !== 'sec') return String(v).replace('.', ',')
  return String(Math.floor(v / 60) * 100 + (v % 60))
}
/** El tiempo se escribe como en un microondas: 130 es 1:30. */
const toValue = (f: Field, d: string): number | undefined => {
  if (!/\d/.test(d)) return undefined
  const n = Number(d.replace(',', '.'))
  return f === 'sec' ? Math.floor(n / 100) * 60 + (n % 100) : n
}

/** Teclado propio: teclas grandes y sin que el del sistema tape la pantalla. Usar con `key` por campo. */
export function Keypad({ field, title, value, onChange, next, nextLabel, onClose }: {
  field: Field; title: string; value?: number; onChange: (v: number | undefined) => void
  next: () => void; nextLabel: string; onClose: () => void
}) {
  const [draft, setDraft] = useState(() => toDraft(field, value))
  const [fresh, setFresh] = useState(true) // la primera tecla reemplaza el valor anterior
  useBackClose(true, onClose)

  const put = (d: string) => {
    const v = toValue(field, d)
    if (v != null && v > MAX[field]) return
    setDraft(d)
    setFresh(false)
    onChange(v)
  }
  const press = (k: string) => {
    const d = fresh ? '' : draft
    if (k === '⌫') return put(fresh ? '' : draft.slice(0, -1))
    if (k === ',') return field === 'kg' && !d.includes(',') ? put((d || '0') + ',') : undefined
    if (/,\d\d$/.test(d)) return
    put(d === '0' ? k : d + k)
  }
  const step = (dir: 1 | -1) => {
    const v = Math.max(0, Math.round(((toValue(field, draft) ?? 0) + dir * STEP[field]) * 100) / 100)
    put(toDraft(field, v))
    setFresh(true)
  }
  const keys = useRef((_: KeyboardEvent) => {})
  useEffect(() => {
    keys.current = (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || (e.target as HTMLElement).closest?.('input, textarea, .sheet')) return
      if (/^\d$/.test(e.key)) press(e.key)
      else if (e.key === ',' || e.key === '.') press(',')
      else if (e.key === 'Backspace') press('⌫')
      else if (e.key === 'Enter' || e.key === 'Tab') next()
      else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') step(e.key === 'ArrowUp' ? 1 : -1)
      else return
      e.preventDefault()
    }
  })
  useEffect(() => {
    const fn = (e: KeyboardEvent) => keys.current(e)
    window.addEventListener('keydown', fn)
    document.body.classList.add('with-keypad')
    return () => { window.removeEventListener('keydown', fn); document.body.classList.remove('with-keypad') }
  }, [])

  const shown = field === 'sec' && draft ? fmtTime(toValue('sec', draft) ?? 0) : draft || '–'
  return (
    <div className="keypad" role="group" aria-label={title}>
      <div className="keypad-head">
        <span className="muted">{title}</span>
        <output className={fresh ? 'fresh' : ''}>{shown} <small>{UNIT[field]}</small></output>
        <button className="icon-btn" aria-label="Cerrar teclado" onClick={onClose}><Icon name="down" /></button>
      </div>
      <div className="keys">
        {['1', '2', '3'].map((k) => <button key={k} onClick={() => press(k)}>{k}</button>)}
        <button className="soft" onClick={() => step(1)}>+{String(STEP[field]).replace('.', ',')}</button>
        {['4', '5', '6'].map((k) => <button key={k} onClick={() => press(k)}>{k}</button>)}
        <button className="soft" onClick={() => step(-1)}>−{String(STEP[field]).replace('.', ',')}</button>
        {['7', '8', '9'].map((k) => <button key={k} onClick={() => press(k)}>{k}</button>)}
        <button className="soft" aria-label="Borrar" onClick={() => press('⌫')}><Icon name="backspace" /></button>
        <button disabled={field !== 'kg'} aria-label="Coma" onClick={() => press(',')}>{field === 'kg' ? ',' : ''}</button>
        <button onClick={() => press('0')}>0</button>
        <button className="go" onClick={next}>{nextLabel}</button>
      </div>
    </div>
  )
}
