import { useEffect, useState } from 'react'
import type { PanelProps } from '../../campaign/registry'
import {
  assess,
  basic,
  initial,
  other,
  request,
  scenarios,
  simulate,
  transfer,
  verify,
  type Schedule,
  type Policy,
  type Step,
} from './model'
import { bookingRecord, freshBooking, type BookingRecord } from './record'

export default function Race({ locale, record, update }: PanelProps) {
  const t = (en: string, hi: string) => (locale === 'en' ? en : hi)
  const r = record === undefined ? freshBooking : bookingRecord.parse(record)
  const { policy, challenge } = r
  const plan = challenge ? transfer : r.plan
  const [playing, play] = useState(false)
  const log = simulate(policy, plan)
  const at = Math.min(log.length, r.cursor)
  const step = log[at - 1]
  const state = step ?? initial()
  const end = at === log.length
  const broken = log.findIndex((e) => e.event === 'duplicate')
  const change = (patch: Partial<BookingRecord>) =>
    update({ ...r, ...patch, visited: r.visited || !!patch.cursor })
  const edit = (patch: Partial<BookingRecord>) => {
    play(false)
    change({ cursor: 0, tested: null, ...patch })
  }
  const adjust = (patch: Partial<Schedule>) => edit({ plan: { ...plan, ...patch } })
  const configure = (patch: Partial<Policy>) => edit({ policy: { ...policy, ...patch } })
  const seek = (cursor: number) => {
    play(false)
    change({ cursor })
  }
  useEffect(() => {
    if (!playing) return
    if (end) {
      play(false)
      return
    }
    const timer = setTimeout(() => {
      if (at + 1 === broken || at + 1 === log.length) play(false)
      change({ cursor: at + 1 })
    }, 750)
    const stop = () => {
      if (document.hidden) play(false)
    }
    document.addEventListener('visibilitychange', stop)
    return () => {
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', stop)
    }
  })
  const suite = challenge ? [transfer] : scenarios
  const tested = r.tested
  const results = tested ? suite.map((p) => assess(tested, p)) : null
  const test = () => {
    play(false)
    const passed = suite.every((s) => assess(policy, s).pass)
    change({
      tested: policy,
      tried: [
        ...r.tried.filter((p) => p.claim !== policy.claim || p.memory !== policy.memory),
        policy,
      ].slice(-6),
      ...(passed ? (challenge ? { transfer: policy } : { solved: policy }) : {}),
    })
  }
  const names = [
    t('Asha first', 'Asha pehle'),
    t('Kabir first', 'Kabir pehle'),
    t('Lost reply + restart', 'Jawab gayab + restart'),
    t('Changed seat', 'Seat badli'),
    t('In-flight retry', 'Beech mein retry'),
  ]
  const titles: Record<Step['event'], string> = {
    read: t('Reads B12 as free', 'B12 khaali dikhi'),
    pending: t('Retry waits on the same key', 'Retry usi key par ruka'),
    unprotected: t('Duplicate request in flight', 'Doosri request bhi chal rahi hai'),
    won: t('Claim committed', 'Claim commit hua'),
    taken: t('Taken · denied', 'Seat bhari · mana kiya'),
    duplicate: t('Second confirmation!', 'Doosri confirmation!'),
    lost: t('Reply lost after commit', 'Commit ke baad jawab gayab'),
    restart: t('Restart · volatile records lost', 'Restart · temporary records gaye'),
    replay: t('Original result replayed', 'Pehla result wapas mila'),
    conflict: t('Same key, new seat rejected', 'Wahi key, nayi seat mana'),
    delivery: t('Final reply', 'Aakhri jawab'),
  }
  const checks = {
    one: t('One matching effect', 'Ek sahi confirmation'),
    delivered: t('Winner receives the ID', 'Winner ko ID mili'),
    retry: t('Retry returns the same ID', 'Retry par wahi ID'),
    intent: t('Different seat rejected', 'Badli seat reject'),
  }
  const score = verify(plan, log)
  const failures = Object.keys(score.checks).filter((k) => !score.checks[k as keyof typeof checks])
  const pin = r.pin
  const pinned = pin && simulate(pin.policy, pin.plan)[pin.cursor - 1]
  const seat = state.seats.B12
  const say = (s: Step) =>
    [titles[s.event], s.seat === 'C03' ? 'C03' : '', s.id === 'taken' ? t('denied', 'mana') : s.id]
      .filter(Boolean)
      .join(' · ')
  return (
    <>
      <div className="brief-line">
        <p>
          {challenge
            ? t(
                'Kabir loses the reply while a retry is waiting. A restart and a changed seat follow. Keep just one confirmation.',
                'Retry ke beech Kabir ka jawab kho gaya. Fir restart aur seat change. Ek hi confirmation rakho.',
              )
            : t(
                'Asha and Kabir both saw B12 free. Let one fan win and make sure a retry gets the same confirmation, even after a restart.',
                'Asha aur Kabir ko B12 khaali dikhi. Ek ko seat do. Restart ke baad bhi retry par wahi confirmation do.',
              )}
        </p>
        <button
          type="button"
          disabled={!r.solved}
          aria-pressed={challenge}
          onClick={() =>
            edit({
              challenge: !challenge,
              policy: challenge ? (r.solved ?? freshBooking.policy) : freshBooking.policy,
              plan: basic,
            })
          }
        >
          {challenge
            ? t('Back to mission', 'Mission par lauto')
            : t('Independent challenge', 'Khud karke dekho')}
        </button>
      </div>
      <div className="mission-grid race">
        <div className="stack">
          <section className="card">
            <div className="row">
              <h2>{t('Booking timeline', 'Booking ka kram')}</h2>
              <strong>
                {at} / {log.length}
              </strong>
            </div>
            <div className="actions">
              <button
                type="button"
                className="primary"
                onClick={() => {
                  if (end) change({ cursor: 0 })
                  play(!playing)
                }}
              >
                {playing
                  ? t('Pause', 'Roko')
                  : end
                    ? t('Replay', 'Dobara chalao')
                    : t('Play', 'Chalao')}
              </button>
              <button type="button" disabled={!at} onClick={() => seek(at - 1)}>
                {t('Back', 'Peechhe')}
              </button>
              <button type="button" disabled={end} onClick={() => seek(at + 1)}>
                {t('Step', 'Agla step')}
              </button>
              <button type="button" onClick={() => seek(0)}>
                {t('Reset', 'Shuru se')}
              </button>
              <input
                type="range"
                aria-label={t('Timeline', 'Kram')}
                min={0}
                max={log.length}
                value={at}
                onChange={(e) => seek(Number(e.target.value))}
              />
            </div>
            <div className="lanes">
              <b>Asha · A1</b>
              <b>Kabir · K1</b>
            </div>
            <ol className="race-log">
              {Array.from(log.entries()).map(([i, event]) => (
                <li
                  key={`${i}-${event.event}`}
                  data-fan={event.fan ?? 'system'}
                  data-future={i >= at}
                >
                  <button
                    type="button"
                    aria-current={i === at - 1 ? 'step' : undefined}
                    data-bad={i < at && event.event === 'duplicate'}
                    onClick={() => seek(i + 1)}
                  >
                    <span className="sr-only">{event.fan}</span>
                    {i + 1} · {i < at ? say(event) : t('Inspect step', 'Step dekho')}
                  </button>
                </li>
              ))}
            </ol>
            <div role="status">
              {at === broken && (
                <p className="reason">
                  {t(
                    'Paused before a second write. Step once and compare the owner with the ledger.',
                    'Doosri write se pehle ruke. Ek step lo aur owner ko ledger se milao.',
                  )}
                </p>
              )}
              {end && (
                <p className={score.pass ? 'won' : 'reason'}>
                  {score.pass
                    ? t('This schedule passes.', 'Ye kram sahi hai.')
                    : failures.map((k) => checks[k as keyof typeof checks]).join(' · ')}
                </p>
              )}
            </div>
          </section>
          <section className="card">
            <h2>{t('Correctness checks', 'Sahi hone ki jaanch')}</h2>
            <p className="quiet">
              {t(
                'Each check starts from a free seat. Every case requires progress and exactly one recorded effect.',
                'Har test khaali seat se chalta hai. Har baar ek confirmation deni hai, sirf ek.',
              )}
            </p>
            <button type="button" className="primary" onClick={test}>
              {challenge
                ? t('Verify transfer', 'Naya test jaancho')
                : t('Test all 5 schedules', 'Paanchon test chalao')}
            </button>
            {results && (
              <div role="status">
                <p className={results.every((s) => s.pass) ? 'won' : 'reason'}>
                  {results.filter((s) => s.pass).length} / {suite.length} {t('passed', 'pass')}{' '}
                  {results.every((s) => s.pass) &&
                    !challenge &&
                    t('· Try the independent challenge', '· Ab khud karke dekho')}
                </p>
                {results.map((s, i) => (
                  <p key={names[i]}>
                    {s.pass ? '✓' : '×'}{' '}
                    {challenge ? t('Combined failure', 'Mili hui dikkat') : names[i]}{' '}
                    {Object.entries(s.checks)
                      .filter(([, ok]) => !ok)
                      .map(([key]) => checks[key as keyof typeof checks])
                      .join(' · ')}
                  </p>
                ))}
              </div>
            )}
          </section>
        </div>
        <div className="stack">
          <section className="card ledger">
            <h2>{t('Live ledger', 'Abhi ka ledger')}</h2>
            <div className="seats">
              <div className="seat" data-held={!!seat}>
                B12 <strong>{seat ?? t('Free', 'Khaali')}</strong>
              </div>
              {plan.conflict && (
                <div className="seat" data-held={!!state.seats.C03}>
                  C03 <strong>{state.seats.C03 ?? t('Free', 'Khaali')}</strong>
                </div>
              )}
              <div>
                <b>
                  {t('Confirmations', 'Confirmations')} · {state.effects.length}
                </b>
                {state.effects.map((e) => (
                  <p key={e.id}>
                    {e.id} · {e.fan} · {e.seat}
                  </p>
                ))}
              </div>
            </div>
            <table>
              <thead>
                <tr>
                  <th>{t('Request', 'Request')}</th>
                  <th>{t('Stored result', 'Saved result')}</th>
                  <th>{t('Reply', 'Jawab')}</th>
                </tr>
              </thead>
              <tbody>
                {(['Asha', 'Kabir'] as const).map((fan) => (
                  <tr key={fan}>
                    <td>
                      {fan} · {request(fan)}
                    </td>
                    <td>{state.stored.find((s) => s.fan === fan)?.id ?? '—'}</td>
                    <td>
                      {state.replies[fan] === 'taken'
                        ? t('Denied', 'Mana')
                        : (state.replies[fan] ?? '—')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p>{step ? say(step) : t('No reads yet.', 'Abhi tak koi read nahi.')}</p>

            {step?.event === 'duplicate' && (
              <p className="reason">
                {t(
                  'The second write replaced the owner. Both confirmations still exist. Compare the two earlier reads with the deciding write.',
                  'Doosri write ne owner badla. Dono confirmations ab bhi hain. Pehle ki reads ko write se milao.',
                )}
              </p>
            )}
            {step?.event === 'replay' && (
              <p className="won">
                {t(
                  'The stored result was checked before availability. The retry returned the original ID.',
                  'Pehle saved result dekha, fir availability. Retry ko pehli ID mili.',
                )}
              </p>
            )}
            <div className="actions">
              <button
                type="button"
                disabled={!step}
                onClick={() => {
                  play(false)
                  change({ pin: { policy, plan, cursor: at, challenge } })
                }}
              >
                {t('Pin this step', 'Ye step pin karo')}
              </button>
              {pin && pinned && (
                <button type="button" onClick={() => edit(pin)}>
                  {t('Revisit', 'Fir dekho')} · {pin.cursor} · {say(pinned)}
                </button>
              )}
            </div>
            {state.pending && <small>{t('Retry pending', 'Retry ruka hai')}</small>}
          </section>
          <section className="card">
            <h2>{t('Booking rules', 'Booking ke rules')}</h2>
            <label>
              {t('Seat claim', 'Seat kaise lo')}
              <select
                value={policy.claim}
                onChange={(e) => configure({ claim: e.target.value as Policy['claim'] })}
              >
                <option value="check">{t('Check then write', 'Pehle check, fir write')}</option>
                <option value="atomic">
                  {t('Atomic claim if free', 'Khaali ho toh atomic claim')}
                </option>
              </select>
            </label>
            <label>
              {t('Idempotency record', 'Idempotency record')}
              <select
                value={policy.memory}
                onChange={(e) => configure({ memory: e.target.value as Policy['memory'] })}
              >
                <option value="none">{t('No record', 'Record nahi')}</option>
                <option value="volatile">{t('Process memory', 'Temporary memory')}</option>
                <option value="durable">{t('Durable transaction', 'Durable transaction')}</option>
              </select>
            </label>
            <p className="quiet">
              {t(
                'A key belongs to a customer and operation. The requested seat is the payload. Only local booking effects are modeled.',
                'Key customer aur operation ki hai. Seat payload hai. Yahan sirf local booking dikhayi hai.',
              )}
            </p>
            {!challenge && (
              <details>
                <summary>{t('Why two rules?', 'Do rules kyun?')}</summary>
                <p>
                  {t(
                    'An atomic claim lets one customer win. Idempotency gives repeat calls for that same intent one result. A durable transaction saves the claim, confirmation and result together. A payment or email in another system would need its own recovery plan.',
                    'Atomic claim se ek customer jeetta hai. Idempotency se ek hi kaam ki retry ko wahi result milta hai. Durable transaction mein claim, confirmation aur result saath save hote hain. Doosre system mein payment ya email ki recovery alag karni hogi.',
                  )}
                </p>
              </details>
            )}
          </section>
          {!challenge && (
            <section className="card">
              <h2>{t('Schedule and failures', 'Kram aur failures')}</h2>
              <div className="actions">
                {scenarios.map((s, i) => (
                  <button
                    type="button"
                    key={names[i]}
                    aria-pressed={Object.entries(s).every(
                      ([k, v]) => plan[k as keyof Schedule] === v,
                    )}
                    onClick={() => edit({ plan: s })}
                  >
                    {names[i]}
                  </button>
                ))}
              </div>
              <div className="actions">
                <button type="button" onClick={() => adjust({ reader: other(plan.reader) })}>
                  {t('First read', 'Pehli read')} · {plan.reader} ⇄
                </button>
                <button type="button" onClick={() => adjust({ first: other(plan.first) })}>
                  {t('First claim', 'Pehla claim')} · {plan.first} ⇄
                </button>
              </div>
              <label>
                {t('Retry timing', 'Retry kab')}
                <select
                  value={plan.retry}
                  onChange={(e) => adjust({ retry: e.target.value as Schedule['retry'] })}
                >
                  <option value="off">{t('No retry', 'Retry nahi')}</option>
                  <option value="during">{t('While claim is in flight', 'Claim ke beech')}</option>
                  <option value="after">{t('After commit', 'Commit ke baad')}</option>
                </select>
              </label>
              {(['lost', 'restart', 'conflict'] as const).map((k, i) => (
                <label key={k} className="check">
                  <input
                    type="checkbox"
                    checked={plan[k]}
                    onChange={() => adjust({ [k]: !plan[k] })}
                  />
                  {
                    [
                      t('Drop the winning reply', 'Winner ka jawab girao'),
                      t('Restart after commit', 'Commit ke baad restart'),
                      t('Reuse the key for C03', 'Wahi key C03 ke liye'),
                    ][i]
                  }
                </label>
              ))}
            </section>
          )}
          <label>
            {t('Notebook', 'Notes')}
            <textarea
              rows={2}
              maxLength={1000}
              value={r.note}
              onChange={(e) => change({ note: e.target.value })}
            />
          </label>
        </div>
      </div>
    </>
  )
}
