# Investigación: Detección de estancamiento

## Decisión 1: criterio de estancamiento

**Decisión**: cinco sesiones realizadas del mismo ejercicio, dentro de 12 semanas, sin «mejora clara» frente a la mejor sesión previa, excluyendo descargas y pausas.
**Razón**: coincide con el ejemplo del documento de origen («27,5 kg durante 5 sesiones»); cinco sesiones evitan reaccionar al ruido de una o dos y tres meses acotan la ventana.
**Para calibrar**: ejercicios con poca frecuencia (una vez cada 2 semanas) necesitan una ventana mayor; propuesta: exigir también que el tramo cubra al menos 3 semanas.

## Decisión 2: qué es una mejora clara

**Decisión**: +1 incremento de peso (por defecto 2,5 kg), o +1 repetición en la serie principal, o +2 % de volumen de la sesión, o igual rendimiento con menor esfuerzo percibido.
**Razón**: son cambios mayores que la variación normal entre sesiones; los umbrales son configurables y documentados. Se verifican con historiales reales antes de fijarlos.

## Decisión 3: factores observables sin causalidad

**Decisión**: mostrar factores que coinciden con el tramo (menos sueño, más esfuerzo, menos volumen, balance energético negativo, menos frecuencia, recuperación declarada baja) con período y cantidad de datos.
**Razón**: Principio V. La evidencia sobre qué causa un estancamiento es multifactorial; la aplicación no puede atribuir causa con datos observacionales de una sola persona.
**Redacción**: «También se observa…», «Durante el mismo período…», nunca «por», «debido a», «causa».

## Decisión 4: umbral de un factor

Un factor aparece solo si hay al menos el 70 % de los días con dato en ambos períodos y la diferencia supera un umbral (por ejemplo, sueño: 30 minutos de promedio; frecuencia: una sesión menos por semana). Sin datos suficientes el factor se omite y se aclara.

## Decisión 5: descargas y pausas

**Decisión**: tabla compartida `training_periods` (la reutiliza la spec 035).
**Razón**: una semana de descarga planificada o unas vacaciones no son estancamiento ni incumplimiento; el usuario es quien sabe cuándo ocurrieron.

## Decisión 6: aviso descartable

Si se descarta, vuelve solo tras 3 sesiones más sin mejora. Evita insistir, y no oculta para siempre un patrón real.

## Decisión 7: sin IA

Todo es determinista y verificable con historiales de prueba.

## Preguntas que se resuelven al implementar

- Si el mínimo de 5 sesiones debe variar con la frecuencia semanal del ejercicio.
- Cómo mostrar el aviso en ejercicios con rangos de repeticiones que cambiaron (propuesta: reiniciar la comparación desde el cambio, ver historial de la progresión de la spec 030).


## Verificación científica (2026-11-25)

Fuente: `Documentacion/investigacion/umbrales-cientificos.md` (rama `docs-nuevas-specs`). Las cifras se leyeron sobre todo en resúmenes; lo no verificado en fuente primaria queda marcado.

- No existe definición de plateau en N sesiones/semanas en literatura revisada. «5 sesiones» es **heurística propia**; etiquetarla así.
- Ruido del 1RM ~4,2 % (Grgic 2020): una variación menor no es señal. Escalar el mínimo por nivel (más sesiones en avanzados) y comparar con RIR comparable.
- Lenguaje neutro: «sin progreso reciente», nunca diagnóstico. Marco por nivel del ACSM 2009; tasas por nivel (~40/20/10/2 %) sin verificar.


## Valores aplicados al implementar (2026-12-04)

Fuente: `Documentacion/investigacion/valores-definidos-028-038.md`. Todos son criterios de producto, no umbrales científicos.

- Sesiones sin mejora y semanas mínimas del tramo según el nivel del perfil: principiante 4 sesiones en 3 semanas, intermedio 5 en 4, avanzado 6 en 6; ventana de 12 semanas (16 para avanzados). Sin nivel declarado se usa el intermedio y se dice.
- Referencia: mediana de las 2 a 3 mejores sesiones anteriores (por volumen), con al menos 2 sesiones previas; la mejor sola sesga por ruido.
- Mejora clara: +1 incremento de carga (2,5 kg), o +1 repetición en la serie principal con la misma carga o más, o +5 % de volumen (el 2 % del plan queda bajo el ruido del 1RM, ~4 %), o el mismo rendimiento con un punto menos de RPE (eso evita el aviso y se indica).
- Descartar: el aviso reaparece cuando el ejercicio suma 3 sesiones realizadas más.
- Factores observables: sueño (30 min de diferencia y al menos 70 % de los días con dato en ambos períodos), esfuerzo promedio (0,5 RPE y 3 sesiones con esfuerzo por período), frecuencia (1 sesión por semana) y volumen semanal del grupo principal (3 series ponderadas y 2 semanas con sesiones por período), contra las 4 semanas anteriores. Sin datos suficientes el factor se informa como faltante.
- Pospuesto: balance energético (necesita el objetivo calórico vigente por día) y recuperación declarada (spec 034); se agregan cuando existan. Reiniciar la comparación cuando cambia el rango de repeticiones (spec 030) queda fuera de esta spec.
- El control de descarga y pausa vive en `/entrenamiento/estancamiento` (enlazado desde Entrenamiento) en vez de en el calendario.
- `stagnation_dismissals.exercise_id` usa `on delete set null` (los guardianes de la Constitution prohíben la cascada hacia `exercises`); el modelo original decía cascada.
