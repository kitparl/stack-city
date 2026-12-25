import { useEffect, useRef, useState } from 'react'
import { Hints, Route } from '../../campaign/parts'
import type { PanelProps } from '../../campaign/registry'
import type { Tone } from '../../world/city3d/stand'
import { Stand } from '../../world/Stand'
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
import { Practice } from './Practice'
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

/** Moves focus once, when the element appears. */
const focusOnce = (node: HTMLElement | null) => node?.focus()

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
  onward,
  still = false,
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
  // Tables start open where there is room beside the editor.
  const [roomy] = useState(() => !window.matchMedia?.('(max-width: 800px)').matches)
  const [history, remember] = useState<string[]>([])
  const [full, expand] = useState(false)
  const controller = useRef<AbortController | null>(null)
  const area = useRef<HTMLTextAreaElement>(null)
  const story = useRef<HTMLParagraphElement>(null)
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
  // After a run the first wrong ticket opens by itself.
  const details = dataset.tickets.find(([id]) => id === selected) ?? counter ?? dataset.tickets[0]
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
    // The button that was pressed is gone, and the new story explains what changed.
    story.current?.focus()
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
      'Samay khatam. Query chhoti karke phir chalao.',
    ),
    cancelled: t('Stopped. Your draft is safe.', 'Rok diya. Draft safe hai.'),
    unavailable: t(
      'SQLite could not start. Retry to open a fresh worker.',
      'SQLite nahi chala. Naya worker shuru karne ke liye phir chalao.',
    ),
  }
  const name = counter ? `${counter[1]} (#${counter[0]})` : t('This row', 'Ye row')
  const problems = {
    headers: t(
      'Return exactly two columns: id, then seat.',
      'Sirf do columns lao: pehle id, phir seat.',
    ),
    extra: t(
      `${name} should not be in your answer.`,
      `${name} tumhare jawab mein nahi honi chahiye.`,
    ),
    missing: t(`${name} is missing from your answer.`, `${name} tumhare jawab mein nahi hai.`),
    order: t(
      'Right tickets, wrong order. Sort by id, lowest first.',
      'Tickets sahi hain, order galat. Chhoti id se badi id tak lagao.',
    ),
    duplicate: t(
      `${name} appears more than once. Return each ticket once.`,
      `${name} ek se zyada baar hai. Har ticket ek hi baar lao.`,
    ),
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
  const seats = dataset.tickets.map(([id, seat]) => {
    const hits = result?.rows.filter((row) => row[0] === id && row[1] === seat).length ?? 0
    const due = wanted.some((row) => row[0] === id)
    const tone: Tone = !result
      ? 'idle'
      : hits > 1 || (hits && !due)
        ? 'wrong'
        : hits
          ? 'lit'
          : due
            ? 'gap'
            : 'idle'
    return { id, key: seat, hits, tone, chosen: id === details?.[0] }
  })
  const verdicts: Partial<Record<Tone, string>> = {
    lit: t('✓ right', '✓ sahi'),
    wrong: t('× should not be here', '× nahi aana chahiye'),
    gap: t('? missing', '? gayab'),
  }
  const timeline = dataset.notices.flatMap(([id, value], i) =>
    id === details?.[0] ? [{ id: i + 1, value }] : [],
  )
  // Hints name real seats from the first list, whichever pack is open.
  const [start = dataset] = exercise.cases
  const results = (id: number) => start.notices.filter((n) => n[0] === id).map((n) => n[1])
  const confirmed = start.tickets.filter((ticket) => ticket[2] === 'confirmed')
  const mixed =
    confirmed.find(([id]) => results(id).includes('failed') && results(id).includes('sent'))?.[1] ??
    t('a ticket with several tries', 'kai tries wala ticket')
  const silent =
    confirmed.find(([id]) => !results(id).length)?.[1] ??
    t('a ticket with no tries', 'bina try wala ticket')
  const pin = r.pin
  const pinned =
    pin &&
    pin.challenge === challenge &&
    sets[pin.dataset]?.tickets.find(([id]) => id === pin.ticket)
  const tested = !!answer?.ok
  const passed = tested && seen === sets.length
  const listName = (i: number) =>
    challenge && i === 0
      ? t('New list', 'Nayi list')
      : `${t('List', 'List')} ${i + 1 - Number(challenge)}`
  return (
    <>
      <p className="story" ref={story} tabIndex={-1}>
        {challenge
          ? t(
              'Another gate, a new ticket list and an empty editor. Write the query yourself. It must also work on the earlier lists.',
              'Doosra gate, nayi ticket list aur khaali editor. Query khud likho. Purani lists par bhi chalni chahiye.',
            )
          : t(
              'Fans with confirmed tickets are stuck at the gate because no pass was ever sent to them. Find those tickets.',
              'Confirmed ticket wale fans gate par atke hain, kyunki unhe pass bheja hi nahi gaya. Woh tickets dhoondo.',
            )}
      </p>
      <p className="ask">
        {t(
          'Your query should return id and seat for every confirmed ticket that has no “sent” notification. One row per ticket, lowest id first.',
          'Query har us confirmed ticket ka id aur seat laaye jiska ek bhi “sent” notification nahi hai. Har ticket ek baar, chhoti id pehle.',
        )}
      </p>
      <Route
        label={t('Mission steps', 'Mission ke steps')}
        steps={[
          {
            text: t(
              'Run the first query and see who lights up',
              'Pehli query chalao, dekho kaunsi seats jalti hain',
            ),
            done: r.attempts > 0,
          },
          {
            text: t(
              `Fix it until all ${exercise.cases.length} lists match`,
              `Theek karo jab tak ${exercise.cases.length} lists sahi na ho jaayein`,
            ),
            done: !!r.solved,
          },
          {
            text: t('Solve a new list on your own', 'Nayi list khud solve karo'),
            done: !!r.transfer,
          },
        ]}
      />
      {(challenge || r.solved) && (
        <div className="actions mode">
          <button
            type="button"
            className={challenge ? undefined : 'primary'}
            disabled={busy}
            onClick={switchMode}
          >
            {challenge
              ? t('Back to the first lists', 'Pehli lists par lauto')
              : r.transfer
                ? t('Replay the challenge', 'Challenge dobara khelo')
                : t('Start the challenge', 'Challenge shuru karo')}
          </button>
          {r.transfer && onward?.(locale)}
        </div>
      )}
      <div className="mission-grid sql">
        <div className="stack">
          <section className="card">
            <div className="row">
              <h2>{t('The stand', 'Stadium ka stand')}</h2>
              <strong>{listName(index)}</strong>
            </div>
            <Stand
              still={still}
              model={{
                seats,
                fans: [],
                slips: [],
                flight: null,
                dark: false,
                score: tested ? seen : null,
                outOf: sets.length,
                won: passed && challenge,
              }}
            >
              {(spot) =>
                seats.map((seat) => (
                  <button
                    type="button"
                    key={seat.id}
                    className="stand-tag"
                    data-tone={seat.tone}
                    aria-pressed={seat.chosen}
                    style={spot(seat.key)}
                    onClick={() => pick(seat.id)}
                  >
                    {seat.key}
                    {seat.hits > 1 && ` ×${seat.hits}`}
                    <small>
                      #{seat.id}
                      <span className="sr-only"> {verdicts[seat.tone]}</span>
                    </small>
                  </button>
                ))
              }
            </Stand>
            <p className="quiet key">
              {result ? (
                <>
                  <span data-tone="lit">{verdicts.lit}</span>
                  <span data-tone="wrong">{verdicts.wrong}</span>
                  <span data-tone="gap">{verdicts.gap}</span>
                </>
              ) : (
                t(
                  'Choose a seat to read its ticket and what was sent.',
                  'Seat chuno aur dekho uska ticket aur kya bheja gaya.',
                )
              )}
            </p>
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
                      'No notification rows at all. An INNER JOIN would drop this ticket.',
                      'Koi notification row nahi. INNER JOIN se ye ticket hat jayegi.',
                    )}
                {result && (
                  <p className="verdict">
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
                      {t('Revisit', 'Phir dekho')} · #{pin.ticket}
                    </button>
                  )}
                </div>
              </div>
            )}
            <details open={roomy}>
              <summary>{t('See the two tables', 'Dono tables dekho')}</summary>
              <div className="actions">
                {(['tickets', 'notifications'] as const).map((k) => (
                  <button
                    type="button"
                    key={k}
                    aria-pressed={table === k}
                    onClick={() => browse(k)}
                  >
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
            </details>
          </section>
        </div>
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
                <p className={passed ? 'won' : 'reason'}>
                  {seen} / {sets.length} {t('lists correct', 'lists sahi')}
                  {'. '}
                  {passed
                    ? challenge
                      ? t(
                          'Your own query found every missing pass on the new list too.',
                          'Tumhari query ne nayi list ke bhi saare gayab passes dhoondh liye.',
                        )
                      : t(
                          'Every missing pass found. Now try a new list without help.',
                          'Saare gayab passes mil gaye. Ab nayi list bina madad ke karo.',
                        )
                    : `${listName(index)}: ${mismatch ? problems[mismatch.kind] : ''}`}
                </p>
              )}
            </div>
            {passed && (
              <div className="actions">
                {challenge ? (
                  onward?.(locale)
                ) : (
                  <button type="button" className="primary" onClick={switchMode}>
                    {r.transfer
                      ? t('Replay the challenge', 'Challenge dobara khelo')
                      : t('Start the challenge', 'Challenge shuru karo')}
                  </button>
                )}
              </div>
            )}
            {!challenge && (
              <Hints
                locale={locale}
                list={[
                  t(
                    `Open ${mixed}. It has a failed try and a sent one. Does a failed row prove that no pass went out?`,
                    `${mixed} kholo. Ek try failed hai aur ek sent. Kya failed row ka matlab hai ki pass gaya hi nahi?`,
                  ),
                  t(
                    `Now open ${silent}. It has no notification rows. A plain join has nothing to match it with.`,
                    `Ab ${silent} kholo. Iski koi notification row nahi hai. Seedhe join ko milane ke liye kuch nahi milega.`,
                  ),
                  t(
                    'So ask about something that is not there: keep a ticket when no “sent” row EXISTS for its id.',
                    'Toh us cheez ke baare mein poocho jo hai hi nahi: ticket tab rakho jab uski id ki koi “sent” row EXIST na kare.',
                  ),
                ]}
              >
                {r.attempts > 0 && !guide && (
                  <>
                    <p className="quiet">
                      {t(
                        'Seeing the answer marks this part as solved with help. The challenge still counts in full.',
                        'Solution dekhne par ye hissa “madad se” gina jaayega. Challenge ka poora credit phir bhi milega.',
                      )}
                    </p>
                    <button type="button" disabled={busy} onClick={reveal}>
                      {t('Show a worked answer', 'Solution dekho')}
                    </button>
                  </>
                )}
                {guide && (
                  <pre className="sample-code" tabIndex={-1} ref={focusOnce}>
                    {example}
                  </pre>
                )}
              </Hints>
            )}
            {!challenge && (
              <details open={practice} onToggle={(e) => learn(e.currentTarget.open)}>
                <summary>
                  {t('New to SQL? Try a small example', 'SQL naya hai? Chhota example karo')}
                </summary>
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
              </details>
            )}
            <details>
              <summary>{t('What this editor allows', 'Is editor mein kya chalta hai')}</summary>
              <p>
                {t(
                  'One read-only SELECT. Use tickets, notifications and basic aggregates or text functions. No writes, extensions, external files, parameters or recursive queries.',
                  'Ek read-only SELECT. tickets, notifications aur aam aggregate ya text functions use karo. Writes, extensions, files, parameters aur recursive queries band hain.',
                )}
              </p>
              <p>
                8 KiB SQL · 16 {t('columns', 'columns')} · 256 rows · 64 KiB output · 100k VM steps
                / dataset · 2 s{tested && ` · SQLite ${answer.version}`}
              </p>
            </details>
          </section>
          <section className="card">
            <h2>{t('Your answer and the right one', 'Tumhara jawab aur sahi jawab')}</h2>
            {!result ? (
              <p className="quiet">
                {t(
                  'Run your query to compare its rows with the right ones on every list.',
                  'Query chalao. Har list par tumhari rows sahi rows se milayi jaayengi.',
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
                      {listName(i)}{' '}
                      {answer?.ok && answer.tables[i] && difference(d, answer.tables[i])
                        ? '×'
                        : '✓'}
                    </button>
                  ))}
                </div>
                <p className={mismatch ? 'reason' : 'won'}>
                  {mismatch
                    ? problems[mismatch.kind]
                    : t('These rows match, in order.', 'Rows aur order dono sahi hain.')}
                </p>
                {counter && (
                  <button
                    type="button"
                    onClick={() => {
                      pick(counter[0])
                      trace.current?.focus()
                    }}
                  >
                    {t('See why', 'Wajah dekho')} · {counter[1]}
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
          <label>
            {t('Notebook', 'Notebook')}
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
