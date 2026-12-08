# Umbrales de nutrición, adherencia, tendencia de peso y confianza de recomendaciones (specs 030-038)

Método: ronda de búsqueda web (resultados de buscador y fetch parcial). PubMed y PMC bloquearon varios fetch (página de verificación), así que muchas cifras vienen de resúmenes o de fuentes secundarias; se marca cada caso. Etiquetas de confianza: VERIFICADO (texto fuente leído en esta ronda), PARCIAL (abstract/secundaria o notas previas), HEURÍSTICA (decisión de producto sin respaldo directo). Notas previas en `Umbrales cientificos specs MyGuide/` (nutricion_macros_energia.md, adherencia_recomendaciones.md) se dan por leídas; aquí solo se cierran ítems abiertos y se proponen defaults.

## 1. Energía por tipo de día (entrenamiento vs descanso) y bandas de hidratos

### Takeaway
No hay evidencia directa que respalde +5% en días de fuerza con promedio semanal preservado en recreativos; la periodización de hidratos se estudió en resistencia (sleep-low) y no en levantadores. Las bandas de hidratos de ISSN 2017 llegan a 8-12 g/kg solo para volúmenes altos (>=8-12 h/sem); no existe "10-12". Recomendación: variación por tipo de día OFF por defecto; si el usuario la activa, +/-5% con promedio semanal igual, diferencia en hidratos, proteína y grasa constantes, rotulada como heurística.

### Cited Findings
- ISSN nutrient timing (Kerksick 2017, JISSN 14:33, PMID 28919842, DOI 10.1186/s12970-017-0189-4): hidratos "8-12 g/kg/día" para maximizar glucógeno; marco general 5-12 g/kg/día con 8-10 g/kg/día para atletas con ~12 h/sem o más de entrenamiento moderado-alto; "≥8 h" de ejercicio/semana -> 8-12 g/kg/día. El texto leído (primeros 100.000 de 244.000 caracteres) NO contiene "10-12 g/kg". — [PMC5596471](https://pmc.ncbi.nlm.nih.gov/articles/PMC5596471/) (VERIFICADO parcial: segunda mitad del texto no leída)
- Bandas 3-5 / 5-7 / 6-10 / 8-12 g/kg/día según volumen (posición conjunta AND/DC/ACSM, Thomas 2016): solo vía fuentes secundarias en notas previas; en esta ronda el fetch de la tabla y de PubMed falló. Burke 2011 (J Sports Sci 29 S1:S17-S27, DOI 10.1080/02640414.2011.585473, PMID 21660838): paper confirmado pero las cifras diarias no se recuperaron. — [PubMed 21660838](https://pubmed.ncbi.nlm.nih.gov/21660838/); [tabla PMC6019055](https://pmc.ncbi.nlm.nih.gov/articles/PMC6019055/table/nuy001-T3) (PARCIAL/secundaria)
- Sleep-low (Marquet 2016, MSSE, 21 triatletas, misma ingesta diaria de hidratos pero distinto momento): mejora de 10 km (-2,9% vs -0,10%) en atletas de resistencia; no hay datos en levantadores. — [PubMed 26741119](https://pubmed.ncbi.nlm.nih.gov/26741119/) (abstract)
- Revisión periodización de hidratos (Gejl & Nybo 2021, JISSN, DOI 10.1186/s12970-021-00435-3): solo atletas de resistencia con VO2max alto. — [JISSN](https://Jissn.Biomedcentral.com/counter/pdf/10.1186/s12970-021-00435-3.pdf) (resultado de búsqueda, resumen)
- Impey 2018 (Sports Med 48:1031, PMID 29453741): "fuel for the work required"; hidratos ajustados día a día a la demanda de la sesión. — [PubMed](https://pubmed.ncbi.nlm.nih.gov/29453741/) (PARCIAL, abstract)
- Ventana anabólica / timing: Aragon & Schoenfeld 2013 (JISSN 10:5), sin ventana estrecha — [PMC3577439](https://pmc.ncbi.nlm.nih.gov/articles/PMC3577439) (PARCIAL).

### Inferences
- Una sesión de fuerza de 60 min (3,5-6 MET, Compendium 2011, PMID 21681120) son cientos de kcal, pero eso ya está en el factor de actividad semanal; +5% (~100-125 kcal sobre 2.500) es cuantitativamente plausible pero NO validado. Confianza: HEURÍSTICA.
- Rango de hidratos para fuerza recreativa (1 h/día): la banda 5-7 g/kg de la posición conjunta (PARCIAL) es el límite superior razonable; 8-12 solo para volúmenes de resistencia extremos.
- Default propuesto: variación OFF. Si ON: entrenamiento +5%, descanso reducido para igualar la media semanal (con 4 días de entreno/3 de descanso: descanso ≈ -6,7%), tope de +/-10% si el usuario edita. Solo hidratos varían.

### Gaps
- Ningún estudio que compare días diferenciados vs plano en levantadores recreativos con promedio semanal igual. Stellingwerff/Burke 2019 y Burke 2021 no se leyeron en esta ronda.
- Texto completo de Thomas 2016 y Burke 2011 para las bandas bajas: pendiente.

## 2. Distribución por comida y timing

### Takeaway
La proteína por toma ~0,25-0,40 g/kg (20-40 g) cada 3-4 h está respaldada por ISSN; el timing pierde peso frente al total diario (meta-análisis 2013). No hay evidencia de reparto porcentual de energía entre 3-5 comidas; los splits son convención de producto.

### Cited Findings
- ISSN 2017: 20-40 g (~0,25-0,40 g/kg) de proteína de calidad cada 3-4 h asociado a MPS y composición favorables; ~10 g de EAA o 20-40 g maximizan la MPS; proteína post-ejercicio hasta 2 h tras la sesión da aumento de MPS; 30-40 g de caseína antes de dormir elevan MPS nocturna; músculos sensibilizados ~24 h. Pre y/o post: hidratos+proteína o proteína sola pueden apoyar fuerza y composición. — [PMC5596471](https://pmc.ncbi.nlm.nih.gov/articles/PMC5596471/) (VERIFICADO parcial)
- Schoenfeld, Aragon, Krieger 2013 (JISSN 10:53, PMID 24299050): 20 estudios fuerza (n=478) y 23 hipertrofia (n=525); meta-regresión con covariables: sin diferencia significativa entre timing y control; el confusor principal es la proteína total. — [PubMed](https://pubmed.ncbi.nlm.nih.gov/24299050/); [PMC3879660](https://pmc.ncbi.nlm.nih.gov/articles/PMC3879660) (PARCIAL, resumen de búsqueda)
- Schoenfeld & Aragon 2018 (PMID 29497353): 0,4 g/kg/comida en >=4 comidas para >=1,6 g/kg/día; 2,2 g/kg/día -> 0,55 g/kg/comida — [PubMed](https://pubmed.ncbi.nlm.nih.gov/29497353/) (de notas previas)
- Trommelen 2023 (PMID 38118410): 100 g > 25 g en respuesta anabólica prolongada, estudio agudo discutido — [PubMed](https://pubmed.ncbi.nlm.nih.gov/38118410/) (de notas previas)
- Distribución porcentual de energía por comida (30/40/30, 25/35/10/30): ninguna fuente encontrada.

### Inferences (HEURÍSTICA)
- Proteína por comida: orientación suave 0,25-0,40 g/kg, nunca fallo ni límite.
- Splits por defecto (editables), solo sugerencia de reparto del objetivo diario: 3 comidas 30/40/30; 4 comidas 25/30/15/30 (con snack); 5 comidas 25/10/30/10/25... recomendado más simple: 4 = 25/30/15/30; 5 = 20/10/30/15/25. Presentarlos como "punto de partida", no como regla científica. Pre/post-entrenamiento: sin split extra; se puede sugerir proteína+hidratos en una comida dentro de ~2 h tras la sesión, sin lenguaje de "ventana".

### Gaps
- Sin base empírica para los porcentajes. Sin lectura del texto completo de Moore 2015 ni Areta 2013 (conocidos por título, no verificados aquí).

## 3. Tolerancia de precisión en macros

### Takeaway
El error es grande en cada eslabón: autorreporte de energía (subestimación sistemática, DE individual cercana a 20%), porciones (15-20% en fotos), IA (~36% MAPE, notas previas) y tolerancia de etiquetas (20%). +/-10% como criterio de "cumplido" es estricto frente al ruido; usar +/-10% como verde, 10-20% como "cerca" y solo informar, sin alertar.

### Cited Findings
- Autorreporte vs agua doblemente marcada: subestimación frecuente; errores individuales de 50% "no raros"; DE del error individual cercana a 20% incluso en no obesos (Schoeller, Metabolism 1995, PMID 7869932). — [PubMed 7869932](https://pubmed.ncbi.nlm.nih.gov/7869932/) (abstract vía búsqueda; autoría no confirmada en resultado)
- Hill & Davies 2001 (Br J Nutr, PMID 11348556): subregistro generalizado frente al gasto, asociado a restricción dietaria y nivel socioeconómico. — [PubMed](https://pubmed.ncbi.nlm.nih.gov/11348556/) (abstract)
- Revisión sistemática: subregistro fuerte y consistente que varía con el IMC. — [PMC7350526](https://pmc.ncbi.nlm.nih.gov/articles/PMC7350526/) (abstract)
- Porciones: ayuda visual con fotos vs descripciones textuales, estas últimas más precisas (Lucassen 2021, PMID 33761165); sobreestimación de 15-20% de energía y grasa con fotos en un estudio antiguo (Br J Nutr, food photography II). — [PubMed](https://pubmed.ncbi.nlm.nih.gov/33761165/); [Cambridge](https://cambridge.org/core/journals/british-journal-of-nutrition/article/food-photography-ii-use-of-food-photographs-for-estimating-portion-size-and-the-nutrient-content-of-meals/ADD7A1BF0D599DAC908DD6E2D4AE40B9) (abstract/secundaria)
- Etiquetas: tolerancia de cumplimiento 20% (calorías, grasas, azúcares, sodio <=120% del declarado; proteína, hidratos, fibra >=80%) según CFIA/FDA; EU +/-20% en varios nutrientes. — [CFIA](https://inspection.canada.ca/en/food-labels/labelling/industry/nutrition-labelling/additional-information/compliance-test); [FDA guidance](https://www.fda.gov/regulatory-information/search-fda-guidance-documents/guidance-industry-guide-developing-and-using-data-bases-nutrition-labeling) (PARCIAL; leído vía resumen de búsqueda, no el 21 CFR 101.9(g))
- IA: ~36-37% MAPE en peso/energía (3 LLM) — [PMC12513282](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC12513282/) (de notas previas, no releído).

### Inferences
- Defaults: macros "en rango" si dentro de +/-10% del objetivo diario (calorías) y +/-15% (cada macro); proteína "cumplida" desde 90% sin tope superior. Heurística, coherente con error de entrada >=10-20%. Semana: evaluar promedio de 7 días antes que el día.
- Entradas estimadas por IA: mostrar rango +/-35% hasta que el usuario confirme/ajuste.

### Gaps
- Error de bases de composición vs medición de laboratorio (no encontré estudio específico en esta ronda). Error de apps comerciales: sin fuente.

## 4. Tendencia de peso, ritmo y pesajes mínimos

### Takeaway
Variación intrasemanal normal ~0,35% (Turicchi; notas previas) y patrón semanal (Orsama), así que +/-0,5% sobre media de 7 días como "estable" es plausible (HEURÍSTICA con respaldo indirecto). Ritmos: pérdida 0,5-1%/sem, ganancia 0,25-0,5%/sem (recomendaciones de expertos, no umbrales validados). Pesaje semanal basta para el beneficio; mínimo práctico 3-4 pesajes/semana.

### Cited Findings
- Orsama 2014 (PMID 24504358, DOI 10.1159/000356147): patrón semanal, máximo domingo/lunes — [PubMed](https://pubmed.ncbi.nlm.nih.gov/24504358/) (notas previas)
- Turicchi 2020 NoHoW: variación intra-semana ~0,35% — [White Rose](https://eprints.whiterose.ac.uk/id/eprint/162249/) (notas previas)
- Garthe 2011 (PMID 21896944): -0,7%/sem vs -1,4%/sem con mejores cambios de composición en el ritmo lento (atletas de élite, n≈24) — [PubMed](https://www.pubmed.gov/21896944/) (notas previas)
- Helms 2014 (PMID 24864135): ~0,5-1%/sem; Iraki 2019 (PMID 31247944): 0,25-0,5%/sem en novatos/intermedios — [PubMed](https://pubmed.ncbi.nlm.nih.gov/31247944/) (notas previas, recomendaciones de expertos)
- Thomas 2014 JADA 114(6):857-861, DOI 10.1016/j.jand.2014.02.003: la regla de Wishnofsky (3500 kcal/lb, 7700 kcal/kg) es "outdated and inaccurate" según resumen. Ojo: título exacto y autoría no confirmados; el comentario Int J Obes 2013 (Thomas, Martin, Lettieri; 37:1611) mostró pérdida real 20,1 lb frente a 27,6 lb predichas. — [PMC4035446](https://pmc.ncbi.nlm.nih.gov/articles/PMC4035446); [Int J Obes DOI 10.1038/ijo.2013.113](https://www.nature.com/articles/ijo2013113) (PARCIAL; la confusión de referencia queda marcada)
- Frecuencia de pesaje: revisión sistemática, beneficio ya con pesaje semanal sin extra por diario; cohorte de 10.000 usuarios de báscula inteligente, media de 2,8 pesajes/sem, correlación débil entre frecuencia y cambio (r=-0,111). — [Sydney](https://www.sydney.edu.au/news-opinion/news/2024/07/09/how-often-should-you-really-weigh-yourself-.html) (secundaria); [PubMed 34075879](https://pubmed.ncbi.nlm.nih.gov/34075879/) (abstract)
- Peso en ayunas vs no: no se encontró fuente primaria.

### Inferences
- Defaults (HEURÍSTICA): media móvil 7 días (>=3 pesajes en la ventana); "estable" si |tendencia semanal| <0,5% del peso; juzgar tendencia con >=3 semanas con >=3 pesajes/sem (mejor 4 semanas); en fuerza/ganancia y mujeres con ciclo, tolerar fluctuaciones de 0,5-2 kg sin alarma (The Conversation, secundaria). Sugerir pesar a la misma hora (mañana tras ir al baño) como consejo, no requisito.
- Banda de ritmo: pérdida 0,25-1%/sem "en rango", >1% "rápido, ¿revisamos?", sin penalizar; ganancia 0,1-0,5%/sem.
- Valor de 7700 kcal/kg solo como aproximación de corto plazo, mostrar siempre con incertidumbre (Hall 2011, PMID 21872751, modelo dinámico, notas previas).

### Gaps
- Hall 2011/Thomas 2014 no leídos en texto completo; no se cuantificó la DE diaria del peso; ayunas vs no sin cita.

## 5. Métrica de adherencia semanal y ventanas

### Takeaway
No hay umbral científico de "buena adherencia" >=80%; es convención. La evidencia disponible apoya medición flexible, perdón de omisiones y evitar rachas punitivas.

### Cited Findings
- Lally 2010 (Eur J Soc Psychol, DOI 10.1002/ejsp.674): 96 universitarios, 84 días; media 66 días hasta automaticidad máxima (rango 18-254); perder una oportunidad no afectó materialmente; la gran inconsistencia sí impide el hábito. — [UCL](https://www.ucl.ac.uk/news/2009/aug/how-long-does-it-take-form-habit); [BPS](https://bps.org.uk/research-digest/how-form-habit) (PARCIAL, resúmenes del grupo)
- Van Roie 2025 (J Sci Med Sport): 54 estudios, asistencia 10-100%, solo 7 <60%; solo 9 midieron compromiso real — [PDF](https://documentserver.uhasselt.be/bitstream/1942/48122/4/1-s2.0-S1440244025004360-main.pdf) (notas previas)
- Metanálisis en sarcopenia: adherencia agrupada 85% (IC95% 0,79-0,89) — [Age Ageing 2025](https://academic.oup.com/ageing/article/54/4/afaf094/8116545) (notas previas)
- Rachas: no hay ensayo aleatorizado en actividad física (búsqueda sin hallazgo). Un estudio de racha intacta vs rota (INSEAD resumen) mostró más sesiones de fuerza con racha intacta (66,2% vs 57,9%); datos de Duolingo son de empresa. Mazeas 2022 (JMIR 24(1):e26779) es revisión/metanálisis de gamificación y actividad física, no estudia rachas. — [INSEAD](https://knowledge.insead.edu/marketing/consumer-streaks-are-motivating-key-keeping-them-alive); [JMIR e26779](https://jmir.org/2022/1/e26779) (secundaria/abstract)
- AVE (Marlatt & Gordon) y Teixeira 2012 (PMID 22726453) en notas previas.
- OMS 2020: >=2 días/sem de fuerza — [PMC7719906](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC7719906/) (notas previas)

### Inferences (HEURÍSTICA)
- Semana cerrada: adherencia = sesiones completadas / planificadas (cap 100%); sesiones canceladas por el usuario salen del denominador (neutras); semana cuenta como "cumplida" con >=80% o con >=2 sesiones de fuerza (mínimo OMS), lo que sea más favorable.
- Ventanas: 4, 8 y 12 semanas cerradas (media de adherencias semanales). "Pocos datos" si <3 semanas cerradas con plan; entre 3 y 4 semanas mostrar sin etiqueta de tendencia.
- Sin racha que se reinicie; si se muestra, "semanas activas en las últimas 12" (acumulativo). Omisión aislada nunca modifica el mensaje; usar redacción situacional.
- Epton (autoafirmación/intenciones) y Fogg no se verificaron; no se citan.

### Gaps
- Sin fuente primaria para >=80%. Rhea/Hass/Dishman originales no verificados. Sin ensayo sobre rachas en fuerza.

## 6. Confianza de recomendaciones y ventanas de resumen

### Takeaway
Ninguna fuente primaria fija tamaños mínimos de muestra para recomendaciones en apps; los umbrales del borrador son criterio de producto. Se recomienda lenguaje descriptivo y de incertidumbre, nunca causal.

### Cited Findings
- Autorreporte con ruido sistemático (sección 3) y variación semanal natural del peso (sección 4): motivos para no inferir de pocos datos. — fuentes citadas arriba.
- Pesaje semanal es suficiente para beneficio (sección 4); no hay estudio sobre mínimo de registros para declaraciones de tendencia.
- Regresión a la media y diseño de lenguaje de incertidumbre: no se buscaron fuentes primarias en esta ronda.

### Inferences (HEURÍSTICA)
- Confianza alta: >=4 semanas y >=10 registros (peso o ingesta); media: >=2 semanas y >=6; baja: menos de eso -> "pocos datos", sin recomendación de cambio. Coincide con el borrador; razonable porque el error semanal (~0,35% en peso) y el subregistro (DE ~20%) se promedian con pocas observaciones.
- Redacción: "En las últimas 4 semanas tu promedio fue X; con estos datos parece que...", sin "porque" ni "debido a"; usar "podría", rangos y opción de ignorar. Un cambio de peso entre ventanas no debe atribuirse a un cambio de dieta (observacional).
- Ventanas de resumen 7/30/90 días: 7 días solo descriptivo (cifras del período, sin tendencias), 30 y 90 con medias y comparación con el período anterior, siempre descriptivo. Una sola semana atípica tras un valor extremo suele revertir (regresión a la media), así que no recomendar cambios de objetivo sobre una semana.

### Gaps
- Sin literatura citable sobre mínimos de muestra, regresión a la media en autorregistros ni redacción de incertidumbre en apps.

## 7. Equivalencia en sustitución de alimentos

### Takeaway
Las listas de intercambio de ADA/AND definen equivalencia por porción con macros fijos, no por tolerancia porcentual; no encontré tolerancia numérica en las GAPA.

### Cited Findings
- Lista Almidones ADA/AND: ~15 g hidratos, 3 g proteína, 0-1 g grasa, 80 kcal por porción; legumbres 15 g H, 7 g P, 0-3 g G, 125 kcal en una versión de UCSF; sistema creado por ADA y Academy. — [MTSU Pressbooks](https://mtsu.pressbooks.pub/nutrition/back-matter/appendix-b-the-exchange-lists-for-meal-planning/); [UCSF](https://dtc.ucsf.edu/pdfs/FoodLists.pdf) (PARCIAL, reproducciones secundarias; lista oficial no leída)
- GAPA Argentina (aprobadas por Boletín Oficial 2019): porciones diarias por grupo, p. ej. 3 porciones de hortalizas (400 g), 2 de frutas (300 g), opcionales máx 270 kcal en dieta de 2000 kcal; no se halló lista de intercambio por macros con tolerancia. — [Boletín Oficial](https://www.boletinoficial.gob.ar/detalleAviso/primera/206272/20190425); [Argentina.gob.ar](https://argentina.gob.ar/salud/alimentacion-saludable/grafico) (PARCIAL, vía secundaria Arcor para cifras)

### Inferences (HEURÍSTICA)
- Criterio propuesto: mismo grupo alimentario y mismo macro dominante (>=50% de las kcal), y para la porción equivalente en el macro dominante diferencia <=10-15% (consistente con el error de etiquetas de 20% y listas de intercambio con 15 g H por porción); calorías totales dentro de +/-15%. Mostrar la diferencia real de los otros macros.

### Gaps
- No hay tolerancia publicada; Manual de Aplicación GAPA no leído.

## Resumen de defaults propuestos
| Parámetro | Valor | Confianza |
|---|---|---|
| Variación por tipo de día | OFF; si ON +5% entreno, resto compensa, solo hidratos | HEURÍSTICA |
| Hidratos fuerza recreativa | 3-7 g/kg; 8-12 solo >=8 h/sem de resistencia | PARCIAL |
| Proteína por comida | 0,25-0,40 g/kg, informativo | VERIFICADO (ISSN) |
| Splits comidas | 30/40/30; 25/30/15/30; 20/10/30/15/25 | HEURÍSTICA |
| Tolerancia macros | +/-10% kcal, +/-15% macro, proteína sin tope | HEURÍSTICA |
| Peso estable | |tendencia 7d| <0,5%/sem, >=3 pesajes/sem | HEURÍSTICA + PARCIAL |
| Ritmo pérdida / ganancia | 0,25-1% / 0,1-0,5% por semana | PARCIAL |
| Adherencia buena | >=80% o >=2 sesiones/sem; cancelaciones neutras | HEURÍSTICA |
| Ventanas / pocos datos | 4/8/12 semanas; <3 semanas cerradas = pocos datos | HEURÍSTICA |
| Confianza | alta >=4 sem y >=10; media >=2 y >=6 | HEURÍSTICA |
