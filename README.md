# MyGuide

Aplicación web personal (PWA, solo en español) para registrar y analizar alimentación, entrenamiento, sueño y evolución física, sin presentar estimaciones como certezas ni fomentar conductas perjudiciales.

Desarrollada con **Spec-Driven Development** (Spec Kit). Los principios del proyecto están en [`.specify/memory/constitution.md`](.specify/memory/constitution.md) y el plan de specs en [`Documentacion/roadmap-specs.md`](Documentacion/roadmap-specs.md).

## Estado

| Spec                                        | Estado                                                                                                                                                                                                                  |
| ------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 001 Cuentas, perfil y base de la PWA        | Implementada y verificada; pendiente la prueba de envío real de correo (T009) y el despliegue (T077)                                                                                                                    |
| 002 Catálogo de alimentos                   | Implementada y verificada; pendiente cargar los genéricos de USDA (traducción de nombres) y la carga en producción. Ver [`verification.md`](specs/002-catalogo-de-alimentos/verification.md)                            |
| 003 Registro de comidas                     | Implementada y verificada; pendiente el despliegue (bucket `meal-photos` y función `meal-photo`) y probar una foto real de teléfono. Ver [`verification.md`](specs/003-registro-de-comidas/verification.md)             |
| 004 Objetivo calórico y resumen diario      | Implementada y verificada. Sin pasos de despliegue propios (una tabla y una función de base de datos). Ver [`verification.md`](specs/004-objetivo-calorico-resumen/verification.md)                                     |
| 005 Catálogo de ejercicios                  | Implementada y verificada; pendiente la carga en producción y la revisión de licencias del autor (los pasos de free-exercise-db). Ver [`verification.md`](specs/005-catalogo-de-ejercicios/verification.md)             |
| 006 Rutinas, calendario y sesiones          | Implementada y verificada. Sin pasos de despliegue propios (migraciones de base de datos). Ver [`verification.md`](specs/006-rutinas-calendario-sesiones/verification.md)                                               |
| 007 Sueño, pasos y actividad                | Implementada y verificada (registro manual). Sin pasos de despliegue propios. Ver [`verification.md`](specs/007-sueno-pasos-actividad/verification.md)                                                                  |
| 008 Peso y medidas                          | Implementada y verificada en su versión mínima (sin fotos de progreso). Sin pasos de despliegue propios. Ver [`verification.md`](specs/008-peso-y-medidas/verification.md)                                              |
| 013 Inicio «Hoy»                            | Implementada y verificada. Solo frontend. Ver [`verification.md`](specs/013-inicio-hoy/verification.md)                                                                                                                 |
| 014 Primer ingreso y objetivo físico        | Implementada y verificada. Migración de perfil. Ver [`verification.md`](specs/014-onboarding-objetivo/verification.md)                                                                                                  |
| 015 Cálculo de calorías diarias             | Implementada y verificada. Solo frontend. Ver [`verification.md`](specs/014-onboarding-objetivo/verification.md)                                                                                                        |
| 016 Rediseño con semana en el inicio        | Implementada y verificada. Tema negro y azul, menú lateral y barra inferior, semana y panel del día. Migración del recordatorio de peso. Ver [`verification.md`](specs/016-rediseno-semana/verification.md)             |
| 009 Estimación de comidas con IA            | Implementada: describir la comida en texto o foto, revisar y confirmar; calcular con IA un alimento escrito a mano; e2e pasan (292 de 292, 2026-11-06); falta probar con la clave real de Gemini                        |
| 010 Tendencias y correlaciones              | Implementada: pantalla «Tendencias» con alimentación por semana, mantenimiento estimado (rango, método y sesgos) y entrenamiento junto al sueño, sin correlaciones; e2e pasan (292 de 292, 2026-11-06)                  |
| 011 Privacidad y ciclo de vida de los datos | Implementada: «Tus datos» con descarga de datos y fotos y eliminación de cuenta con sus archivos; e2e pasan (292 de 292, 2026-11-06); falta confirmar los plazos del plan de Supabase                                   |
| 012 Gráficos de progreso de entrenamiento   | Implementada: evolución por ejercicio, comparación de períodos y resumen de actividad; e2e pasan (292 de 292, 2026-11-06)                                                                                               |
| 017 Rediseño de la interfaz                 | Implementada: dirección C «Bloques» aplicada a todas las pantallas; e2e completos pasan (292 de 292, 2026-11-06)                                                                                                        |
| 018 Plan semanal y pestaña Entrenamiento    | Implementada: plan semanal, marcar como completado y pestaña Entrenamiento rehecha; e2e completos pasan (292 de 292, 2026-11-06)                                                                                        |
| 019 Fotos de progreso                       | Implementada: sección `/fotos` para subirlas (sin metadatos), verlas por fecha y compararlas de a dos; e2e completos pasan (292 de 292, 2026-11-06)                                                                     |
| 020 Evolución del peso                      | Implementada: gráfico del peso con promedio de 7 días, períodos y peso en ayunas opcional en `/medidas`; e2e completos pasan (292 de 292, 2026-11-06)                                                                   |
| 021 Recordatorios configurables             | Implementada: avisos dentro de la app para peso, fotos y suplementos, con frecuencia configurable; e2e completos pasan (292 de 292, 2026-11-06)                                                                         |
| 022 Suplementación                          | Implementada: lista propia, marcas «Tomado» / «Sin registro» en el inicio; e2e completos pasan (292 de 292, 2026-11-06)                                                                                                 |
| 023 Ampliación del catálogo de alimentos    | Investigación de fuentes hecha: ninguna fuente nueva con licencia clara; falta terminar las cargas (issues 02, 04, 05) y pedir permiso a ARGENFOODS (issue 09)                                                          |
| 024 Notificaciones push                     | Feature futuro; depende de la 021                                                                                                                                                                                       |
| 025 Perfil de atleta                        | Implementada en la rama `025-perfil-de-atleta` (`/perfil/atleta`); pgTAP, Vitest y sus 4 e2e pasan; falta correr la suite e2e completa                                                                                  |
| 029 RIR/RPE y esfuerzo por serie            | Implementada en la rama `029-rir-rpe-esfuerzo`: esfuerzo (RPE interno, RIR o RPE a elección) y nota por serie, en historial y gráfico; pgTAP, Vitest y e2e de entrenamiento pasan                                       |
| 026 Macros por comida                       | Implementada en la rama `026-macros-por-comida`: fibra y sodio solo con dato, estimación de la IA conservada y ajustable sin volver a la IA, progreso de macros listo para la 027; pgTAP, Vitest y e2e de comidas pasan |
| 027 Necesidades de macros                   | Implementada en la rama `027-necesidades-de-macros`: rangos de proteína, grasas e hidratos con método y datos usados, guardados con historial, y revisión con datos reales; pgTAP, Vitest y e2e de plan pasan           |
| 030 Progresión de entrenamiento             | Implementada en la rama `030-progresion-entrenamiento`: sugerencia por ejercicio (doble progresión, sin IA, ignorable, con su porqué) y criterio editable; pgTAP, Vitest y e2e de entrenamiento pasan                   |
| 031 Volumen muscular                        | Implementada en la rama `031-volumen-muscular`: series directas e indirectas (0,5) por grupo y semana, instantánea de músculos en la sesión, comparación con las 4 semanas cerradas anteriores; pgTAP, Vitest y e2e pasan |
| 032 PRs y récords                           | Implementada en la rama `032-prs-records`: récords derivados del historial (peso, repeticiones, volumen, 1RM estimado por Epley con margen, por rango, duración y distancia), aviso sobrio en la sesión y lista en la evolución del ejercicio; pgTAP, Vitest y e2e pasan |
| 033 Detección de estancamiento              | Implementada en la rama `033-deteccion-estancamiento`: criterio por nivel (4/5/6 sesiones), referencia robusta, factores observables sin causalidad, descargas y pausas (`training_periods`) y avisos descartables; pgTAP, Vitest y e2e pasan |
| 034 Recuperación y fatiga                   | Implementada en la rama `034-recuperacion-fatiga`: chequeo previo y posterior opcional por sesión (`session_checks`), patrones con rendimiento relativo (mínimos y ruido declarados), señal persistente con nota neutral; pgTAP, Vitest y e2e pasan |
| 035 Adherencia al entrenamiento             | Implementada: plan semanal versionado, porcentaje de 4/8/12 semanas cerradas sin rachas ni culpa; pgTAP, Vitest y e2e pasan |
| 028 Plan alimentario                        | Implementada (recorte): propuesta diaria desde tus alimentos y objetivo, edición, sustitución, confirmación y lista de compras; pgTAP, Vitest y e2e pasan |
| 036 Analizador de rutina                    | Implementada: series por grupo, duración estimada y observaciones neutrales por rutina y por semana; Vitest y e2e pasan |
| 037 Recomendaciones personalizadas          | Implementada: reglas fijas sin IA, con dato, período, confianza y acción; ignorables; Vitest y e2e pasan |
| 038 Progreso integral                       | Implementada: tablero de 7, 30 y 90 días (`/progreso`); Vitest y e2e pasan. Falta correr la suite e2e completa |
| 031 a 038                                   | Con spec, plan y tareas en sus ramas; sin implementar                                                                                                                                                                   |

## Stack

Vite + React + TypeScript (PWA) · Supabase (Auth, Postgres con RLS, Edge Functions) · Cloudflare Pages · Brevo (SMTP) · Cloudflare Turnstile. Todo apto para planes gratuitos. Decisiones: [`research.md`](specs/001-cuentas-perfil-pwa/research.md).

## Requisitos

- Node.js 24 o superior y npm
- Docker Desktop (para Supabase local)

## Puesta en marcha

```powershell
npm install                  # CLI de Supabase y Deno (raíz)
npm install --prefix app     # frontend
npx supabase start           # base de datos, Auth y buzón de correo local
copy supabase\.env.local.example supabase\.env.local   # ver supabase/README.md para el contenido
npx supabase functions serve --env-file supabase/.env.local   # en otra terminal
copy app\.env.example app\.env.local   # completar con las claves que imprime `supabase start`
npm run dev --prefix app     # http://localhost:5173
```

Los correos de desarrollo llegan al buzón local: <http://127.0.0.1:54324>. Detalles de variables y secretos en [`supabase/README.md`](supabase/README.md).

## Verificación (Principio VIII)

Todo debe pasar antes de dar una funcionalidad por terminada.

| Qué                                                     | Comando                              |
| ------------------------------------------------------- | ------------------------------------ |
| Formato                                                 | `npm run format:check --prefix app`  |
| Lint                                                    | `npm run lint --prefix app`          |
| Tipos                                                   | `npm run typecheck --prefix app`     |
| Pruebas de unidad y componentes                         | `npm test --prefix app`              |
| Pruebas de extremo a extremo (necesitan el stack local) | `npm run e2e --prefix app`           |
| Pruebas de base de datos (pgTAP)                        | `npm run test:db`                    |
| Pruebas de Edge Functions (Deno)                        | `npm run test:functions`             |
| Pruebas de la carga del catálogo (Deno)                 | `npm run test:import`                |
| Invariantes de configuración                            | `npm run test:config`                |
| Sin secretos en el bundle ni en el repositorio          | `npm run check:secrets --prefix app` |

La primera vez que se corren las pruebas de extremo a extremo hay que instalar el navegador: `npx playwright install chromium` (desde `app/`).

## Catálogo de alimentos (spec 002)

El catálogo es una copia local de fuentes con licencia compatible (Open Food Facts y USDA FoodData Central); buscar y consultar no depende de ningún servicio de terceros. La carga la ejecuta el autor, no la aplicación:

| Qué                                               | Comando                                                                |
| ------------------------------------------------- | ---------------------------------------------------------------------- |
| Muestra de desarrollo (≈170 alimentos de ejemplo) | `npm run import:muestra`                                               |
| Open Food Facts, Argentina (API o volcado)        | `npm run import:off` · `npm run import:off -- --dump archivo.jsonl.gz` |
| USDA FoodData Central (genéricos)                 | `npm run import:usda`                                                  |
| Lo mismo contra producción                        | `npm run import:off:prod` · `npm run import:usda:prod`                 |
| Simular sin escribir                              | agregar `-- --dry-run`                                                 |

Licencias y atribución: [`Documentacion/fuentes-datos.md`](Documentacion/fuentes-datos.md). Funcionamiento de la carga: [`supabase/README.md`](supabase/README.md).

## Estructura

```text
app/          Frontend (React + TypeScript + Vite)
supabase/     Backend como código: migraciones, funciones de borde y pruebas
specs/        Una carpeta por spec: spec, plan, investigación, modelo de datos, contratos y tareas
Documentacion/ Roadmap de specs y guía de despliegue
.specify/     Constitution y plantillas de Spec Kit
.claude/      Skills del proyecto (diseño, TDD, depuración, base de datos, reglas de nutrición)
```

## Despliegue

Guía paso a paso, límites de los planes gratuitos y qué hacer si Supabase pausa el proyecto: [`Documentacion/despliegue.md`](Documentacion/despliegue.md).
