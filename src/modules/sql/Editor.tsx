import { Practice } from './Practice'
import { useEffect, useRef, useState } from 'react'
import type { PanelProps } from '../../campaign/registry'
import { submit } from './client'
import {
  type Answer,
  type Dataset,
  difference,
  type Exercise,
  expected,
  type Issue,
  type Table,
} from './data'
import { freshSQL, grade, sqlRecord, type SqlRecord } from './record'

const example = `SELECT t.id, t.seat
FROM tickets AS t
WHERE t.status = 'confirmed'
  AND NOT EXISTS (
    SELECT 1 FROM notifications AS n
    WHERE n.ticket_id = t.id
      AND n.result = 'sent'
  )
ORDER BY t.id;`

function Grid({ columns, rows }: Table) {
  return (
    <div className="result-grid">
      <table>
        <thead>
          <tr>
            {Array.from(columns.entries()).map(([i, name]) => (
              <th scope="col" key={`${i}-${name}`}>
                {name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {Array.from(rows.entries()).map(([n, row]) => (
            <tr key={`row-${n}`}>
              {Array.from(row.entries()).map(([i, cell]) => (
                <td key={`cell-${i}`}>
                  {cell === null ? (
                    <em>NULL</em>
                  ) : typeof cell === 'string' && /^\d+$/.test(cell) ? (
                    JSON.stringify(cell)
                  ) : (
                    String(cell)
                  )}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function schema(data: Dataset) {
  return {
    tickets: { columns: ['id', 'seat', 'status'], rows: data.tickets },
    notifications: {
      columns: ['id', 'ticket_id', 'result'],
      rows: data.notices.map(([id, result], i) => [i + 1, id, result]),
    },
  }
}

export default function Editor({
  locale,
  record,
  update,
  exercise,
}: PanelProps & { exercise: Exercise }) {
  const t = (en: string, hi: string) => (locale === 'en' ? en : hi)
  const r = record === undefined ? freshSQL : sqlRecord.parse(record)
  const change = (patch: Partial<SqlRecord>) => update({ ...r, ...patch })
  const challenge = r.mode === 'transfer'
  const sql = challenge ? r.challenge : r.draft
  const sets = challenge ? [exercise.transfer, ...exercise.cases] : exercise.cases
  const [index, setIndex] = useState(0)
  const [selected, pick] = useState<number | null>(null)
  const [table, browse] = useState<'tickets' | 'notifications'>('tickets')
  const [answer, setAnswer] = useState<Answer | null>(null)
  const [busy, setBusy] = useState(false)
  const [practice, learn] = useState(false)
  const trace = useRef<HTMLHeadingElement>(null)
  const [guide, setGuide] = useState(false)
  const [history, remember] = useState<string[]>([])
  const [full, expand] = useState(false)
  const controller = useRef<AbortController | null>(null)
  const area = useRef<HTMLTextAreaElement>(null)
  useEffect(() => {
    if (!full) return
    const panel = area.current?.closest('section')
    const leave = (event: FocusEvent) => {
      if (event.target instanceof Node && !panel?.contains(event.target)) expand(false)
    }
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') expand(false)
    }
    document.addEventListener('focusin', leave)
    document.addEventListener('keydown', closeOnEscape)
    return () => {
      document.removeEventListener('focusin', leave)
      document.removeEventListener('keydown', closeOnEscape)
    }
  }, [full])
  const dataset = sets[index] ?? exercise.transfer
  const details = dataset.tickets.find((t) => t[0] === selected) ?? dataset.tickets[0]
  const result = answer?.ok ? answer.tables[index] : null
  const mismatch = result ? difference(dataset, result) : null
  const wanted = expected(dataset)
  const wrong = mismatch && mismatch.kind !== 'headers' ? result?.rows[mismatch.index] : null
  const cause =
    mismatch && mismatch.kind !== 'headers'
      ? mismatch.kind === 'missing'
        ? wanted[mismatch.index]?.[0]
        : wrong?.[0]
      : null
  const counter = dataset.tickets.find(([id]) => id === cause)
  const resetOutput = () => {
    setAnswer(null)
    setIndex(0)
    pick(null)
  }
  useEffect(() => () => controller.current?.abort(), [])
  const edit = (value: string, undo = false) => {
    if (busy) return
    if (!undo) remember([...history.slice(-39), sql])
    resetOutput()
    change(challenge ? { challenge: value } : { draft: value })
  }
  const switchMode = () => {
    resetOutput()
    remember([])
    setGuide(false)
    learn(false)
    change({ mode: challenge ? 'mission' : 'transfer' })
  }
  const run = async () => {
    if (busy || !sql.trim()) return
    const abort = new AbortController()
    controller.current = abort
    setBusy(true)
    resetOutput()
    const reply = await submit(sql, sets, abort.signal)
    if (controller.current !== abort) return
    setBusy(false)
    setAnswer(reply)
    if (abort.signal.aborted) return
    const patch: Partial<SqlRecord> = { attempts: r.attempts + 1 }
    if (reply.ok) {
      const first = sets.findIndex((d, i) => {
        const table = reply.tables[i]
        return !table || difference(d, table) !== null
      })
      setIndex(Math.max(0, first))
      patch.last = {
        version: reply.version,
        matched: sets.filter((d, i) => {
          const t = reply.tables[i]
          return t && difference(d, t) === null
        }).length,
        rows: reply.tables[0]?.rows.length ?? 0,
        challenge,
      }
      if (grade(sets, reply.tables)) {
        if (challenge) patch.transfer = sql
        else {
          patch.solved = sql
          if (!r.guided) patch.independent = sql
        }
      }
    }
    change(patch)
  }
  const errors: Record<Issue['code'], string> = {
    syntax: t('Check the SQL and column names.', 'SQL aur column ke naam check karo.'),
    restricted: t(
      'Use a read-only SELECT on the two listed tables with supported values.',
      'Sirf di gayi do tables par read-only SELECT chalao.',
    ),
    limit: t(
      'Query limit reached. Reduce the joins, rows or expression size.',
      'Query limit aa gayi. Joins, rows ya expression chhote karo.',
    ),
    single: t('Enter exactly one SELECT.', 'Sirf ek SELECT likho.'),
    timeout: t(
      'Time limit reached. Narrow your query and retry.',
      'Samay khatam. Query chhoti karke fir chalao.',
    ),
    cancelled: t('Stopped. Your draft is safe.', 'Rok diya. Draft safe hai.'),
    unavailable: t(
      'SQLite could not start. Retry to open a fresh worker.',
      'SQLite nahi chala. Naya worker shuru karne ke liye fir chalao.',
    ),
  }
  const issues = {
    headers: t('Project exactly id, then seat.', 'Pehle id, fir seat chuno.'),
    extra: t('Unexpected row', 'Extra row'),
    missing: t('Missing row', 'Row nahi mili'),
    order: t('Wrong order', 'Order galat hai'),
    duplicate: t('Repeated row', 'Row dobara aayi'),
  }
  const seen = answer?.ok
    ? answer.tables.filter((v, i) => {
        const d = sets[i]
        return d && difference(d, v) === null
      }).length
    : 0
  const reveal = () => {
    setGuide(true)
    change({ guided: true })
  }
  const seatFor = (id: number, seat: string) =>
    result?.rows.filter((row) => row[0] === id && row[1] === seat).length ?? 0
  const timeline = dataset.notices.flatMap(([id, value], i) =>
    id === details?.[0] ? [{ id: i + 1, value }] : [],
  )
  const pin = r.pin
  const pinned =
    pin &&
    pin.challenge === challenge &&
    sets[pin.dataset]?.tickets.find(([id]) => id === pin.ticket)
  const tested = !!answer?.ok
  return (
    <>
      <div className="brief-line">
        <p>
          {t(
            'Find confirmed tickets with no successful send. Return id and seat once per ticket, ordered by ascending id.',
            'Confirmed tickets dhoondo jinka ek bhi send successful nahi hua. Har ticket ka id aur seat ek baar, id ke badhte order mein lao.',
          )}
        </p>
        <button
          type="button"
          disabled={busy || !r.solved}
          aria-pressed={challenge}
          onClick={switchMode}
        >
          {challenge
            ? t('Back to mission', 'Mission par lauto')
            : t('Independent challenge', 'Khud karke dekho')}
        </button>
      </div>
      {challenge && (
        <p className="callout">
          {t(
            'New gate, blank draft. Solve it without a worked answer. The original checks still apply.',
            'Naya gate, khaali editor. Bina solution dekhe karo. Purane checks bhi lagenge.',
          )}
        </p>
      )}
      <div className="mission-grid">
        <div className="stack">
          <section className={full ? 'card expanded' : 'card'}>
            <div className="row">
              <h2>
                <label htmlFor="sql">{t('Query editor', 'Query likho')}</label>
              </h2>
              <button
                type="button"
                onClick={() => {
                  expand(!full)
                  area.current?.focus()
                }}
              >
                {full ? t('Exit full screen', 'Wapas jao') : t('Full screen', 'Bada editor')}
              </button>
            </div>
            <div className="code-area">
              <pre aria-hidden="true">
                {sql
                  .split('\n')
                  .map((_, i) => i + 1)
                  .join('\n')}
              </pre>
              <textarea
                id="sql"
                ref={area}
                spellCheck={false}
                autoCapitalize="off"
                autoCorrect="off"
                wrap="off"
                readOnly={busy}
                maxLength={8192}
                value={sql}
                onChange={(e) => edit(e.target.value)}
                onScroll={(e) => {
                  const line = e.currentTarget.previousElementSibling
                  if (line) line.scrollTop = e.currentTarget.scrollTop
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
                    e.preventDefault()
                    void run()
                  }
                }}
              />
            </div>
            <div className="actions">
              {busy ? (
                <button
                  type="button"
                  className="primary"
                  onClick={() => controller.current?.abort()}
                >
                  {t('Stop query', 'Query roko')}
                </button>
              ) : (
                <button
                  type="button"
                  disabled={!sql.trim()}
                  className="primary"
                  onClick={() => void run()}
                >
                  {t('Run query', 'Query chalao')}
                </button>
              )}
              <button
                type="button"
                disabled={busy || !history.length}
                onClick={() => {
                  edit(history.at(-1) ?? '', true)
                  remember(history.slice(0, -1))
                }}
              >
                Undo
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => edit(challenge ? '' : freshSQL.draft)}
              >
                {t('Reset draft', 'Draft reset karo')}
              </button>
              <small>⌘ / Ctrl + Enter</small>
            </div>
            <div role="status">
              {busy && t('Running locally…', 'Browser mein chal raha hai…')}
              {answer && !answer.ok && (
                <p className="reason">
                  {errors[answer.error.code]}{' '}
                  {answer.error.line &&
                    t(`Line ${answer.error.line}.`, `Line ${answer.error.line} dekho.`)}{' '}
                  <code>{answer.error.detail}</code>
                </p>
              )}
              {tested && (
                <p className={seen === sets.length ? 'won' : 'reason'}>
                  {seen} / {sets.length} {t('datasets matched', 'datasets sahi')} · SQLite{' '}
                  {answer.version}{' '}
                  {seen === sets.length &&
                    (challenge
                      ? t('· Transfer passed', '· Naya test pass')
                      : t('· Try the independent challenge', '· Ab khud karke dekho'))}
                </p>
              )}
            </div>
            <details>
              <summary>{t('Local SQLite limits', 'Local SQLite ki limits')}</summary>
              <p>
                {t(
                  'One read-only SELECT. Use tickets, notifications and basic aggregates or text functions. No writes, extensions, external files, parameters or recursive queries.',
                  'Ek read-only SELECT. tickets, notifications aur aam aggregate ya text functions use karo. Writes, extensions, files, parameters aur recursive queries band hain.',
                )}
              </p>
              <p>
                8 KiB SQL · 16 {t('columns', 'columns')} · 256 rows · 64 KiB output · 100k VM steps
                / dataset · 2 s
              </p>
            </details>
            {!challenge && (
              <details>
                <summary>{t('Practice and hints', 'Practice aur hints')}</summary>
                <button type="button" aria-expanded={practice} onClick={() => learn(!practice)}>
                  {t('Learn the basics', 'Basics seekho')}
                </button>
                {practice && (
                  <Practice
                    locale={locale}
                    dataset={dataset}
                    back={() => {
                      learn(false)
                      area.current?.focus()
                    }}
                  />
                )}
                <p>
                  {t(
                    'Inspect a ticket with both a failed and a successful send. Does a failed row rule out success?',
                    'Ek failed aur ek sent wala ticket dekho. Kya failed row ka matlab hai ki send hua hi nahi?',
                  )}
                </p>
                {r.attempts > 0 && (
                  <button type="button" disabled={busy} onClick={reveal}>
                    {t('Show a guided answer', 'Solution dekho')}
                  </button>
                )}
                {guide && <pre className="sample-code">{example}</pre>}
              </details>
            )}
          </section>
          <section className="card">
            <h2>{t('Result comparison', 'Nateeje ka farak')}</h2>
            {!result ? (
              <p className="quiet">
                {t(
                  'Run the same query against every dataset to check your repair.',
                  'Har dataset par wahi query chala kar check karo.',
                )}
              </p>
            ) : (
              <>
                <div className="actions">
                  {Array.from(sets.entries()).map(([i, d]) => (
                    <button
                      type="button"
                      key={i}
                      aria-pressed={index === i}
                      onClick={() => {
                        setIndex(i)
                        pick(null)
                      }}
                    >
                      {challenge && i === 0
                        ? '★'
                        : i === Number(challenge)
                          ? t('Base', 'Pehla')
                          : String.fromCharCode(64 + i - Number(challenge))}{' '}
                      {answer?.ok && answer.tables[i] && difference(d, answer.tables[i])
                        ? '×'
                        : '✓'}
                    </button>
                  ))}
                </div>
                <p className={mismatch ? 'reason' : 'won'}>
                  {mismatch
                    ? `${issues[mismatch.kind]} · ${mismatch.index + 1}`
                    : t('Ordered rows match.', 'Rows aur order sahi hain.')}
                </p>
                {counter && (
                  <button
                    type="button"
                    onClick={() => {
                      pick(counter[0])
                      trace.current?.focus()
                    }}
                  >
                    {t('Explain row', 'Row samjho')} · #{counter[0]} →
                  </button>
                )}
                <div className="split">
                  <div>
                    <h3>
                      {t('Your rows', 'Tumhari rows')} · {result.rows.length}
                    </h3>
                    <Grid {...result} />
                  </div>
                  <div>
                    <h3>
                      {t('Expected', 'Sahi rows')} · {wanted.length}
                    </h3>
                    <Grid columns={['id', 'seat']} rows={wanted.map(([id, s]) => [id, s])} />
                  </div>
                </div>
              </>
            )}
          </section>
        </div>
        <div className="stack">
          <section className="card">
            <h2>{t('Affected seats', 'Kaunsi seats?')}</h2>
            <p className="quiet">
              {t(
                'Lit seats match your rows. Choose a seat to trace its sends.',
                'Roshan seats tumhari rows mein hain. Send history ke liye seat chuno.',
              )}
            </p>
            <div className="stands">
              {dataset.tickets.map(([id, seat]) => {
                const hits = seatFor(id, seat)
                return (
                  <button
                    type="button"
                    key={id}
                    aria-pressed={id === details?.[0]}
                    data-match={hits > 0}
                    onClick={() => pick(id)}
                  >
                    {seat}
                    <small>
                      #{id} {hits > 0 && `×${hits}`}
                    </small>
                  </button>
                )
              })}
            </div>
            {details && (
              <div className="ticket">
                <h3 tabIndex={-1} ref={trace}>
                  {details[1]} · #{details[0]} · {details[2]}
                </h3>
                {timeline.length
                  ? timeline.map((n) => (
                      <span key={n.id} className="stamp" data-sent={n.value === 'sent'}>
                        #{n.id} {n.value ?? 'NULL'}
                      </span>
                    ))
                  : t(
                      'No notification rows. An INNER JOIN would drop this ticket.',
                      'Koi notification row nahi. INNER JOIN se ye ticket hat jayegi.',
                    )}
                {result && (
                  <p>
                    {details[2] !== 'confirmed'
                      ? t('Only confirmed tickets qualify.', 'Sirf confirmed tickets chahiye.')
                      : timeline.some((n) => n.value === 'sent')
                        ? t(
                            'A sent row rules this out, even if another attempt failed.',
                            'Ek sent kaafi hai. Failed attempt ho tab bhi ise hatao.',
                          )
                        : t(
                            'No successful send. Include this ticket exactly once.',
                            'Koi send successful nahi. Ticket ko ek hi baar rakho.',
                          )}
                  </p>
                )}
                <div className="actions">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      change({ pin: { ticket: details[0], dataset: index, challenge } })
                    }
                  >
                    {t('Pin this ticket', 'Ye ticket pin karo')}
                  </button>
                  {pin && pinned && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => {
                        setIndex(pin.dataset)
                        pick(pin.ticket)
                        trace.current?.focus()
                      }}
                    >
                      {t('Revisit', 'Fir dekho')} · #{pin.ticket}
                    </button>
                  )}
                </div>
              </div>
            )}
          </section>
          <section className="card">
            <h2>{t('Schema browser', 'Tables dekho')}</h2>
            <div className="actions">
              {(['tickets', 'notifications'] as const).map((k) => (
                <button type="button" key={k} aria-pressed={table === k} onClick={() => browse(k)}>
                  {k}
                </button>
              ))}
            </div>
            <p className="quiet">
              {table === 'tickets'
                ? 'id INTEGER PK · seat TEXT · status TEXT'
                : 'id INTEGER PK · ticket_id INTEGER? → tickets.id · result TEXT?'}
            </p>
            <Grid {...schema(dataset)[table]} />
            <details>
              <summary>{t('What do the statuses mean?', 'Status ka kya matlab hai?')}</summary>
              <p>
                {t(
                  'confirmed reserves a seat. pending awaits a decision. cancelled releases it. Only confirmed tickets qualify. failed describes one unsuccessful attempt. NULL means unknown.',
                  'confirmed se seat pakki hai. pending mein faisla baaki hai. cancelled se seat chhoot gayi. Sirf confirmed chuno. failed ek koshish ka result hai. NULL ka matlab pata nahi.',
                )}
              </p>
            </details>
            <p className="quiet">
              {t(
                'sent records a successful send, not receipt. A ? marks a nullable column.',
                'sent se send ka pata chalta hai, receipt ka nahi. ? wale column mein NULL aa sakta hai.',
              )}
            </p>
          </section>
          <label>
            {t('Notebook', 'Notes')}
            <textarea
              rows={2}
              maxLength={1000}
              value={r.note}
              readOnly={busy}
              onChange={(e) => change({ note: e.target.value })}
            />
          </label>
        </div>
      </div>
    </>
  )
}
