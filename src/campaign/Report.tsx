import { Review } from './Review'
import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { z } from 'zod'
import type { Save } from '../platform/save'
import { load3D } from '../platform/three'
import { levels, mastery, type Registry, type Level } from './registry'
import type { Localized } from '../platform/locale'

export const reportSchema = z.strictObject({
  version: z.literal(1),
  answers: z.array(z.int().min(-1).max(2)).length(3),
  completed: z.boolean(),
  reviews: z.record(z.string().max(50), z.iso.datetime()).default({}),
})
const chapters = ['TR-01', 'TR-02', 'TR-03']
function Arena({ lit }: { lit: boolean }) {
  const [fallback, setFallback] = useState(false)
  const ref = useRef<HTMLCanvasElement>(null)
  const scene = useRef<ReturnType<typeof import('./arena').mountArena> | null>(null)
  const paint = useEffectEvent(() => scene.current?.paint(lit))
  useEffect(() => {
    const canvas = ref.current
    if (!canvas || fallback) return
    let closed = false
    const lost = () => {
      if (!closed) setFallback(true)
    }
    canvas.addEventListener('webglcontextlost', lost)
    void load3D(() => import('./arena'))
      .then((lib) => {
        if (closed) return
        if (!lib) return lost()
        scene.current = lib.mountArena(canvas)
        paint()
      })
      .catch(lost)
    return () => {
      closed = true
      canvas.removeEventListener('webglcontextlost', lost)
      scene.current?.dispose()
      scene.current = null
    }
  }, [fallback])
  useEffect(() => {
    scene.current?.paint(lit)
  }, [lit])
  return (
    <div aria-hidden="true">
      {fallback ? (
        <div className="oval" data-lit={lit}>
          {lit ? '3 / 3' : '★'}
        </div>
      ) : (
        <canvas ref={ref} className="arena" />
      )}
    </div>
  )
}

export function Report({
  registry,
  save,
  go,
  update,
}: {
  registry: Registry
  save: Save
  go: (id: string) => void
  update: (data: unknown) => void
}) {
  const locale = save.preferences.locale
  const t = (en: string, hi: string) => (locale === 'en' ? en : hi)
  const skills = mastery(registry, save.packs)
  const labels: Record<Level, string> = {
    unseen: t('Unseen', 'Baaki'),
    introduced: t('Introduced', 'Shuru'),
    guided: t('Guided', 'Madad se'),
    independent: t('Independent', 'Khud se'),
    transfer: t('Transfer', 'Naya test pass'),
  }
  const report = reportSchema.parse(
    save.packs.Report ?? { version: 1, answers: [-1, -1, -1], completed: false },
  )
  const [proof, setProof] = useState<Record<string, Localized<string> | null>>({})
  const [busy, start] = useState(false)
  const [failed, setFailed] = useState(false)
  const task = useRef<AbortController | null>(null)
  useEffect(() => () => task.current?.abort(), [])
  const index = (key: string) => levels.indexOf(skills.get(key)?.level ?? 'unseen')
  const weakest = [...registry.values()]
    .flatMap((m) => m.meta.skills.map((s) => ({ skill: s, mission: m.meta.id })))
    .sort((a, b) => index(a.skill.id) - index(b.skill.id))[0]
  const prompts = [
    [
      t('Which repair kept up with the surge?', 'Bheed mein kya kaam aaya?'),
      [
        t('More API', 'Zyada API'),
        t('More database capacity', 'Zyada database capacity'),
        t('Cache every read', 'Har read cache karo'),
      ],
      1,
    ],
    [
      t('Which confirmed tickets need attention?', 'Kaunsi confirmed tickets dekhni hain?'),
      [
        t('Any failed attempt', 'Koi bhi failed attempt'),
        t('Only tickets with no history', 'Sirf bina history wali'),
        t('No successful send', 'Ek bhi successful send nahi'),
      ],
      2,
    ],
    [
      t('What protects a retry after restart?', 'Restart ke baad retry kaise bachega?'),
      [
        t('Atomic claim and durable result', 'Atomic claim aur durable result'),
        t('Read twice', 'Do baar padho'),
        t('Process memory', 'Process memory'),
      ],
      0,
    ],
  ] as const
  const correct = prompts.every((p, i) => report.answers[i] === p[2])
  const run = async () => {
    const controller = new AbortController()
    task.current = controller
    start(true)
    setFailed(false)
    try {
      const results: typeof proof = {}
      for (const id of chapters) {
        const mod = registry.get(id)
        const input = save.packs[id]
        results[id] =
          !mod || input === undefined
            ? null
            : await mod.recheck(mod.parse(input), controller.signal)
        if (controller.signal.aborted) return
      }
      setProof(results)
      if (correct && chapters.every((id) => results[id])) update({ ...report, completed: true })
    } catch {
      setFailed(true)
    } finally {
      start(false)
    }
  }
  return (
    <>
      <section className="card report-intro">
        <div>
          <h2>
            {report.completed
              ? t('Stadium lights unlocked', 'Stadium roshan ho gaya')
              : t('One match, three repairs', 'Ek match, teen sudhaar')}
          </h2>
          <p>
            {t(
              'Clear the gate under a surge, find the missing passes on a new list and recover the winning booking after a restart. Recheck all three saved repairs to light the stadium.',
              'Bheed mein queue hatao, nayi list ke missing passes dhoondo aur restart ke baad booking wapas lao. Teenon saved repairs dobara jaanch kar stadium roshan karo.',
            )}
          </p>
          {weakest && index(weakest.skill.id) < 4 && (
            <button type="button" onClick={() => go(weakest.mission)}>
              {t('Practice', 'Practice karo')} · {weakest.skill.title[locale]} →
            </button>
          )}
        </div>
        <Arena lit={report.completed} />
      </section>
      <div className="report-grid">
        {[...registry.values()].map((m) => {
          const id = m.meta.id
          const i = chapters.indexOf(id)
          const q = prompts[i]
          return (
            <section key={id} className="card">
              <p className="eyebrow">{id}</p>
              <h2>{m.meta.title[locale]}</h2>
              <ul className="skill-list">
                {m.meta.skills.map((s) => (
                  <li key={s.id}>
                    {s.title[locale]}
                    <b>{labels[skills.get(s.id)?.level ?? 'unseen']}</b>
                  </li>
                ))}
              </ul>
              {!q &&
                m.meta.skills.map((s) => {
                  const item = skills.get(s.id)
                  return (
                    item && (
                      <p key={s.id}>
                        {s.title[locale]} · {item.value} {m.meta.unitLabel[locale]}
                      </p>
                    )
                  )
                })}
              {q && (
                <label>
                  {q[0]}
                  <select
                    disabled={busy}
                    value={report.answers[i]}
                    onChange={(e) => {
                      const answers = report.answers.slice()
                      answers[i] = Number(e.target.value)
                      update({ ...report, answers })
                    }}
                  >
                    <option value={-1}>{t('Pick a cause', 'Wajah chuno')}</option>
                    {q[1].map((option, n) => (
                      <option key={option} value={n}>
                        {option}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              {Object.hasOwn(proof, id) && (
                <p className={proof[id] ? 'won' : 'reason'}>
                  {proof[id]?.[locale] ??
                    t(
                      'Complete the mission and its transfer, then retry the check.',
                      'Mission aur naya test poora karke fir check karo.',
                    )}
                </p>
              )}
              {q && Object.hasOwn(proof, id) && q[2] !== report.answers[i] && (
                <p className="reason">{t('Revisit the cause.', 'Wajah fir se dekho.')}</p>
              )}
              {!busy && (
                <Review
                  locale={locale}
                  when={report.reviews[id]}
                  set={(when) => {
                    const reviews = { ...report.reviews }
                    if (when) reviews[id] = when
                    else delete reviews[id]
                    update({ ...report, reviews })
                  }}
                />
              )}
              <button type="button" onClick={() => go(id)}>
                {t('Open mission', 'Mission kholo')} →
              </button>
            </section>
          )
        })}
      </div>
      <div className="actions">
        <button type="button" className="primary" disabled={busy} onClick={() => void run()}>
          {t('Recheck all repairs', 'Saare repairs jaancho')}
        </button>
        <span role="status">
          {busy
            ? t('Replaying…', 'Dobara chal raha hai…')
            : failed
              ? t('Recheck failed. Try again.', 'Check fail hua. Fir chalao.')
              : report.completed
                ? t('Ticket Rush complete', 'Ticket Rush poora hua')
                : ''}
        </span>
      </div>
    </>
  )
}
