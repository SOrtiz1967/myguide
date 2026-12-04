# Investigación: Volumen por grupo muscular

## Hallazgo: la sesión no guarda los músculos

`session_exercises` guarda `exercise_name` y `measurement_type`, pero no `primary_muscles` ni `secondary_muscles`. Leerlos del ejercicio actual haría que editar un ejercicio cambiara semanas pasadas y que los ejercicios eliminados (`exercise_id` en nulo) quedaran sin grupo. La spec asume una instantánea que hoy no existe; el plan la agrega.

## Decisión 1: instantánea de músculos

**Decisión**: columnas nuevas en `session_exercises`, llenas por disparador en el alta y por un relleno único para lo ya registrado.
**Limitación**: el relleno usa los músculos actuales del ejercicio, porque no hay otra información; se documenta en la verificación.

## Decisión 2: series directas e indirectas

**Decisión**: directa para músculos primarios, indirecta para secundarios. La base devuelve los dos conteos por separado; la aplicación calcula el total ponderado como directas + 0,5 × indirectas y muestra los tres números.
**Razón**: la serie indirecta aporta menos estímulo que la directa y 0,5 es la ponderación con mayor respaldo relativo (Pelland 2026, preprint leído; el artículo final no). Es un valor de producto con respaldo parcial: queda en una constante del cliente (`INDIRECT_WEIGHT`) y se declara en pantalla.
**Valores definidos**: `Documentacion/investigacion/valores-definidos-028-038.md`.

## Decisión 3: no hay «series recomendadas»

**Decisión**: no se muestran rangos «óptimos» de series por músculo.
**Razón**: Principio IV y la spec; los rangos varían según persona, experiencia, recuperación y ejercicio. La pantalla informa el dato y sugiere revisarlo con su objetivo y su rendimiento.

## Decisión 4: calentamientos

No hay marca de calentamiento en `session_sets`, así que se cuentan todas las series. Se informa en pantalla. Mejora futura posible: marca opcional por serie (fuera de esta spec).

## Decisión 5: semanas y zona horaria

`session_date` ya es una fecha en la zona de la persona. Semanas ISO (lunes a domingo). La semana en curso se marca incompleta.

## Decisión 6: agrupación en el cliente

La base devuelve los 18 valores del catálogo; el cliente los agrupa. Cambiar la agrupación no requiere migración ni afecta datos.

## Preguntas que se resuelven al implementar

- Si «hombros» debe separarse en frontal, lateral y posterior (el catálogo solo tiene `shoulders`; no se puede sin ampliar el catálogo).
- Cómo mostrar `full_body` (propuesta: contador aparte, sin sumar a ningún grupo).


## Verificación científica (2026-11-25)

Fuente: `Documentacion/investigacion/umbrales-cientificos.md` (rama `docs-nuevas-specs`). Las cifras se leyeron sobre todo en resúmenes; lo no verificado en fuente primaria queda marcado.

- Dosis-respuesta graduada con rendimientos decrecientes (Schoenfeld 2017: +0,37 % por serie semanal extra; Pelland 2026, 67 estudios). Rango orientativo 10–20 series duras/músculo/semana (Baz-Valle 2022: 12–20, 7 ensayos). Sin techo duro.
- MEV/MAV/MRV de Israetel/RP: sin artículo primario; no citarlos como científicos. Aviso suave bajo ~4–6 series (inferencia).
- Series indirectas: ponderación 0,5 con mayor respaldo relativo (Pelland 2026; texto completo no leído). A confirmar.
- Frecuencia: sin efecto a volumen igualado (Schoenfeld 2019; Grgic 2018): no penalizar 1 vez/semana.
- Serie efectiva: Robinson/Pelland 2024 sugiere 0–5 RIR (solo nota de prensa); definir RIR ≤4 y excluir calentamiento es práctica común, no hallazgo.


## Valores aplicados al implementar (2026-12-03)

- Total ponderado = directas + 0,5 × indirectas. Referencia orientativa de 10 a 20 series ponderadas por músculo y semana; **sin techo**: por encima solo se pide revisar si es sostenible.
- «Muy pocas»: menos de 4 series ponderadas (dosis mínima efectiva de unas 4 por semana, Pelland 2026).
- Aviso suave: más de 12 series directas del grupo en una sola sesión (heurística de producto).
- Series con esfuerzo cargado de RIR mayor que 5 (RPE menor que 5) no cuentan cuando el esfuerzo existe (spec 029); sin esfuerzo cuentan. Se informa cuántas se dejaron fuera.
- Comparación: promedio de hasta 4 semanas cerradas con sesiones, mínimo 3; «similar» dentro de ±15 % (heurística de producto).
- La base devuelve los días y las sesiones (no su cantidad) para unir músculos en grupos sin contar dos veces el mismo día.
