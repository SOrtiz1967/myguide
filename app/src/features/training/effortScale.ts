import { es } from '../../copy/es'
import type { EffortScale } from '../athlete/athlete'
import type { MeasurementType } from '../exercises/exerciseLists'
import { summarizeSet, type SetValues } from './trainingText'

// Spec 029: el esfuerzo de una serie se guarda en RPE (1,0 a 10,0, pasos de 0,5) y se muestra en la escala que la
// persona prefiere. Equivalencia usada: RIR = 10 − RPE. El esfuerzo percibido tiene un margen de error de alrededor de
// ±1 repetición, y es más confiable cerca del fallo: RIR 0–4 (RPE 6–10) es el rango principal.

export const MIN_RPE = 1
export const MAX_RPE = 10
/** RIR mayor a 4 se acepta pero se presenta como aproximado. */
export const MAX_MAIN_RIR = 4
export const MAX_RIR = 9

export const rirToRpe = (rir: number): number => MAX_RPE - rir

/** RIR de un RPE: solo tiene sentido con RPE entero (con 0,5 sería una repetición y media). */
export const rpeToRir = (rpe: number): number => MAX_RPE - rpe

/** ¿Es un RPE que la base acepta? De 1 a 10 en pasos de 0,5. */
export const isValidRpe = (value: number): boolean =>
  Number.isFinite(value) && value >= MIN_RPE && value <= MAX_RPE && (value * 2) % 1 === 0

/** ¿Está dentro del rango principal (RPE 6–10, RIR 0–4)? Fuera de él se muestra como aproximado. */
export const isMainRange = (rpe: number): boolean => rpe >= MAX_RPE - MAX_MAIN_RIR

const decimal = new Intl.NumberFormat('es-AR', { maximumFractionDigits: 1 })

/** '2 RIR' o 'RPE 8': el valor en la escala elegida. RIR con medio punto se muestra con coma: '1,5 RIR'. */
export function formatEffort(rpe: number, scale: EffortScale): string {
  return scale === 'rir' ? `${decimal.format(rpeToRir(rpe))} RIR` : `RPE ${decimal.format(rpe)}`
}

/** 'RIR 2 ≈ RPE 8': la equivalencia a la vista, para que la conversión no sea una caja negra. */
export function equivalence(rpe: number): string {
  return `RIR ${decimal.format(rpeToRir(rpe))} ≈ RPE ${decimal.format(rpe)}`
}

/** Los valores RPE que ofrece el selector, del mayor al menor esfuerzo, en la escala dada. */
export function effortOptions(scale: EffortScale): { main: number[]; light: number[] } {
  if (scale === 'rir') {
    const range = (from: number, to: number) =>
      Array.from({ length: to - from + 1 }, (_, i) => rirToRpe(from + i))
    return { main: range(0, MAX_MAIN_RIR), light: range(MAX_MAIN_RIR + 1, MAX_RIR) }
  }
  const all: number[] = []
  for (let rpe = MAX_RPE; rpe >= MIN_RPE; rpe -= 0.5) all.push(rpe)
  return { main: all.filter(isMainRange), light: all.filter((rpe) => !isMainRange(rpe)) }
}

/** Texto de un borrador de serie ('' o '8' o '8.5') a RPE; `null` si está vacío y `NaN` si no es válido. */
export function parseEffortInput(text: string): number | null {
  const clean = text.trim()
  if (clean === '') return null
  const value = Number(clean.replace(',', '.'))
  return isValidRpe(value) ? value : Number.NaN
}

/** El borrador de una serie a partir de un RPE guardado. */
export const effortInput = (rpe: number | null | undefined): string =>
  rpe === null || rpe === undefined ? '' : String(rpe)

/** Esfuerzo mínimo y máximo (en RPE) de las series que lo tienen; `null` si ninguna lo tiene. */
export function effortRange(sets: Array<{ effort_rpe?: number | null }>): {
  min: number
  max: number
} | null {
  const values = sets.map((s) => s.effort_rpe).filter((v): v is number => typeof v === 'number')
  return values.length === 0 ? null : { min: Math.min(...values), max: Math.max(...values) }
}

/**
 * La serie con su esfuerzo: '8 repeticiones · 60 kg · 2 RIR'. Si alguna serie del ejercicio tiene esfuerzo, las que
 * no lo tienen lo dicen («esfuerzo: sin dato»): nunca se completa ni se supone (spec 029, FR-004 y FR-006).
 */
export function describeSet(
  type: MeasurementType,
  set: SetValues & { effort_rpe?: number | null },
  scale: EffortScale,
  exerciseHasEffort: boolean,
): string {
  const base = summarizeSet(type, set)
  if (typeof set.effort_rpe === 'number') return `${base} · ${formatEffort(set.effort_rpe, scale)}`
  return exerciseHasEffort ? `${base} · ${es.training.setEffort.effortMissing}` : base
}

/** ¿Alguna de las series tiene esfuerzo? */
export const anySetEffort = (sets: Array<{ effort_rpe?: number | null }>): boolean =>
  sets.some((set) => typeof set.effort_rpe === 'number')
