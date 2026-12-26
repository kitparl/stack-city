import { Review } from './Review'
import { type ReactNode, useEffect, useEffectEvent, useRef, useState } from 'react'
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
/** The right choice of each question below, in order. */
export const rightAnswers = [1, 2, 0] as const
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
  extra,
  go,
  update,
  onward,
}: {
  registry: Registry
  /** Installed packs outside every district. They are listed after the three missions. */
  extra: string[]
  save: Save
  go: (id: string) => void
  update: (data: unknown) => void
  onward: () => ReactNode
}) {
  const locale = save.preferences.locale
  const t = (en: string, hi: string) => (locale === 'en' ? en : hi)
  const skills = mastery(registry, save.packs)
  const labels: Record<Level, string> = {
    unseen: t('Not started', 'Shuru nahi'),
    introduced: t('Started', 'Shuru kiya'),
    guided: t('Solved with help', 'Madad se'),
    independent: t('Solved alone', 'Khud se'),
    transfer: t('Challenge passed', 'Challenge pass'),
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
  const listed = [...registry.values()].filter((m) => [...chapters, ...extra].includes(m.meta.id))
  const weakest = listed
    .flatMap((m) => m.meta.skills.map((s) => ({ skill: s, mission: m.meta.id })))
    .sort((a, b) => index(a.skill.id) - index(b.skill.id))[0]
  // Each choice carries its own reason, so a wrong pick teaches as much as the right one.
  const prompts = [
    {
      ask: t('Which repair kept up with the surge?', 'Bheed mein kaunsa sudhaar tik paaya?'),
      right: rightAnswers[0],
      options: [
        [
          t('More API servers', 'Zyada API servers'),
          t(
            'They accept requests faster, but the database still finishes 6 per tick. The line stays.',
            'Requests jaldi andar aati hain, par database ab bhi har tick 6 hi poori karta hai. Line wahin rehti hai.',
          ),
        ],
        [
          t('More database capacity', 'Zyada database capacity'),
          t(
            'Live seat checks must reach the database. At 12 per tick it keeps up with every arrival.',
            'Live seat checks ko database tak jaana hi hai. Har tick 12 par woh har request sambhal leta hai.',
          ),
        ],
        [
          t('Cache every read', 'Har read cache karo'),
          t(
            'Fast, but a cached seat check can say a taken seat is free.',
            'Fast hai, par cache biki hui seat ko khaali bata sakta hai.',
          ),
        ],
      ],
    },
    {
      ask: t(
        'Which confirmed tickets still need a pass?',
        'Kaunsi confirmed tickets ko pass chahiye?',
      ),
      right: rightAnswers[1],
      options: [
        [
          t('Any with a failed try', 'Jinka koi try fail hua'),
          t(
            'B13 failed once and was then sent. It already has its pass.',
            'B13 ka ek try fail hua, phir sent bhi hua. Use pass mil chuka hai.',
          ),
        ],
        [
          t('Only those with no history', 'Sirf bina history wali'),
          t(
            'That misses B12. It has history, but every try failed.',
            'Isse B12 chhoot jaati hai. Uski history hai, par har try fail hua.',
          ),
        ],
        [
          t('Those with no successful send', 'Jinka ek bhi send successful nahi'),
          t(
            'This covers an empty history and a history where every try failed.',
            'Isme khaali history bhi aati hai aur woh bhi jahan har try fail hua.',
          ),
        ],
      ],
    },
    {
      ask: t(
        'What keeps a repeat safe after a restart?',
        'Restart ke baad retry ko kya safe rakhta hai?',
      ),
      right: rightAnswers[2],
      options: [
        [
          t(
            'Write only if free, and save the result with it',
            'Khaali ho tabhi likho, result saath save',
          ),
          t(
            'One step picks the winner. The saved result answers the repeat, even after a restart.',
            'Ek step winner chunta hai. Saved result restart ke baad bhi retry ko jawab deta hai.',
          ),
        ],
        [
          t('Look twice before writing', 'Likhne se pehle do baar dekho'),
          t(
            'Someone can still book between the second look and the write.',
            'Doosri baar dekhne aur likhne ke beech bhi koi book kar sakta hai.',
          ),
        ],
        [
          t('Keep results in server memory', 'Result server memory mein rakho'),
          t(
            'It answers repeats only until the server restarts.',
            'Server restart hone tak hi retry ko jawab milta hai.',
          ),
        ],
      ],
    },
  ] as const
  const correct = prompts.every((p, i) => report.answers[i] === p.right)
  const played = (id: string, least: number) =>
    registry.get(id)?.meta.skills.every((s) => index(s.id) >= least) ?? false
  const todo = chapters.flatMap((id, i) => {
    const name = registry.get(id)?.meta.title[locale] ?? id
    return [
      ...(played(id, 4)
        ? []
        : [t(`Pass the challenge in “${name}”`, `“${name}” ka challenge pass karo`)]),
      ...(played(id, 2) && report.answers[i] !== prompts[i]?.right
        ? [t(`Answer the question for “${name}”`, `“${name}” ke sawaal ka sahi jawab do`)]
        : []),
    ]
  })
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
          {report.completed ? (
            <p>
              {t(
                'The line is gone, every fan has a pass and B12 has one owner. The match can begin.',
                'Line khatam, har fan ke paas pass hai aur B12 ka ek hi owner hai. Match shuru ho sakta hai.',
              )}
            </p>
          ) : (
            <>
              <p>
                {t(
                  'The ground is still dark. All three repairs must hold on match night.',
                  'Stadium mein abhi andhera hai. Match ki raat teenon sudhaar tikne chahiye.',
                )}
              </p>
              {todo.length > 0 && (
                <>
                  <h3>{t('Still to do', 'Abhi baaki')}</h3>
                  <ul>
                    {todo.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                </>
              )}
            </>
          )}
          <div className="actions">
            {weakest && index(weakest.skill.id) < 4 && (
              <button type="button" className="primary" onClick={() => go(weakest.mission)}>
                {index(weakest.skill.id) ? t('Practice', 'Practice karo') : t('Play', 'Khelo')} ·{' '}
                {weakest.skill.title[locale]} →
              </button>
            )}
            {report.completed && onward()}
            {todo.length === 0 && (
              <button
                type="button"
                className={report.completed ? undefined : 'primary'}
                disabled={busy}
                onClick={() => void run()}
              >
                {report.completed
                  ? t('Test all three again', 'Teenon phir test karo')
                  : t(
                      'Test all three and light the stadium',
                      'Teenon test karo, stadium roshan karo',
                    )}
              </button>
            )}
          </div>
          <p role="status">
            {busy
              ? t('Replaying your repairs…', 'Tumhare sudhaar dobara chal rahe hain…')
              : failed
                ? t('The check could not finish. Try again.', 'Check poora nahi hua. Phir chalao.')
                : report.completed
                  ? t('Ticket Rush complete', 'Ticket Rush poora hua')
                  : ''}
          </p>
        </div>
        <Arena lit={report.completed} />
      </section>
      <div className="report-grid">
        {listed.map((m) => {
          const id = m.meta.id
          const i = chapters.indexOf(id)
          const q = prompts[i]
          const answer = report.answers[i] ?? -1
          const why = q?.options[answer]?.[1]
          return (
            <section key={id} className="card">
              <p className="eyebrow">{id}</p>
              <h2>{m.meta.title[locale]}</h2>
              <ul className="skill-list">
                {m.meta.skills.map((s) => {
                  const level = skills.get(s.id)?.level ?? 'unseen'
                  return (
                    <li key={s.id}>
                      {s.title[locale]}
                      <b data-level={level}>{labels[level]}</b>
                    </li>
                  )
                })}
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
              {q && !played(id, 2) && (
                <p className="quiet">
                  {t(
                    'Solve this mission to open its question.',
                    'Sawaal kholne ke liye ye mission solve karo.',
                  )}
                </p>
              )}
              {q && played(id, 2) && (
                <>
                  <fieldset className="options">
                    <legend>{q.ask}</legend>
                    {q.options.map(([option], n) => (
                      <button
                        key={option}
                        type="button"
                        disabled={busy}
                        aria-pressed={answer === n}
                        onClick={() => {
                          const answers = report.answers.slice()
                          answers[i] = n
                          update({ ...report, answers })
                        }}
                      >
                        <strong>{option}</strong>
                      </button>
                    ))}
                  </fieldset>
                  <p role="status" className={answer === q.right ? 'won' : 'reason'}>
                    {why &&
                      `${answer === q.right ? t('✓ Yes.', '✓ Sahi.') : t('× Not quite.', '× Nahi.')} ${why}`}
                  </p>
                </>
              )}
              {Object.hasOwn(proof, id) && (
                <p className={proof[id] ? 'won' : 'reason'}>
                  {proof[id]?.[locale] ??
                    t(
                      'This repair did not hold. Open the mission and pass its challenge again.',
                      'Ye sudhaar tika nahi. Mission kholo aur challenge phir pass karo.',
                    )}
                </p>
              )}
              {!busy && (!q || played(id, 2)) && (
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
    </>
  )
}
