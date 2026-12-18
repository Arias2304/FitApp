import { useSyncExternalStore } from 'react'
import { Sheet } from './ui'

interface Ask { title: string; text?: string; ok: string; cancel?: string; danger?: boolean; answer: (v: boolean) => void }
let ask: Ask | null = null
const listeners = new Set<() => void>()
const show = (a: Ask | null) => { ask = a; listeners.forEach((f) => f()) }

export const confirmAsk = (o: Omit<Ask, 'answer'>) =>
  new Promise<boolean>((resolve) => {
    ask?.answer(false)
    show({ cancel: 'Cancelar', ...o, answer: (v) => { show(null); resolve(v) } })
  })
export const tell = (title: string, text?: string) => confirmAsk({ title, text, ok: 'Entendido', cancel: undefined })

export function DialogHost() {
  const a = useSyncExternalStore((f) => { listeners.add(f); return () => { listeners.delete(f) } }, () => ask)
  if (!a) return null
  return (
    <Sheet key={a.title} title={a.title} onClose={() => a.answer(false)}>
      {a.text && <p className="muted">{a.text}</p>}
      <div className="row">
        {a.cancel && <button className="btn ghost" onClick={() => a.answer(false)}>{a.cancel}</button>}
        <button className={'btn ' + (a.danger ? 'danger' : 'primary')} onClick={() => a.answer(true)}>{a.ok}</button>
      </div>
    </Sheet>
  )
}
