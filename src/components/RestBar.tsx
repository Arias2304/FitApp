import { useEffect, useState } from 'react'
import { fmtTime } from '../lib/format'
import { adjustRest, stopRest, useRest } from '../lib/rest'

export function useNow(ms: number, on = true) {
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    if (!on) return
    const tick = () => setNow(Date.now())
    tick()
    const id = setInterval(tick, ms)
    return () => clearInterval(id)
  }, [ms, on])
  return now
}

export function RestBar() {
  const rest = useRest()
  const now = useNow(250, !!rest)
  if (!rest) return null
  const left = Math.max(0, Math.ceil((rest.endsAt - now) / 1000))
  if (rest.done) {
    return <div className="rest done" role="status"><strong>¡Siguiente serie!</strong><button className="btn small" onClick={stopRest}>Cerrar</button></div>
  }
  return (
    <div className="rest" role="timer" aria-label="Descanso">
      <i style={{ transform: `scaleX(${Math.min(1, left / rest.total)})` }} />
      <button className="btn small" onClick={() => adjustRest(-15)} aria-label="Quitar 15 segundos">−15</button>
      <strong>{fmtTime(left)}</strong>
      <button className="btn small" onClick={() => adjustRest(15)} aria-label="Sumar 15 segundos">+15</button>
      <button className="btn small" onClick={stopRest}>Saltar</button>
    </div>
  )
}
