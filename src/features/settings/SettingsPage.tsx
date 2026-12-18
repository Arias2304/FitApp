import { useLiveQuery } from 'dexie-react-hooks'
import { useRef, useState } from 'react'
import { useCatalog } from '../../app/catalog'
import { tell } from '../../components/dialogs'
import { RestPicker } from '../../components/SetRowView'
import { Header, Sheet, Switch } from '../../components/ui'
import { type Backup, BackupError, exportBackup, exportBodyCsv, exportCsv, exportFoodCsv, mergeAll, readBackup, replaceAll } from '../../db/backup'
import { db, getSettings, saveSettings } from '../../db/db'
import type { Profile } from '../../db/types'
import { fmtDateYear, isoDay, plural } from '../../lib/format'
import { isNative, saveFile } from '../../lib/platform'
import { askNotices, stopRest } from '../../lib/rest'

const today = () => isoDay()

export function SettingsPage() {
  const data = useLiveQuery(async () => {
    const [settings, profile] = await Promise.all([getSettings(), db.profile.get('me')])
    return { settings, profile }
  })
  if (!data) return null
  const { settings: s, profile } = data
  return (
    <>
      <Header title="Ajustes" back />
      <ProfileForm key={profile?.updatedAt ?? 0} initial={profile} />
      <section className="card"><h2>Entreno</h2>
        <div className="general-rest"><RestPicker value={s.restSec} fallback={90} onChange={(v) => void saveSettings({ restSec: v ?? 90 })} /></div>
        <Switch label="Iniciar descanso al marcar una serie" checked={s.autoRest} onChange={(autoRest) => void saveSettings({ autoRest })} />
        <Switch label="Sonido" checked={s.sound} onChange={(sound) => void saveSettings({ sound })} />
        <Switch label="Vibración" checked={s.vibrate} onChange={(vibrate) => void saveSettings({ vibrate })} />
        {isNative && <Switch label="Avisar con la pantalla apagada" hint="Usa una notificación de Android" checked={s.notify} onChange={async (notify) => {
          if (notify && !(await askNotices())) return void tell('Notificaciones bloqueadas', 'Actívalas en los ajustes de Android para esta app y vuelve a intentarlo.')
          await saveSettings({ notify })
        }} />}
        <Switch label="Pantalla siempre encendida al entrenar" checked={s.keepAwake} onChange={(keepAwake) => void saveSettings({ keepAwake })} />
      </section>
      <DataCard lastBackupAt={s.lastBackupAt} />
      <p className="note center">Todo se guarda solo en este dispositivo.<br />Ejercicios: free-exercise-db (dominio público).<br />Alimentos: FoodData Central del USDA, Foundation (10/2026) y SR Legacy (dominio público).</p>
    </>
  )
}

function ProfileForm({ initial }: { initial?: Profile }) {
  const [sex, setSex] = useState<'male' | 'female' | ''>(initial?.sex ?? '')
  const [birthDate, setBirth] = useState(initial?.birthDate ?? '')
  const [height, setHeight] = useState(initial?.heightCm != null ? String(initial.heightCm) : '')
  const [error, setError] = useState('')
  const changed = sex !== (initial?.sex ?? '') || birthDate !== (initial?.birthDate ?? '') || height !== (initial?.heightCm != null ? String(initial.heightCm) : '')
  const save = async () => {
    const cm = height ? Number(height.replace(',', '.')) : undefined
    if (cm != null && !(cm >= 80 && cm <= 250)) return setError('Escribe la estatura en cm, por ejemplo 172.')
    if (birthDate && birthDate > today()) return setError('Revisa la fecha de nacimiento.')
    await db.profile.put({ id: 'me', sex: sex || undefined, birthDate: birthDate || undefined, heightCm: cm, updatedAt: Date.now() })
  }
  return (
    <section className="card form"><h2>Perfil</h2>
      <label>Sexo<select value={sex} onChange={(e) => setSex(e.target.value as 'male' | 'female' | '')}><option value="">Sin indicar</option><option value="male">Hombre</option><option value="female">Mujer</option></select></label>
      <div className="row">
        <label>Nacimiento<input type="date" max={today()} value={birthDate} onChange={(e) => setBirth(e.target.value)} /></label>
        <label>Estatura (cm)<input inputMode="decimal" value={height} onChange={(e) => setHeight(e.target.value)} /></label>
      </div>
      <p className="note">Se usa para calcular tu meta de calorías en Alimentación.</p>
      {error && <p className="error" role="alert">{error}</p>}
      <button className="btn primary" disabled={!changed} onClick={save}>{changed || !initial ? 'Guardar perfil' : 'Perfil guardado'}</button>
    </section>
  )
}

function DataCard({ lastBackupAt }: { lastBackupAt?: number }) {
  const catalog = useCatalog()
  const file = useRef<HTMLInputElement>(null)
  const [incoming, setIncoming] = useState<Backup>()
  const guard = (job: () => Promise<void>) => async () => {
    try { await job() } catch (e) {
      console.error(e)
      await tell('No se pudo completar', e instanceof BackupError ? e.message : 'Tus datos no cambiaron. Inténtalo de nuevo.')
    }
  }
  const backup = guard(async () => {
    if (await saveFile(`gym-copia-${today()}.json`, JSON.stringify(await exportBackup()), 'application/json')) await saveSettings({ lastBackupAt: Date.now() })
  })
  const csv = guard(async () => { await saveFile(`gym-entrenos-${today()}.csv`, await exportCsv(catalog), 'text/csv') })
  const foodCsv = guard(async () => { await saveFile(`alimentacion-${today()}.csv`, await exportFoodCsv(), 'text/csv') })
  const bodyCsv = guard(async () => { await saveFile(`medidas-${today()}.csv`, await exportBodyCsv(), 'text/csv') })
  const read = async (f?: File) => {
    if (file.current) file.current.value = ''
    if (f) await guard(async () => setIncoming(readBackup(await f.text())))()
  }
  const apply = (mode: 'replace' | 'merge') => guard(async () => {
    const b = incoming!
    setIncoming(undefined)
    if (mode === 'replace') {
      stopRest()
      await replaceAll(b)
      // El archivo importado ya es una copia de estos datos
      await saveSettings({ lastBackupAt: Date.parse(b.exportedAt) || Date.now() })
    } else await mergeAll(b)
    await tell('Copia importada', mode === 'replace' ? 'Tus datos son ahora los de la copia.' : 'Se unieron los datos de la copia con los que ya tenías.')
  })
  const count = incoming?.tables.workouts.filter((w) => w.status === 'done').length ?? 0
  return (
    <section className="card form"><h2>Mis datos</h2>
      <p className="muted">{lastBackupAt ? `Última copia: ${fmtDateYear(lastBackupAt)}.` : 'Aún no has guardado una copia.'} Si pierdes el dispositivo o desinstalas la app, la copia es la única forma de recuperarlos.</p>
      <button className="btn primary" onClick={backup}>Guardar copia (JSON)</button>
      <button className="btn" onClick={() => file.current?.click()}>Importar copia</button>
      <button className="btn" onClick={csv}>Exportar entrenos (CSV)</button>
      <button className="btn" onClick={foodCsv}>Exportar alimentación (CSV)</button>
      <button className="btn" onClick={bodyCsv}>Exportar medidas (CSV)</button>
      <input ref={file} type="file" accept=".json,application/json,text/plain,application/octet-stream" hidden onChange={(e) => void read(e.target.files?.[0])} />
      {incoming && (
        <Sheet title="Importar copia" onClose={() => setIncoming(undefined)}>
          <p>Copia del {fmtDateYear(Date.parse(incoming.exportedAt) || 0)}: {plural(count, 'entreno', 'entrenos')}, {plural(incoming.tables.routines.length, 'rutina', 'rutinas')}, {plural(incoming.tables.mealEntries.length, 'alimento en el diario', 'alimentos en el diario')}, {plural(incoming.tables.bodyMeasurements.length, 'día con medidas', 'días con medidas')}, {plural(incoming.tables.activities.length, 'actividad', 'actividades')}.</p>
          {incoming.format < 3 && <p className="notice-text">Esta copia es anterior a {incoming.format < 2 ? 'Alimentación, Medidas y Agenda' : 'la Agenda'}. Si eliges «Reemplazar todo», se borrará lo que tengas ahí.</p>}
          <div className="form">
            <button className="btn primary big" onClick={apply('merge')}>Combinar con lo que tengo</button>
            <p className="note">Si algo está en ambos lados, queda el cambio más reciente.</p>
            <button className="btn danger big" onClick={apply('replace')}>Reemplazar todo</button>
            <p className="note">Borra lo que hay en este dispositivo y deja solo la copia.</p>
          </div>
        </Sheet>
      )}
    </section>
  )
}
