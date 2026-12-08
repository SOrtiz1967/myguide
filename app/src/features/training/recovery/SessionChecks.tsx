import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Field } from '../../../components/Field'
import { es } from '../../../copy/es'
import { newRequestId } from '../../../lib/ids'
import { WriteError } from '../../../lib/mutation'
import type { WorkoutSession } from '../api'
import { fetchCheck, saveCheck } from './api'
import {
  ACHES,
  postJson,
  postOf,
  preJson,
  preOf,
  type Ache,
  type PostCheck,
  type PreCheck,
  type StoredCheck,
} from './checks'
import { ScaleField } from './ScaleField'

const t = es.recovery
const checkKey = (sessionId: string) => ['training', 'check', sessionId] as const

/** Estado del formulario de un lado del chequeo, con guardado y mensajes. */
function useHalf(sessionId: string, build: () => { pre?: unknown; post?: unknown }) {
  const queryClient = useQueryClient()
  const [requestId, setRequestId] = useState(newRequestId)
  const [message, setMessage] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function save() {
    setMessage(null)
    setError(null)
    setBusy(true)
    try {
      const body = build()
      await saveCheck(sessionId, body.pre, body.post, requestId)
      setRequestId(newRequestId())
      setMessage(t.saved)
      await queryClient.invalidateQueries({ queryKey: ['training', 'check'] })
    } catch (e) {
      setError(e instanceof WriteError ? e.message : t.errors.generic)
    } finally {
      setBusy(false)
    }
  }
  return { save, message, error, busy }
}

function Messages({ message, error }: { message: string | null; error: string | null }) {
  return (
    <>
      {message ? (
        <p role="status" className="text-sm">
          {message}
        </p>
      ) : null}
      {error ? (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      ) : null}
    </>
  )
}

export function PreCheckForm({
  sessionId,
  stored,
}: {
  sessionId: string
  stored: StoredCheck | null
}) {
  const [pre, setPre] = useState<PreCheck>(() => preOf(stored))
  const half = useHalf(sessionId, () => ({ pre: preJson(pre) }))
  const p = t.pre
  const set = (patch: Partial<PreCheck>) => setPre((current) => ({ ...current, ...patch }))
  const toggle = (ache: Ache) =>
    set({
      aches: pre.aches.includes(ache)
        ? pre.aches.filter((a) => a !== ache)
        : [...pre.aches, ache].slice(0, 5),
    })

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault()
        void half.save()
      }}
      className="card-inset flex flex-col gap-3 p-3"
    >
      <h3 className="font-bold">{p.title}</h3>
      <ScaleField
        label={p.sleep}
        labels={t.scales.sleep}
        value={pre.sleep}
        onChange={(sleep) => set({ sleep })}
      />
      <ScaleField
        label={p.energy}
        labels={t.scales.level}
        value={pre.energy}
        onChange={(energy) => set({ energy })}
      />
      <ScaleField
        label={p.fatigue}
        labels={t.scales.level}
        value={pre.fatigue}
        onChange={(fatigue) => set({ fatigue })}
      />
      <ScaleField
        label={p.stress}
        labels={t.scales.level}
        value={pre.stress}
        onChange={(stress) => set({ stress })}
      />
      <div role="group" aria-label={p.aches} className="flex flex-col gap-1">
        <span className="text-sm font-medium">{p.aches}</span>
        <div className="flex flex-wrap gap-2">
          {ACHES.map((ache) => (
            <button
              key={ache}
              type="button"
              className="chip"
              aria-pressed={pre.aches.includes(ache)}
              onClick={() => toggle(ache)}
            >
              {t.aches[ache]}
            </button>
          ))}
        </div>
        <span className="text-sm text-muted">{p.achesHint}</span>
      </div>
      <Field
        label={p.note}
        maxLength={200}
        value={pre.note}
        onChange={(event) => set({ note: event.target.value })}
      />
      <p className="text-sm text-muted">{t.clearHint}</p>
      <div>
        <button type="submit" className="btn-secondary" disabled={half.busy}>
          {p.save}
        </button>
      </div>
      <Messages message={half.message} error={half.error} />
    </form>
  )
}

export function PostCheckForm({
  sessionId,
  stored,
}: {
  sessionId: string
  stored: StoredCheck | null
}) {
  const [post, setPost] = useState<PostCheck>(() => postOf(stored))
  const half = useHalf(sessionId, () => ({ post: postJson(post) }))
  const p = t.post
  const set = (patch: Partial<PostCheck>) => setPost((current) => ({ ...current, ...patch }))

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault()
        void half.save()
      }}
      className="card-inset flex flex-col gap-3 p-3"
    >
      <h3 className="font-bold">{p.title}</h3>
      <ScaleField
        label={p.performance}
        labels={t.scales.performance}
        value={post.performance}
        onChange={(performance) => set({ performance })}
      />
      <ScaleField
        label={p.difficulty}
        labels={t.scales.difficulty}
        value={post.difficulty}
        onChange={(difficulty) => set({ difficulty })}
      />
      <div role="group" aria-label={p.completed} className="flex flex-col gap-1">
        <span className="text-sm font-medium">{p.completed}</span>
        <div className="flex flex-wrap gap-2">
          {([true, false] as const).map((value) => (
            <button
              key={String(value)}
              type="button"
              className="chip"
              aria-pressed={post.completed === value}
              onClick={() => set({ completed: post.completed === value ? null : value })}
            >
              {value ? p.completedYes : p.completedNo}
            </button>
          ))}
        </div>
      </div>
      <Field
        label={p.note}
        maxLength={200}
        value={post.note}
        onChange={(event) => set({ note: event.target.value })}
      />
      <div>
        <button type="submit" className="btn-secondary" disabled={half.busy}>
          {p.save}
        </button>
      </div>
      <Messages message={half.message} error={half.error} />
    </form>
  )
}

/** El chequeo de una sesión: previo y posterior, ambos opcionales. */
export function SessionChecks({ session }: { session: WorkoutSession }) {
  const query = useQuery({ queryKey: checkKey(session.id), queryFn: () => fetchCheck(session.id) })
  if (query.isPending) return null
  if (query.isError) return <p className="text-sm text-muted">{t.loadError}</p>
  // La clave rehace los formularios cuando cambia lo guardado, sin pisar lo que se está escribiendo.
  const stored = query.data
  return (
    <section aria-labelledby="chequeo-titulo" className="card flex flex-col gap-3">
      <h2 id="chequeo-titulo" className="text-lg font-extrabold">
        {t.title}
      </h2>
      <p className="text-sm text-muted">{t.intro}</p>
      <PreCheckForm sessionId={session.id} stored={stored} />
      <PostCheckForm sessionId={session.id} stored={stored} />
    </section>
  )
}
