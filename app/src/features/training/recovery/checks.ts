// Spec 034: chequeo de sesión. Escalas de 1 a 5 con etiquetas en texto; todo opcional y sin valor por defecto.

export const SCALE = [1, 2, 3, 4, 5] as const
export type ScaleValue = (typeof SCALE)[number]

export const ACHES = [
  'neck',
  'shoulders',
  'elbows',
  'wrists',
  'upper_back',
  'lower_back',
  'hips',
  'knees',
  'ankles',
  'other',
] as const
export type Ache = (typeof ACHES)[number]

export interface PreCheck {
  sleep: number | null
  energy: number | null
  fatigue: number | null
  stress: number | null
  aches: Ache[]
  note: string
}

export interface PostCheck {
  performance: number | null
  difficulty: number | null
  completed: boolean | null
  note: string
}

export interface StoredCheck {
  session_id: string
  pre_sleep: number | null
  pre_energy: number | null
  pre_fatigue: number | null
  pre_stress: number | null
  pre_aches: Ache[] | null
  pre_note: string | null
  post_performance: number | null
  post_difficulty: number | null
  post_completed: boolean | null
  post_note: string | null
}

export const emptyPre = (): PreCheck => ({
  sleep: null,
  energy: null,
  fatigue: null,
  stress: null,
  aches: [],
  note: '',
})
export const emptyPost = (): PostCheck => ({
  performance: null,
  difficulty: null,
  completed: null,
  note: '',
})

export const preOf = (check: StoredCheck | null | undefined): PreCheck =>
  check
    ? {
        sleep: check.pre_sleep,
        energy: check.pre_energy,
        fatigue: check.pre_fatigue,
        stress: check.pre_stress,
        aches: check.pre_aches ?? [],
        note: check.pre_note ?? '',
      }
    : emptyPre()

export const postOf = (check: StoredCheck | null | undefined): PostCheck =>
  check
    ? {
        performance: check.post_performance,
        difficulty: check.post_difficulty,
        completed: check.post_completed,
        note: check.post_note ?? '',
      }
    : emptyPost()

/** El JSON que recibe `save_session_check`: cada campo va explícito, así `null` borra lo que se quitó. */
export const preJson = (pre: PreCheck) => ({
  sleep: pre.sleep,
  energy: pre.energy,
  fatigue: pre.fatigue,
  stress: pre.stress,
  aches: pre.aches.length === 0 ? null : pre.aches,
  note: pre.note.trim() === '' ? null : pre.note.trim(),
})

export const postJson = (post: PostCheck) => ({
  performance: post.performance,
  difficulty: post.difficulty,
  completed: post.completed,
  note: post.note.trim() === '' ? null : post.note.trim(),
})
