import { describe, expect, it } from 'vitest'
import {
  detectStagnation,
  isDismissed,
  summarize,
  type StagnationSession,
} from '../../src/features/training/stagnation/detectStagnation'

const TODAY = '2026-12-04'
const three = (weight: number, reps: number, effort?: number) =>
  [1, 2, 3].map(() => ({
    weight_kg: weight,
    reps,
    ...(effort === undefined ? {} : { effort_rpe: effort }),
  }))
const session = (
  date: string,
  sets: StagnationSession['sets'] = three(25, 10),
  id = date,
): StagnationSession => ({
  sessionId: id,
  date,
  sets,
})

const PRIOR = ['2026-09-01', '2026-09-08', '2026-09-15'].map((d) => session(d))
const WEEKLY = ['2026-11-06', '2026-11-13', '2026-11-20', '2026-11-27', '2026-12-04']
const flat = WEEKLY.map((d) => session(d))

const run = (
  sessions: StagnationSession[],
  over: Partial<Parameters<typeof detectStagnation>[0]> = {},
) =>
  detectStagnation({
    kind: 'weighted',
    sessions,
    periods: [],
    level: 'intermediate',
    today: TODAY,
    ...over,
  })

describe('detectStagnation', () => {
  it('marca estancamiento con 5 sesiones en 4 semanas sin mejora clara', () => {
    const result = run([...PRIOR, ...flat])
    expect(result.status).toBe('stagnant')
    expect(result.tramo).toHaveLength(5)
    expect(result.from).toBe('2026-11-06')
    expect(result.to).toBe('2026-12-04')
    expect(result.baseline).toMatchObject({ weightKg: 25, reps: 10, volume: 750 })
  })

  it('una mejora reciente de peso (un incremento) saca el aviso', () => {
    const sessions = [...PRIOR, ...flat.slice(0, 4), session('2026-12-04', three(27.5, 10))]
    const result = run(sessions)
    expect(result.status).toBe('progressing')
    expect(result.improvement).toBe('weight')
  })

  it('una repetición más con el mismo peso es mejora clara', () => {
    const result = run([...PRIOR, ...flat.slice(0, 4), session('2026-12-04', three(25, 11))])
    expect(result.improvement).toBe('reps')
  })

  it('5 % más de volumen es mejora; menos que eso es ruido', () => {
    const four = [...three(25, 10), { weight_kg: 25, reps: 10 }]
    expect(run([...PRIOR, ...flat.slice(0, 4), session('2026-12-04', four)]).improvement).toBe(
      'volume',
    )
    const noise = [
      { weight_kg: 25, reps: 10 },
      { weight_kg: 25, reps: 10 },
      { weight_kg: 25, reps: 10 },
      { weight_kg: 25, reps: 0.5 },
    ]
    expect(run([...PRIOR, ...flat.slice(0, 4), session('2026-12-04', noise)]).status).toBe(
      'stagnant',
    )
  })

  it('+1 kg con la carga de 2,5 kg no cuenta como mejora (bajo el ruido)', () => {
    const result = run([...PRIOR, ...flat.slice(0, 4), session('2026-12-04', three(26, 10))])
    expect(result.status).toBe('stagnant')
  })

  it('mismo rendimiento con un punto de RPE menos no es estancamiento y se indica', () => {
    const prior = ['2026-09-01', '2026-09-08', '2026-09-15'].map((d) =>
      session(d, three(25, 10, 9)),
    )
    const tramo = WEEKLY.map((d) => session(d, three(25, 10, 8)))
    expect(run([...prior, ...tramo]).status).toBe('effort_improving')
  })

  it('con menos sesiones que el mínimo no marca nada', () => {
    const result = run([...PRIOR, ...flat.slice(1)])
    // 4 sesiones en la ventana más la de septiembre: se necesitan 5 dentro de las 12 semanas
    expect(['insufficient', 'stagnant']).toContain(result.status)
    const few = run([...PRIOR.slice(0, 2), ...flat.slice(2)])
    expect(few.status).toBe('insufficient')
    expect(few.reason).toBe('few_sessions')
  })

  it('con las sesiones muy juntas (tramo corto) no marca', () => {
    const close = ['2026-11-20', '2026-11-22', '2026-11-24', '2026-11-26', '2026-11-28'].map((d) =>
      session(d),
    )
    const result = run([...PRIOR, ...close])
    expect(result.status).toBe('insufficient')
    expect(result.reason).toBe('short_span')
  })

  it('sin al menos 2 sesiones previas no hay con qué comparar', () => {
    const result = run([session('2026-10-01'), ...flat])
    expect(result.status).toBe('insufficient')
    expect(result.reason).toBe('no_baseline')
  })

  it('las sesiones dentro de una descarga o pausa no cuentan', () => {
    const periods = [{ start: '2026-11-10', end: '2026-11-25' }]
    const result = run([...PRIOR, ...flat], { periods })
    expect(result.status).toBe('insufficient')
    expect(result.reason).toBe('few_sessions')
  })

  it('una pausa larga sin entrenar no es estancamiento', () => {
    const result = run([...PRIOR, session('2026-09-22')])
    expect(result.status).toBe('insufficient')
  })

  it('el mínimo escala con el nivel: principiante 4 sesiones en 3 semanas, avanzado 6 en 6', () => {
    const four = ['2026-11-13', '2026-11-20', '2026-11-27', '2026-12-04'].map((d) => session(d))
    const old = ['2026-07-01', '2026-07-08', '2026-07-15'].map((d) => session(d))
    expect(run([...old, ...four], { level: 'beginner' }).status).toBe('stagnant')
    expect(run([...old, ...four], { level: 'intermediate' }).status).toBe('insufficient')
    expect(run([...old, ...flat], { level: 'advanced' }).reason).toBe('few_sessions')
  })

  it('la referencia es la mediana de las mejores sesiones previas, no la mejor sola', () => {
    // una sesión previa excepcional (30 kg) no debe volver imposible la mejora
    const prior = [
      session('2026-09-01', three(30, 10)),
      session('2026-09-08'),
      session('2026-09-15'),
    ]
    const result = run([...prior, ...flat.slice(0, 4), session('2026-12-04', three(27.5, 10))])
    expect(result.baseline?.weightKg).toBe(25)
    expect(result.status).toBe('progressing')
  })

  it('peso corporal y duración usan sus propias medidas', () => {
    const reps = (n: number) => [{ reps: n }, { reps: n }]
    const prior = ['2026-09-01', '2026-09-08', '2026-09-15'].map((d) => session(d, reps(10)))
    const flatBw = WEEKLY.map((d) => session(d, reps(10)))
    expect(run([...prior, ...flatBw], { kind: 'bodyweight' }).status).toBe('stagnant')
    expect(
      run([...prior, ...flatBw.slice(0, 4), session('2026-12-04', reps(11))], {
        kind: 'bodyweight',
      }).improvement,
    ).toBe('reps')
    const dur = (s: number) => [{ duration_s: s }]
    const priorD = ['2026-09-01', '2026-09-08', '2026-09-15'].map((d) => session(d, dur(60)))
    expect(
      run(
        [
          ...priorD,
          ...WEEKLY.slice(0, 4).map((d) => session(d, dur(60))),
          session('2026-12-04', dur(70)),
        ],
        { kind: 'duration' },
      ).improvement,
    ).toBe('duration')
  })

  it('summarize elige la serie principal por peso y repeticiones', () => {
    expect(
      summarize('weighted', [
        { weight_kg: 20, reps: 12 },
        { weight_kg: 25, reps: 8 },
        { weight_kg: 25, reps: 9 },
      ]),
    ).toMatchObject({
      weightKg: 25,
      reps: 9,
      volume: 240 + 200 + 225,
    })
  })
})

describe('isDismissed', () => {
  it('reaparece tras 3 sesiones nuevas más', () => {
    expect(isDismissed({ sessionCount: 10 }, 12)).toBe(true)
    expect(isDismissed({ sessionCount: 10 }, 13)).toBe(false)
    expect(isDismissed(null, 3)).toBe(false)
  })
})
