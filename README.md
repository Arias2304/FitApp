# Gym y calendario

App personal, 100 % local: sin servidor, sin cuentas y sin nube. Vite + React + TypeScript, Dexie (IndexedDB),
PWA para el PC y Capacitor para la APK de Android. La fase 1 es **Gym**; Alimentación, Medidas y Agenda son pestañas vacías.

## Comandos
```bash
npm run dev         # desarrollo en http://localhost:5180
npm test            # pruebas de cálculos, entreno y copias
npm run build       # revisa tipos y compila en dist/
npm run preview     # versión final en http://localhost:5181 (para instalar la PWA)
npm run android     # compila y copia la app al proyecto de Android
npm run apk         # genera Gym.apk lista para instalar
npm run ejercicios  # vuelve a descargar free-exercise-db y sus imágenes
```

## Estructura
| Carpeta | Contenido |
|---|---|
| `src/db` | Tablas (`db.ts`), operaciones del entreno (`workouts.ts`) y copias (`backup.ts`) |
| `src/data` | Catálogo de ejercicios (solo lectura) y traducciones |
| `src/lib` | Cálculos (`domain.ts`), descanso (`rest.ts`), formato y funciones del dispositivo |
| `src/components` | Teclado, mapa muscular, gráfica, ventanas |
| `src/features` | Pantallas: `gym`, `settings`, `soon` |
| `public/exercises` | Imágenes en WebP |
| `android` | Proyecto de Android. Sin permiso de internet |

## Reglas
- El catálogo no se modifica: los cambios de la persona van en `exerciseOverrides`.
- Una serie solo tiene `completedAt` si está hecha. El índice `[exerciseId+completedAt]` depende de eso.
- El calentamiento no cuenta para volumen, récords ni mapa muscular.
- Récords y 1RM se calculan; no se guardan.
- Al agregar tablas: nueva `version(n)` en `db.ts`, sumarlas a `TABLES` y `CHECK` en `backup.ts` y subir `FORMAT`.
- No cambiar `appId` ni el puerto 5181: los datos guardados quedan ligados a ellos.

Ejercicios e imágenes: [free-exercise-db](https://github.com/yuhonas/free-exercise-db), licencia Unlicense.
