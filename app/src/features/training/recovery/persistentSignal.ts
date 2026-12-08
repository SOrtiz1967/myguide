// Spec 034 (US3): señal persistente. Fatiga alta (4 o 5) o energía baja (1 o 2) declaradas en al menos 5 chequeos
// consecutivos que abarquen 14 días o más. Criterio de producto: no diagnostica, solo sugiere apoyo profesional.
export const MIN_CHECKS = 5
export const MIN_SPAN_DAYS = 14

export type SignalKind = 'fatigue' | 'energy'

export interface SignalCheck {
  date: string
  fatigue: number | null
  energy: number | null
}

export interface PersistentSignal {
  kind: SignalKind
  checks: number
  spanDays: number
  /** Primer y último chequeo de la racha: identifica la señal para poder descartarla. */
  start: string
  end: string
}

const days = (a: string, b: string) =>
  Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000)

function latestRun(
  checks: readonly SignalCheck[],
  pick: (c: SignalCheck) => number | null,
  hit: (value: number) => boolean,
  kind: SignalKind,
): PersistentSignal | null {
  // Solo cuentan los chequeos que declaran ese campo; un chequeo sin el dato no corta ni suma.
  const sorted = [...checks]
    .filter((c) => pick(c) !== null)
    .sort((a, b) => a.date.localeCompare(b.date))
  let run: SignalCheck[] = []
  for (let i = sorted.length - 1; i >= 0; i--) {
    if (!hit(pick(sorted[i]!)!)) break
    run = [sorted[i]!, ...run]
  }
  if (run.length < MIN_CHECKS) return null
  const spanDays = days(run[0]!.date, run.at(-1)!.date)
  if (spanDays < MIN_SPAN_DAYS - 1) return null
  return {
    kind,
    checks: run.length,
    spanDays: spanDays + 1,
    start: run[0]!.date,
    end: run.at(-1)!.date,
  }
}

/** La señal vigente (la racha más reciente), o `null`. La fatiga tiene prioridad sobre la energía. */
export function persistentSignal(checks: readonly SignalCheck[]): PersistentSignal | null {
  return (
    latestRun(
      checks,
      (c) => c.fatigue,
      (v) => v >= 4,
      'fatigue',
    ) ??
    latestRun(
      checks,
      (c) => c.energy,
      (v) => v <= 2,
      'energy',
    )
  )
}
