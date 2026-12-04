# Investigación: Recuperación y fatiga

## Decisión 1: escalas simples de 1 a 5

**Decisión**: escalas de 5 puntos con etiquetas de texto, un toque por campo.
**Razón**: la carga debe ser de segundos; las medidas de bienestar breves y ordinales son habituales en el seguimiento del entrenamiento. Escalas más finas aportan ruido y fricción.
**Fuentes a verificar**: la revisión de Saw et al. (2016) sobre medidas subjetivas de bienestar frente a medidas objetivas en el control de la carga de entrenamiento, y el cuestionario de bienestar de Hooper (1995), que justifican el uso de escalas breves de fatiga, sueño, estrés y dolor.

## Decisión 2: índice de rendimiento relativo

**Decisión**: volumen de cada ejercicio contra la mediana de sus últimas 4 sesiones; mediana entre ejercicios.
**Razón**: no existe una medida única de «rendimiento»; compararse con uno mismo evita comparar ejercicios con cargas distintas. La mediana reduce el efecto de valores atípicos.
**Limitaciones que se muestran**: el volumen mezcla carga y repeticiones; no incluye técnica, calidad ni objetivo de la sesión.

## Decisión 3: sueño registrado vs. sueño percibido

**Decisión**: los patrones usan el sueño **registrado** (spec 007) cuando existe; el sueño **percibido** del chequeo es un dato aparte.
**Razón**: Principio V, no sustituir datos faltantes ni mezclar fuentes; cada dato muestra su fuente.

## Decisión 4: umbrales para mostrar un patrón

**Decisión**: al menos 8 sesiones con índice y al menos 3 en cada grupo; diferencia de medianas mayor al 5 %.
**Razón**: con pocos datos cualquier diferencia es ruido. Los umbrales son parámetros documentados y se calibran con uso real; se informan en pantalla.

## Decisión 5: señales persistentes

**Decisión**: 5 chequeos consecutivos en 14 días o más con fatiga alta (4 o 5) o recuperación baja (1 o 2) activan la nota.
**Redacción**: «Tu recuperación declarada viene siendo baja. Podés revisar tu descanso y tu carga de entrenamiento. Si te preocupa, consultá con un profesional de la salud.» Sin diagnóstico ni nombres de condiciones.
**Razón**: Principio IV (comunicar la limitación y recomendar apoyo profesional sin diagnosticar).

## Decisión 6: molestias

Zonas en lista cerrada y nota libre. No se interpretan, no se usan en cálculos ni recomendaciones. Son datos de salud y se tratan con la protección del Principio I.

## Decisión 7: sin causalidad

Los textos usan «ocurrieron después de», «el rendimiento promedio fue menor» y nunca «por», «debido a» ni «causó».

## Preguntas que se resuelven al implementar

- Si el chequeo previo debe poder hacerse la mañana del día de la sesión sin que la sesión exista (propuesta: no; se vincula a la sesión planificada o en curso).
- Lista final de zonas de molestia (propuesta: cuello, hombro, codo, muñeca, espalda alta, espalda baja, cadera, rodilla, tobillo, otra).


## Verificación científica (2026-11-25)

Fuente: `Documentacion/investigacion/umbrales-cientificos.md` (rama `docs-nuevas-specs`). Las cifras se leyeron sobre todo en resúmenes; lo no verificado en fuente primaria queda marcado.

- La ventana fija de 48–72 h no tiene estudio que la valide por músculo. La recuperación depende de volumen, cercanía al fallo y ejercicio (Sousa 2024, narrativa); el daño muscular se atenúa con exposición repetida (Damas 2016, n = 10).
- Mostrar estimación con rango, nunca bloquear una sesión. Sobreentrenamiento: sin marcador único, diagnóstico por exclusión (Meeusen 2013): hablar de «posible fatiga acumulada».
- Deload (Bell 2023 Delphi: sin cifras; Rogerson 2024: ~6,4 días cada ~5,6 semanas; Coleman 2024: una semana de parada total sin beneficio): sugerencia por señales, opcional.
- Mínimo de 8 sesiones y 3 por grupo, y diferencia de medianas >5 %: heurísticas propias (el 5 % está bajo el ruido del 1RM, 4,2 %; considerar subirlo).


## Valores aplicados al implementar (2026-12-04)

Fuente: `Documentacion/investigacion/valores-definidos-028-038.md`. Todos son criterios de producto salvo donde se indica.

- Escalas de 1 a 5 con etiquetas de texto, todo opcional y sin valor por defecto; tocar de nuevo la opción elegida la quita.
- Sueño bajo: menos de 6 horas registradas (spec 007). La restricción de sueño redujo la fuerza 2,85 % en un metaanálisis (Craven 2022), por eso el umbral se usa solo para agrupar sesiones, nunca para aconsejar no entrenar.
- Índice de rendimiento relativo: volumen de la sesión ÷ mediana de las 4 sesiones previas del mismo ejercicio; índice de la sesión = mediana de esos cocientes; hacen falta 2 ejercicios con 4 previas.
- Patrones: mínimo 8 sesiones con índice y 3 por grupo; solo se reporta una diferencia de medianas de 10 % o más (6 % o más con 8 sesiones por grupo). El 5 % inicial de la spec queda bajo el ruido (cálculo propio: con σ ≈ 4 % y n = 3 el error de la diferencia ronda el 3,3 %).
- Señal persistente: fatiga alta (4 o 5) o energía baja (1 o 2) en 5 chequeos consecutivos que abarquen 14 días o más. Nota neutral que sugiere revisar descanso y carga y, si se mantiene, consultar a un profesional; no nombra condiciones. El sobreentrenamiento se diagnostica por exclusión (Meeusen 2013), por eso la aplicación no lo intenta.
- Ocultar la señal se guarda en el navegador (`localStorage`, por señal: tipo y fecha de inicio de la racha); reaparece solo con una racha nueva. No es un dato de salud nuevo: solo recuerda qué nota ya se ocultó.
- El chequeo se puede cargar en cualquier estado de la sesión que no sea cancelada, sin imponer qué mitad corresponde a cada estado.
- La relación entre la recuperación declarada y el balance energético (para la spec 033) queda para cuando exista; la 033 ya puede leer `session_checks`.
