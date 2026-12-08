import { es } from '../../../copy/es'
import type { ProgressRow } from '../progress/series'
import { StagnationDetail } from './StagnationDetail'
import { useExerciseStagnation, useLevel } from './useStagnation'

const t = es.stagnation

/** El progreso reciente de un ejercicio, en su pantalla de evolución (spec 033). Solo observa. */
export function StagnationCard({ exerciseId, rows }: { exerciseId: string; rows: ProgressRow[] }) {
  const { level } = useLevel()
  const { isPending, evaluation } = useExerciseStagnation(exerciseId, rows)
  if (isPending || !evaluation) return null
  return (
    <section aria-labelledby="estancamiento-titulo" className="card flex flex-col gap-3">
      <h2 id="estancamiento-titulo" className="text-lg font-extrabold">
        {t.card.title}
      </h2>
      {/* Descartado: se muestra el estado sin repetir el aviso. */}
      {evaluation.dismissed && evaluation.result.status === 'stagnant' ? (
        <p className="text-sm text-muted">{t.dismissed}</p>
      ) : (
        <StagnationDetail exerciseId={exerciseId} evaluation={evaluation} level={level} />
      )}
    </section>
  )
}
