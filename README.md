# Gym y calendario

App personal, 100 % local: sin servidor, sin cuentas y sin nube. Vite + React + TypeScript, Dexie (IndexedDB),
PWA para el PC y Capacitor para la APK de Android. Secciones: **Gym**, **Alimentación**, **Medidas** y **Agenda**.

## Comandos
```bash
npm run dev         # desarrollo en http://localhost:5180
npm test            # pruebas de cálculos, entreno y copias
npm run build       # revisa tipos y compila en dist/
npm run preview     # versión final en http://localhost:5181 (para instalar la PWA)
npm run android     # compila y copia la app al proyecto de Android
npm run apk         # genera Gym.apk lista para instalar
npm run ejercicios  # vuelve a descargar free-exercise-db y sus imágenes
npm run alimentos   # vuelve a descargar los alimentos del USDA
```

## Estructura
| Carpeta | Contenido |
|---|---|
| `src/db` | Tablas (`db.ts`), operaciones del entreno (`workouts.ts`), del diario (`food.ts`) de las medidas (`body.ts`) y de la agenda (`agenda.ts`) y copias (`backup.ts`) |
| `src/data` | Catálogos de ejercicios y alimentos (solo lectura) y traducciones |
| `src/lib` | Cálculos (`domain.ts`, `nutrition.ts`, `body.ts` y `agenda.ts`), descanso (`rest.ts`), recordatorios (`reminders.ts`), formato y funciones del dispositivo |
| `src/components` | Teclado, mapa muscular, gráfica, ventanas |
| `src/features` | Pantallas: `gym`, `food`, `body`, `agenda`, `settings` |
| `public/exercises` | Imágenes en WebP |
| `android` | Proyecto de Android. Sin permiso de internet |

## Reglas
- El catálogo no se modifica: los cambios de la persona van en `exerciseOverrides`.
- Una serie solo tiene `completedAt` si está hecha. El índice `[exerciseId+completedAt]` depende de eso.
- El calentamiento no cuenta para volumen, récords ni mapa muscular.
- Récords y 1RM se calculan; no se guardan.
- Un alimento sin un dato se muestra «sin dato»; nunca cuenta como cero. Las cifras salen de `foods.json`, generado por script: no editarlas.
- `foods.es.ts` es traducción propia. Cada línea debe corresponder al nombre original de ese `fdcId`.
- El diario guarda los valores por 100 g del momento: cambiar un alimento no altera los días anteriores.
- `bodyMeasurements` tiene una fila por día (el id es la fecha). Al combinar copias se unen las medidas del mismo día.
- Una actividad que se repite es una sola fila; `activityDays` guarda solo lo que cambia en un día. Cambiar «este y los siguientes» la parte en dos.
- Los avisos de la agenda usan números desde 1000; el del descanso es el 1. Se programan 60 días, hasta 200.
- Al agregar tablas: nueva `version(n)` en `db.ts`, sumarlas a `TABLES` y `CHECK` en `backup.ts` y subir `FORMAT`.
- No cambiar `appId` ni el puerto 5181: los datos guardados quedan ligados a ellos.

Ejercicios e imágenes: [free-exercise-db](https://github.com/yuhonas/free-exercise-db), licencia Unlicense.

Alimentos: [FoodData Central](https://fdc.nal.usda.gov/) del USDA, Foundation (octubre de 2026) y SR Legacy (abril de 2018), dominio público.
