// Genera Gym.apk en la raíz del proyecto: compila la app, la copia a Android y la firma.
// Usa el Java y el SDK que trae Android Studio.
import { spawnSync } from 'node:child_process'
import { copyFileSync, existsSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const env = {
  ...process.env,
  JAVA_HOME: process.env.JAVA_HOME || 'C:\\Program Files\\Android\\Android Studio\\jbr',
  ANDROID_HOME: process.env.ANDROID_HOME || path.join(process.env.LOCALAPPDATA ?? '', 'Android', 'Sdk'),
}
for (const [name, dir] of [['Java', env.JAVA_HOME], ['el SDK de Android', env.ANDROID_HOME]]) {
  if (!existsSync(dir)) { console.error(`No encuentro ${name} en ${dir}. ¿Está instalado Android Studio?`); process.exit(1) }
}
const run = (command, cwd) => {
  const { status } = spawnSync(command, { cwd, env, stdio: 'inherit', shell: true })
  if (status !== 0) { console.error('\nNo se pudo generar la APK: revisa el error de arriba.'); process.exit(status ?? 1) }
}
run('npm run android', ROOT)
run('.\\gradlew.bat assembleRelease --console=plain -q', path.join(ROOT, 'android'))
copyFileSync(path.join(ROOT, 'android/app/build/outputs/apk/release/app-release.apk'), path.join(ROOT, 'Gym.apk'))
console.log(`\nListo: ${path.join(ROOT, 'Gym.apk')}`)
