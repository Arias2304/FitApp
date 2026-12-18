import { Capacitor } from '@capacitor/core'
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem'
import { Share } from '@capacitor/share'
import { useEffect } from 'react'

export const isNative = Capacitor.isNativePlatform()

/** En el celular abre «Compartir» (Drive, archivos, correo…); en el PC descarga. Falso si se canceló. */
export async function saveFile(name: string, text: string, type: string): Promise<boolean> {
  if (isNative) {
    const { uri } = await Filesystem.writeFile({ path: name, data: text, directory: Directory.Cache, encoding: Encoding.UTF8 })
    try {
      await Share.share({ title: name, files: [uri], dialogTitle: 'Guardar o enviar' })
      return true
    } catch (e) {
      if (/cancel/i.test(String((e as Error)?.message))) return false
      throw e
    }
  }
  const url = URL.createObjectURL(new Blob([text], { type }))
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
  return true
}

let audio: AudioContext | undefined
/** El navegador solo permite sonido si el audio se activó con un toque. */
export function unlockAudio() {
  audio ??= new AudioContext()
  if (audio.state === 'suspended') void audio.resume()
}
export function beep() {
  if (!audio) return
  for (const [i, hz] of [880, 880, 1320].entries()) {
    const t = audio.currentTime + i * 0.22
    const osc = audio.createOscillator(), gain = audio.createGain()
    osc.frequency.value = hz
    gain.gain.setValueAtTime(0.0001, t)
    gain.gain.exponentialRampToValueAtTime(0.5, t + 0.02)
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.18)
    osc.connect(gain).connect(audio.destination)
    osc.start(t)
    osc.stop(t + 0.2)
  }
}
export const vibrate = (pattern: number | number[]) => { navigator.vibrate?.(pattern) }

/** Mantiene la pantalla encendida mientras `on` sea verdadero. */
export function useWakeLock(on: boolean) {
  useEffect(() => {
    if (!on || !('wakeLock' in navigator)) return
    let lock: WakeLockSentinel | undefined, stopped = false
    const ask = async () => {
      if (document.visibilityState !== 'visible') return
      try {
        const l = await navigator.wakeLock.request('screen')
        if (stopped) void l.release()
        else lock = l
      } catch { /* batería baja o no permitido: la app funciona igual */ }
    }
    void ask()
    document.addEventListener('visibilitychange', ask)
    return () => {
      stopped = true
      document.removeEventListener('visibilitychange', ask)
      void lock?.release()
    }
  }, [on])
}
