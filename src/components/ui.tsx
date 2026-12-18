import { type ReactNode, useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { NavLink, useNavigate } from 'react-router-dom'
import { useBackClose } from '../app/back'
import { Icon, type IconName } from './Icon'

export function Header({ title, back, children }: { title: ReactNode; back?: string | true; children?: ReactNode }) {
  const go = useNavigate()
  return (
    <header className="top">
      {back && (
        <button className="icon-btn" aria-label="Volver"
          onClick={() => (back === true && history.length > 1 ? go(-1) : go(back === true ? '/gym' : back))}><Icon name="back" /></button>
      )}
      <h1>{title}</h1>
      {children}
    </header>
  )
}
export const GymTabs = () => (
  <nav className="segments" aria-label="Gym">
    <NavLink to="/gym" end>Entrenar</NavLink>
    <NavLink to="/gym/ejercicios" end>Ejercicios</NavLink>
    <NavLink to="/gym/historial" end>Historial</NavLink>
  </nav>
)

export const FoodTabs = () => (
  <nav className="segments" aria-label="Alimentación">
    <NavLink to="/alimentacion" end>Diario</NavLink>
    <NavLink to="/alimentacion/mis-alimentos" end>Mis alimentos</NavLink>
    <NavLink to="/alimentacion/semana" end>Semana</NavLink>
  </nav>
)

export const BodyTabs = () => (
  <nav className="segments" aria-label="Medidas">
    <NavLink to="/medidas" end>Resumen</NavLink>
    <NavLink to="/medidas/historial" end>Historial</NavLink>
  </nav>
)

export function Sheet({ title, onClose, children }: { title: ReactNode; onClose: () => void; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null)
  useBackClose(true, onClose)
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null
    box.current?.focus()
    return () => before?.focus?.({ preventScroll: true })
  }, [])
  return createPortal(
    <div className="backdrop" onClick={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <div className="sheet" role="dialog" aria-modal="true" tabIndex={-1} ref={box}>
        <div className="sheet-head"><h2>{title}</h2><button className="icon-btn" aria-label="Cerrar" onClick={onClose}><Icon name="close" /></button></div>
        {children}
      </div>
    </div>, document.body)
}
export const MenuItem = ({ icon, children, danger, disabled, onClick }: {
  icon: IconName; children: ReactNode; danger?: boolean; disabled?: boolean; onClick: () => void
}) => (
  <button className={'menu-item' + (danger ? ' danger' : '')} disabled={disabled} onClick={onClick}><Icon name={icon} size={22} /><span>{children}</span></button>
)
export function Chips<T extends string>({ options, value, onToggle }: {
  options: [T, string][]; value: readonly T[]; onToggle: (v: T) => void
}) {
  return (
    <div className="chips">
      {options.map(([k, label]) => (
        <button key={k} type="button" className="chip" aria-pressed={value.includes(k)} onClick={() => onToggle(k)}>{label}</button>
      ))}
    </div>
  )
}
export const Switch = ({ label, hint, checked, onChange }: {
  label: string; hint?: string; checked: boolean; onChange: (v: boolean) => void
}) => (
  <label className="switch-row"><span>{label}{hint && <small>{hint}</small>}</span>
    <input type="checkbox" role="switch" checked={checked} onChange={(e) => onChange(e.target.checked)} /></label>
)
export const Empty = ({ children }: { children: ReactNode }) => <p className="empty">{children}</p>
