export const RECORD_TYPES = [
  'max_weight',
  'reps_at_weight',
  'best_set_volume',
  'best_session_volume',
  'best_e1rm',
  'best_in_range',
  'best_duration',
  'best_distance',
] as const

export type RecordType = (typeof RECORD_TYPES)[number]

/** Un evento de récord tal como lo devuelve `exercise_records` (con los números ya convertidos). */
export interface RecordEvent {
  type: RecordType
  repRange: string | null
  value: number
  weightKg: number | null
  reps: number | null
  sessionId: string
  sessionDate: string
  setPosition: number | null
  /** El primer evento del tipo: punto de partida, no un récord anunciable. */
  isBaseline: boolean
}

export interface RecordRow {
  record_type: string
  rep_range: string | null
  value: number | string
  weight_kg: number | string | null
  reps: number | null
  session_id: string
  session_date: string
  set_position: number | null
  is_baseline: boolean
}

const isRecordType = (value: string): value is RecordType =>
  (RECORD_TYPES as readonly string[]).includes(value)

export function toEvent(row: RecordRow): RecordEvent | null {
  if (!isRecordType(row.record_type)) return null
  return {
    type: row.record_type,
    repRange: row.rep_range,
    value: Number(row.value),
    weightKg: row.weight_kg === null ? null : Number(row.weight_kg),
    reps: row.reps,
    sessionId: row.session_id,
    sessionDate: row.session_date,
    setPosition: row.set_position,
    isBaseline: row.is_baseline,
  }
}

/** Lo que identifica una «línea» de récords: el tipo y su rango o peso. */
export const lineKey = (event: RecordEvent): string =>
  `${event.type}|${event.repRange ?? ''}|${event.type === 'reps_at_weight' ? (event.weightKg ?? '') : ''}`

/** El récord vigente de cada línea: el último evento. Los eventos vienen en orden cronológico. */
export function currentRecords(events: readonly RecordEvent[]): RecordEvent[] {
  const latest = new Map<string, RecordEvent>()
  for (const event of events) latest.set(lineKey(event), event)
  return [...latest.values()]
}

/** El evento anterior de la misma línea (para medir cuánto mejoró), o `null` si es el primero. */
export function previousOf(events: readonly RecordEvent[], event: RecordEvent): RecordEvent | null {
  const index = events.indexOf(event)
  for (let i = index - 1; i >= 0; i--) if (lineKey(events[i]!) === lineKey(event)) return events[i]!
  return null
}

/** Los eventos de una sesión que son récords (no puntos de partida), para el aviso al guardar. */
export const newRecordsOf = (events: readonly RecordEvent[], sessionId: string): RecordEvent[] =>
  events.filter((event) => event.sessionId === sessionId && !event.isBaseline)

/** Los puntos de partida de una sesión. */
export const baselinesOf = (events: readonly RecordEvent[], sessionId: string): RecordEvent[] =>
  events.filter((event) => event.sessionId === sessionId && event.isBaseline)
