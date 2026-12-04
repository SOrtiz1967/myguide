// Spec 031: los 18 músculos del catálogo (spec 005) se agrupan para la pantalla. La agrupación vive en la aplicación
// para poder cambiarla sin migración ni tocar datos guardados.

export const MUSCLE_GROUPS = [
  'chest',
  'back',
  'shoulders',
  'biceps',
  'triceps',
  'forearms',
  'quadriceps',
  'hamstrings',
  'glutes',
  'calves',
  'hips',
  'abdominals',
  'neck',
] as const

export type MuscleGroup = (typeof MUSCLE_GROUPS)[number]

const MEMBERS: Record<MuscleGroup, readonly string[]> = {
  chest: ['chest'],
  back: ['lats', 'middle back', 'traps', 'lower back'],
  shoulders: ['shoulders'],
  biceps: ['biceps'],
  triceps: ['triceps'],
  forearms: ['forearms'],
  quadriceps: ['quadriceps'],
  hamstrings: ['hamstrings'],
  glutes: ['glutes'],
  calves: ['calves'],
  hips: ['adductors', 'abductors'],
  abdominals: ['abdominals'],
  neck: ['neck'],
}

/** `full_body` no cuenta como grupo: se informa aparte, sin sumarlo a ninguno. */
export const FULL_BODY = 'full_body'

const GROUP_OF = new Map<string, MuscleGroup>(
  MUSCLE_GROUPS.flatMap((group) => MEMBERS[group].map((muscle) => [muscle, group] as const)),
)

/** El grupo de un músculo del catálogo, o `null` para `full_body` y valores desconocidos. */
export const groupOf = (muscle: string): MuscleGroup | null => GROUP_OF.get(muscle) ?? null
