import { App as NativeApp } from '@capacitor/app'
import { Capacitor } from '@capacitor/core'
import { useEffect, useRef } from 'react'

/** Ventanas abiertas. «Atrás» y Escape cierran la última antes de cambiar de pantalla. */
const stack: (() => void)[] = []

export function useBackClose(open: boolean, close: () => void) {
  const latest = useRef(close)
  useEffect(() => { latest.current = close })
  useEffect(() => {
    if (!open) return
    const fn = () => latest.current()
    stack.push(fn)
    return () => { stack.splice(stack.indexOf(fn), 1) }
  }, [open])
}

const ROOTS = ['', '#/', '#/gym', '#/alimentacion', '#/medidas', '#/agenda']
export function listenBackButton() {
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && stack.length) { e.preventDefault(); stack.at(-1)!() }
  })
  if (!Capacitor.isNativePlatform()) return
  void NativeApp.addListener('backButton', ({ canGoBack }) => {
    if (stack.length) stack.at(-1)!()
    else if (ROOTS.includes(location.hash.split('?')[0]) || !canGoBack) void NativeApp.minimizeApp()
    else history.back()
  })
}
