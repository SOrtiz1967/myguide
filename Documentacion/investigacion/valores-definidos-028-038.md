# Valores definidos para las specs 028 y 030–038

**Fecha:** 2026-12-03. **Uso:** personal, adultos de 18 años o más, sin afirmaciones médicas. Complementa [`umbrales-cientificos.md`](umbrales-cientificos.md) y cierra los ítems que ese informe dejó sin verificar. Las notas de las cuatro investigaciones están en `research_notes/Umbrales para specs 030 a 038/`.

## Cómo leer este documento

Casi ningún umbral operativo de una app tiene un estudio que lo fije. Cada valor lleva su etiqueta:

- **Evidencia**: respaldado por una fuente leída (a veces solo en resumen; se indica).
- **Convención**: práctica habitual de entrenadores o guías, sin ensayo que la fije.
- **Producto**: decisión de diseño de MyGuide. Se declara así en pantalla y en la spec.

Toda cifra de tendencia debe pasar por un filtro de ruido antes de mostrarse: el 1RM medido tiene un coeficiente de variación mediano de 4,2 % (Grgic 2020, texto completo leído).

## Correcciones al informe anterior

- **Grgic 2020** (Sports Med Open 6:31, PMID 32681399) trata de la fiabilidad test-retest del 1RM, no de la predicción con fórmulas. Sigue siendo la fuente del 4,2 %.
- **Macarilla 2022** trata de predicción por velocidad de barra, no de Epley ni Brzycki. No se usa para las fórmulas.
- **Epley** `w·(1 + r/30)` (1985) y **Brzycki** `w·36/(37 − r)` (JOPERD 1993; 64:88-90) están confirmadas solo en fuentes secundarias. Coinciden a 10 repeticiones.
- **ACSM 2026** (Currier et al., MSSE 58(4):851-872, DOI 10.1249/MSS.0000000000003897): fuerza con al menos 80 % del 1RM, 2–3 series y al menos 2 sesiones por semana; hipertrofia con al menos 10 series por semana; 2–3 RIR alcanza y llegar al fallo no mejora; «no hay evidencia suficiente para cuantificar un RIR exacto»; y «la progresión no es necesaria para obtener beneficios». **No da regla de progresión ni definición de estancamiento.** Leído en parte.
- **Pelland et al. 2026** (preprint leído completo; el artículo final, de pago, solo en resumen): pendiente de hipertrofia ≈ +0,24 % de tamaño muscular por serie semanal adicional (modelo de raíz cuadrada), dosis mínima efectiva ≈ 4 series fraccionarias por semana, rendimientos decrecientes sin meseta clara, y mayor respaldo relativo para contar la serie indirecta como 0,5.
- **Robinson et al. 2024**: la cifra «0–5 RIR» venía de una nota de prensa y **no está en el preprint**. Lo que sí hay: la hipertrofia mejora de forma aproximadamente lineal al terminar las series más cerca del fallo (−0,019 DME por RIR); en fuerza el intervalo incluye cero. No existe un corte validado.
- **Israetel (MEV/MAV/MRV)**: sin respaldo revisado por pares. No se usan esos nombres ni cifras por músculo en la interfaz.

## Valores por spec

### 028 · Plan alimentario

| Parámetro | Valor | Tipo |
|---|---|---|
| Variación por tipo de día | **Desactivada por defecto.** Si se activa: +5 % en día de entrenamiento y el de descanso baja lo necesario para conservar el promedio semanal; la diferencia sale solo de carbohidratos | Producto (sin estudio en levantadores recreativos) |
| Reparto de energía por comida | 3 comidas: 30/40/30 · 4: 25/35/10/30 · 5: 20/10/30/15/25. Editable | Producto |
| Proteína por comida | Orientación de 0,25 a 0,4 g/kg (unos 20–40 g), nunca un límite ni un fallo | Evidencia parcial (ISSN 2017; Schoenfeld y Aragon 2018) |
| Tolerancia del plan | ±10 % en energía y ±15 % por macro; sin tope superior para proteína. Fuera de eso se informa la limitación | Producto |
| Alimentos equivalentes | Mismo macro dominante y diferencia por 100 g dentro de ±15 % en ese macro y en calorías | Producto (no hay tolerancia publicada) |
| Carbohidratos | Bandas informativas por horas de entrenamiento; **8–12 g/kg solo con 8–12 h de entrenamiento por semana**. La banda «10–12 g/kg» no se confirmó y no se usa | Evidencia parcial |

### 030 · Progresión de entrenamiento

| Parámetro | Valor | Tipo |
|---|---|---|
| Rango de repeticiones | 8–12 con carga; 8–15 con peso corporal | Convención |
| Subir peso | Si en las dos últimas sesiones, con el mismo peso, todas las series llegaron al máximo del rango | Convención (la doble progresión no tiene ensayo propio) |
| Incremento | 2,5 kg; 5 kg si el músculo primario es de tren inferior y el peso es de 60 kg o más. Editable | Producto |
| No subir por esfuerzo | Si el promedio de `effort_rpe` de la última sesión es de 9,5 o más | Producto (coherente con ACSM 2026: 2–3 RIR alcanza) |
| Mantener | Una sola sesión por debajo del mínimo no baja la carga | Producto |
| Ofrecer bajar | Tras 2 sesiones seguidas por debajo del mínimo: 5 % (10 % como alternativa) | Producto |
| Historial mínimo | 2 sesiones del ejercicio en 8 semanas | Producto |

### 031 · Volumen por músculo

| Parámetro | Valor | Tipo |
|---|---|---|
| Ponderación | Serie directa = 1,0; indirecta (músculo secundario) = 0,5; un decimal en pantalla, desglose a pedido | Evidencia parcial (Pelland 2026) |
| Qué series cuentan | Todas las de sesiones realizadas. Si la serie tiene `effort_rpe` y su RIR es mayor a 5 (RPE menor a 5), no cuenta; sin esfuerzo cuenta (se explica la limitación) | Producto |
| Rango orientativo | **10 a 20 series ponderadas por músculo y semana** | Evidencia (ACSM 2026 ≥10; mediana de los estudios 10,5) / Convención (20) |
| Aviso suave por defecto | Menos de 4 series ponderadas: «muy bajo» | Evidencia parcial (dosis mínima efectiva ≈4) |
| Techo | Ninguno. Sobre 25 se aclara que hay pocos estudios | Evidencia |
| Frecuencia | Sin penalización por entrenar un músculo 1 vez por semana con volumen adecuado | Evidencia |
| Por sesión | Aviso suave sobre 12 series ponderadas por músculo en una sesión; no es un límite | Producto (preprint sin revisar) |
| Comparación | Contra el promedio de las últimas 4 semanas cerradas, con mínimo de 3 semanas | Producto |

### 032 · Récords

| Parámetro | Valor | Tipo |
|---|---|---|
| Fórmula de 1RM estimado | Epley, `peso × (1 + reps/30)`, solo con **1 a 10 repeticiones** (más confiable hasta 6). No se muestra con más de 10 | Convención / Producto |
| Banda de incertidumbre mostrada | ±5 % con 1–5 repeticiones y ±8 % con 6–10 | Producto |
| Récord objetivo | Cualquier peso real mayor al anterior con al menos 1 repetición; sin umbral | Evidencia (dato observado, no medición con ruido) |
| «Progreso significativo» por e1RM | **5 % o más sobre el mejor anterior en 2 sesiones comparables, u 8 % o más en una** | Producto (el CV de 4,2 % hace engañoso 2,5 %) |
| Tipos | Los de la spec: peso máximo, repeticiones con el mismo peso, mejor serie, mejor sesión, e1RM y mejor por rango; duración y distancia | Producto |

### 033 · Detección de estancamiento

| Parámetro | Valor | Tipo |
|---|---|---|
| Sesiones sin mejora (N) y semanas mínimas | **Principiante 4 / 3 · Intermedio 5 / 4 · Avanzado 6 / 6**, según la experiencia declarada en el perfil | Producto (no hay definición revisada por pares) |
| Ventana | 12 semanas; 16 para avanzados | Producto |
| Mejor anterior | Mediana de las 2–3 mejores sesiones previas, no la mejor sola (la mejor sola sesga por ruido) | Producto |
| «Mejora clara» | **+1 repetición en la serie principal, o +1 incremento de carga, o +5 % de volumen de sesión** (el 2 % está bajo el ruido), o mismo rendimiento con 1 punto menos de RPE | Producto |
| Mensaje | «Sin progreso reciente»; nunca diagnóstico ni orden. Descartar: reaparece tras 3 sesiones más sin mejora | Producto |

### 034 · Recuperación y fatiga

| Parámetro | Valor | Tipo |
|---|---|---|
| Escalas | 1 a 5 con etiquetas de texto, todo opcional | Producto (las escalas cortas autorreportadas siguen la carga mejor que lo objetivo: Saw 2016) |
| Ventana de recuperación por músculo | **48–72 h** como estimación; 72–96 h tras alto volumen, cercanía al fallo, tren inferior o ejercicios en posición alargada. Nunca bloquea una sesión | Convención |
| Sueño bajo | Menos de 6 h. Craven 2022: la restricción de sueño bajó la fuerza 2,85 % (IC95 % −4,47 a −1,23) | Evidencia |
| Índice de rendimiento relativo | Volumen de la sesión ÷ mediana de las 4 sesiones previas del mismo ejercicio; sesión con al menos 2 ejercicios con 4 previas | Producto |
| Patrones | **Mínimo 4 sesiones por grupo y 8 en total; se reporta solo una diferencia de medianas de 10 % o más (6 % o más con 8 por grupo)**. El 5 % de la spec queda por debajo del ruido | Producto (cálculo propio: con σ≈4 % y n=3, el error de la diferencia es ≈3,3 %) |
| Señal persistente | Fatiga ≥4 o recuperación ≤2 en **5 chequeos seguidos que abarquen 14 días o más**; nota neutral que sugiere apoyo profesional, sin diagnosticar | Producto (el sobreentrenamiento se diagnostica por exclusión: Meeusen 2013) |
| Deload | Por señales, no por calendario. Si se ofrece como guía: 5–7 días con 30–50 % menos de volumen y la intensidad conservada; típico cada 4–8 semanas | Convención (encuesta: 6,4 días cada 5,6 semanas; ensayo con parada total: sin beneficio) |

### 035 · Adherencia

| Parámetro | Valor | Tipo |
|---|---|---|
| Medida | Sesiones realizadas ÷ planificadas por semana; las canceladas salen del denominador | Producto |
| Semana cumplida | 80 % o más **o** al menos 2 sesiones de fuerza (recomendación de la OMS) | Convención + Evidencia (OMS) |
| Ventanas | 4, 8 y 12 semanas cerradas; con menos de 3 semanas cerradas, «pocos datos» | Producto |
| Rachas | Ninguna. Sin penalización por cancelar; reprogramar es un evento normal | Producto |

### 036 · Analizador de rutina

| Parámetro | Valor | Tipo |
|---|---|---|
| Duración estimada | `series × (40 s de ejecución + descanso) + 5 min de calentamiento`, con rango de ±20 % | Producto |
| Descanso | **120 s en compuestos con carga, 75 s en aislamiento** (150 s opcional en compuestos pesados) | Evidencia parcial (Grgic 2018; de Salles 2009) |
| Observaciones | Las de la spec; «reparto desigual» = un grupo con más del doble de series ponderadas que otro de igual prioridad | Producto |

### 037 · Recomendaciones

| Parámetro | Valor | Tipo |
|---|---|---|
| Confianza | Alta: al menos 4 semanas y 10 registros. Media: al menos 2 semanas y 6 registros. Baja: se muestra solo con aviso | Producto |
| Lenguaje | Descriptivo; nunca causal | Producto |
| Máximo visible | 5, con no más de 2 por área | Producto |

### 038 · Dashboard

| Parámetro | Valor | Tipo |
|---|---|---|
| «Peso estable» | Variación del promedio de 7 días dentro de **±0,5 %**, solo en los períodos de 30 y 90 días; en 7 días, «sin datos suficientes» | Evidencia parcial (la fluctuación semanal media es ≈0,35 %: Turicchi 2020; ningún estudio fija ±0,5 %) |
| Pesajes mínimos | 3 pesajes en la ventana (como la spec) | Producto |
| Períodos | 7, 30 y 90 días | Producto |

## Qué no se pudo verificar

Se leyeron sobre todo resúmenes: PubMed y PMC bloquearon varias descargas. Sin verificar queda la regla de ACSM 2009 «2–10 %» (por eso 030 usa valores propios), los coeficientes por ejercicio para series indirectas, la tabla completa de Zourdos 2016, el original de Epley 1985, Pritchard 2024 y la confirmación de las bandas de carbohidratos de Burke 2011 y Thomas 2016. Nada de lo anterior bloquea las specs: todos esos valores están marcados como producto y se pueden ajustar con tus propios datos.
