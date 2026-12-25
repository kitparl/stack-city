import { useEffect, useRef, useState } from 'react'
import { useFocusKeeper } from '../../ui/useFocusKeeper'
import { Hints, Options, Route } from '../../campaign/parts'
import type { PanelProps } from '../../campaign/registry'
import { Stand } from '../../world/Stand'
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
import { explainStep, fansAt, stageFor } from './story'
import { bookingRecord, freshBooking, type BookingRecord } from './record'

/** Long enough to read the sentence that goes with a step. */
const STEP_MS = 1600

export default function Race({ locale, record, update, onward, still = false }: PanelProps) {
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
    }, STEP_MS)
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
  const cases = [
    [
      t('Asha first', 'Asha pehle'),
      t('Both look, then Asha books first.', 'Dono dekhte hain, phir pehli booking Asha ki.'),
    ],
    [
      t('Kabir first', 'Kabir pehle'),
      t('Both look, then Kabir books first.', 'Dono dekhte hain, phir pehli booking Kabir ki.'),
    ],
    [
      t('Lost reply + restart', 'Jawab gum + restart'),
      t(
        'The winner never hears back. The server restarts and the app asks again.',
        'Jeetne wale tak jawab nahi pahuncha. Server restart hua aur app ne dobara poocha.',
      ),
    ],
    [
      t('Changed seat', 'Seat badli'),
      t(
        'The same request key comes back asking for C03.',
        'Wahi request key ab C03 maang rahi hai.',
      ),
    ],
    [
      t('Repeat while booking', 'Booking ke beech retry'),
      t(
        'The app asks again before the first answer is ready.',
        'Pehla jawab aane se pehle app ne dobara poocha.',
      ),
    ],
  ] as const
  const titles: Record<Step['event'], string> = {
    read: t('Reads B12 as free', 'B12 khaali dikhi'),
    pending: t('Repeat waits, same key', 'Retry ruka, key wahi hai'),
    unprotected: t('Repeat treated as new', 'Retry ko nayi request maana'),
    won: t('Seat booked', 'Seat book hui'),
    taken: t('Told no', 'Mana kiya'),
    duplicate: t('Extra confirmation!', 'Ek aur confirmation!'),
    lost: t('Booked, but reply lost', 'Book hui, par jawab gum'),
    restart: t('Server restarts', 'Server restart hua'),
    replay: t('First result returned again', 'Pehla result wapas mila'),
    conflict: t('Same key, new seat refused', 'Wahi key, nayi seat par mana'),
    delivery: t('Final reply', 'Aakhri jawab'),
  }
  const checks = {
    one: t('exactly one booking', 'sirf ek booking'),
    delivered: t('the right answer for both fans', 'dono fans ko sahi jawab'),
    retry: t('the same confirmation for a repeat', 'retry par wahi confirmation'),
    intent: t('no booking for a changed seat', 'badli seat par booking nahi'),
  }
  const score = verify(plan, log)
  const pin = r.pin
  const pinned = pin && simulate(pin.policy, pin.plan)[pin.cursor - 1]
  const say = (s: Step) =>
    [titles[s.event], s.seat === 'C03' ? 'C03' : '', s.id === 'taken' ? t('no', 'na') : s.id]
      .filter(Boolean)
      .join(' · ')
  const passed = !!results?.every((result) => result.pass)
  const broke = (result: ReturnType<typeof verify>) =>
    Object.entries(result.checks)
      .filter(([, ok]) => !ok)
      .map(([key]) => checks[key as keyof typeof checks])
      .join(', ')
  // Back, Step and Reset switch off at the ends. Focus then stays on the current step.
  const stage = useFocusKeeper<HTMLElement>()
  const story = useRef<HTMLParagraphElement>(null)
  /** Opens one schedule from the start and plays it where the learner can see it. */
  const watch = (next: Schedule) => {
    change({ cursor: 0, plan: next })
    play(true)
    stage.current?.scrollIntoView?.({ block: 'start', behavior: still ? 'auto' : 'smooth' })
  }
  const switchMode = () => {
    edit({
      challenge: !challenge,
      policy: challenge ? (r.solved ?? freshBooking.policy) : freshBooking.policy,
      plan: basic,
    })
    // The button that was pressed is gone, and the new story explains what changed.
    story.current?.focus()
  }
  const walked = log.slice(0, at)
  const fans = fansAt(walked)
  const model = stageFor(walked, state, plan, {
    score: results ? results.filter((result) => result.pass).length : null,
    outOf: suite.length,
    won: !!r.transfer && passed && challenge,
  })
  const fanLine = (fan: (typeof fans)[number]) =>
    fan.reply === 'taken'
      ? t('told no', 'mana kiya')
      : fan.reply
        ? t(`holds ${fan.reply}`, `${fan.reply} mili`)
        : fan.lost
          ? t('no reply came', 'jawab nahi aaya')
          : fan.sees
            ? t('saw it free', 'khaali dikhi thi')
            : t('waiting', 'intezaar mein')
  return (
    <>
      <p className="story" ref={story} tabIndex={-1}>
        {challenge
          ? t(
              "New trouble, all at once. Kabir's reply is lost while a repeat is waiting, the server restarts, and then the same key asks for C03. The rules are back to the start. Choose them again so that only one booking survives.",
              'Ab saari dikkat ek saath. Retry ke beech Kabir ka jawab gum hua, server restart hua, phir wahi key C03 maangne lagi. Rules shuru wale hain. Dobara chuno taaki sirf ek booking bache.',
            )
          : t(
              'One seat is left. Asha and Kabir both tap Book on B12 at the same moment. Give it to one fan, tell the other a clear no, and make a repeated tap safe even if the server restarts.',
              'Ek hi seat bachi hai. Asha aur Kabir ne B12 par ek saath Book dabaya. Seat ek ko do, doosre ko saaf mana karo, aur dobara tap ko bhi safe rakho, chahe server restart ho jaaye.',
            )}
      </p>
      <Route
        label={t('Mission steps', 'Mission ke steps')}
        steps={[
          {
            text: t('Watch the race go wrong', 'Dekho race kahan bigadti hai'),
            done: r.visited || r.tried.length > 0,
          },
          {
            text: t(
              'Change the rules until all five tests pass',
              'Rules badlo, paanchon test pass karo',
            ),
            done: !!r.solved,
          },
          {
            text: t('Solve the combined challenge yourself', 'Mili-juli challenge khud solve karo'),
            done: !!r.transfer,
          },
        ]}
      />
      {(challenge || r.solved) && (
        <div className="actions mode">
          <button type="button" className={challenge ? undefined : 'primary'} onClick={switchMode}>
            {challenge
              ? t('Back to the five tests', 'Paanch tests par lauto')
              : r.transfer
                ? t('Replay the challenge', 'Challenge dobara khelo')
                : t('Start the challenge', 'Challenge shuru karo')}
          </button>
          {r.transfer && onward?.(locale)}
        </div>
      )}
      <div className="mission-grid race">
        <section className="card" ref={stage} data-region="stage" tabIndex={-1}>
          <div className="row">
            <h2>{t('What happened, step by step', 'Kya hua, step by step')}</h2>
            <strong>
              {at} / {log.length}
            </strong>
          </div>
          <Stand model={model} still={still}>
            {(spot) => (
              <>
                {fans.map((fan) => (
                  <div
                    key={fan.fan}
                    className="stand-tag"
                    data-fan
                    data-tone={fan.fan === 'Asha' ? 'asha' : 'kabir'}
                    style={spot(fan.fan)}
                  >
                    {fan.fan}
                    <small>{fanLine(fan)}</small>
                  </div>
                ))}
                {model.seats.map(({ key, tone }) => (
                  <div key={key} className="stand-tag" data-tone={tone} style={spot(key)}>
                    {key}
                    <small>
                      {state.seats[key as 'B12' | 'C03']
                        ? t(
                            `Owner: ${state.seats[key as 'B12' | 'C03']}`,
                            `Owner: ${state.seats[key as 'B12' | 'C03']}`,
                          )
                        : t('Free', 'Khaali')}
                    </small>
                  </div>
                ))}
              </>
            )}
          </Stand>
          <div role="status" className="caption">
            {step ? (
              <p className={step.event === 'duplicate' ? 'reason' : undefined}>
                <strong>
                  {at}. {step.fan ? `${step.fan} · ` : ''}
                  {say(step)}
                </strong>{' '}
                {explainStep(step, policy.memory === 'durable', t)}
              </p>
            ) : (
              <p>
                {t(
                  'Press Play, or step through at your own pace.',
                  'Chalao dabao, ya apni speed se ek-ek step dekho.',
                )}
              </p>
            )}
            {at === broken && (
              <p className="reason">
                {t(
                  'Paused. The next write goes wrong. Who owns B12 now, and what did the other fan see?',
                  'Yahan ruke. Agli write galat hogi. B12 abhi kiski hai, aur doosre fan ne kya dekha tha?',
                )}
              </p>
            )}
            {end && (
              <p className={score.pass ? 'won' : 'reason'}>
                {score.pass
                  ? t('✓ These rules survive this test.', '✓ In rules se ye test pass hai.')
                  : `${t('× Missing here:', '× Yahan nahi mila:')} ${broke(score)}.`}
              </p>
            )}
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
            <button type="button" disabled={!at} onClick={() => seek(0)}>
              {t('Reset', 'Shuru se')}
            </button>
            <input
              type="range"
              aria-label={t('Timeline', 'Timeline')}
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
                  {i + 1} · {i < at ? say(event) : t('not run yet', 'abhi baaki')}
                </button>
              </li>
            ))}
          </ol>
          <h3>{t('Ledger', 'Ledger')}</h3>
          <p>
            {t('Confirmations written', 'Likhi gayi confirmations')}: {state.effects.length}
            {state.effects.map((e) => ` · ${e.id} ${e.fan} ${e.seat}`)}
          </p>
          <div className="result-grid">
            <table>
              <thead>
                <tr>
                  <th scope="col">{t('Request key', 'Request key')}</th>
                  <th scope="col">{t('Saved for repeats', 'Retry ke liye saved')}</th>
                  <th scope="col">{t('Reply received', 'Mila hua jawab')}</th>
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
                      {state.replies[fan] === 'taken' ? t('No', 'Na') : (state.replies[fan] ?? '—')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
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
                {t('Revisit', 'Phir dekho')} · {pin.cursor} · {say(pinned)}
              </button>
            )}
          </div>
        </section>
        <div className="stack">
          <section className="card">
            <h2>{t('Booking rules', 'Booking ke rules')}</h2>
            <Options
              legend={t('How is the seat taken?', 'Seat kaise li jaaye?')}
              value={policy.claim}
              onPick={(claim) => configure({ claim })}
              options={[
                {
                  id: 'check',
                  name: t('Look, then write', 'Pehle dekho, phir likho'),
                  about: t('Two separate steps.', 'Do alag steps.'),
                },
                {
                  id: 'atomic',
                  name: t('Write only if free', 'Khaali ho tabhi likho'),
                  about: t(
                    'Check and write happen as one step (atomic claim).',
                    'Check aur write ek hi step mein (atomic claim).',
                  ),
                },
              ]}
            />
            <Options
              legend={t(
                'What is remembered about each request?',
                'Har request ke baare mein kya yaad rahe?',
              )}
              value={policy.memory}
              onPick={(memory) => configure({ memory })}
              options={[
                {
                  id: 'none',
                  name: t('Nothing', 'Kuch nahi'),
                  about: t('No note of earlier requests.', 'Purani requests ka koi note nahi.'),
                },
                {
                  id: 'volatile',
                  name: t('Result in server memory', 'Result server memory mein'),
                  about: t(
                    'Kept by the running server (volatile).',
                    'Chalta hua server yaad rakhta hai (volatile).',
                  ),
                },
                {
                  id: 'durable',
                  name: t('Result saved with the booking', 'Result booking ke saath save'),
                  about: t(
                    'Key, seat and result go in one transaction (durable).',
                    'Key, seat aur result ek hi transaction mein (durable).',
                  ),
                },
              ]}
            />
            <button type="button" className="primary wide" onClick={test}>
              {challenge
                ? t('Test the challenge', 'Challenge test karo')
                : t('Test all 5 situations', 'Paanchon situations test karo')}
            </button>
          </section>
          <section className="card">
            <h2>
              {challenge
                ? t('The combined test', 'Mila-jula test')
                : t('Five situations', 'Paanch situations')}
            </h2>
            <div role="status">
              {results ? (
                <p className={passed ? 'won' : 'reason'}>
                  {results.filter((s) => s.pass).length} / {suite.length} {t('passed', 'pass')}
                  {'. '}
                  {passed
                    ? challenge
                      ? t(
                          'One booking, one owner, and the repeat got the same confirmation.',
                          'Ek booking, ek owner, aur retry ko wahi confirmation mili.',
                        )
                      : t(
                          'Every order and failure is safe. Now try the combined challenge.',
                          'Har order aur failure safe hai. Ab mili-juli challenge karo.',
                        )
                    : t('Watch a failed one to see why.', 'Fail wala chala kar wajah dekho.')}
                </p>
              ) : (
                <p className="quiet">
                  {t(
                    'Your rules must survive each one. Every test starts with B12 free.',
                    'Tumhare rules har ek mein chalne chahiye. Har test khaali B12 se shuru hota hai.',
                  )}
                </p>
              )}
            </div>
            {results && passed && (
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
            <ul className="cases">
              {suite.map((s, i) => {
                const result = results?.[i]
                const [name, about] = challenge
                  ? [
                      t('Everything at once', 'Sab ek saath'),
                      t(
                        'Repeat, lost reply, restart and a changed seat.',
                        'Retry, gum jawab, restart aur badli seat.',
                      ),
                    ]
                  : (cases[i] ?? ['', ''])
                return (
                  <li key={name} data-pass={result?.pass}>
                    <button
                      type="button"
                      aria-pressed={
                        challenge ||
                        Object.entries(s).every(([k, v]) => plan[k as keyof Schedule] === v)
                      }
                      onClick={() => watch(challenge ? r.plan : s)}
                    >
                      <i aria-hidden="true">{result ? (result.pass ? '✓' : '×') : '▶'}</i>
                      <span>
                        <strong>{name}</strong>
                        {result && (
                          <span className="sr-only">
                            {' '}
                            {result.pass ? t('passed', 'pass') : t('failed', 'fail')}
                          </span>
                        )}
                        <small>
                          {result && !result.pass
                            ? `${t('Missing:', 'Nahi mila:')} ${broke(result)}`
                            : about}
                        </small>
                      </span>
                      <em>{t('Watch', 'Dekho')}</em>
                    </button>
                  </li>
                )
              })}
            </ul>
            {!challenge && (
              <details>
                <summary>{t('Build your own situation', 'Apni situation banao')}</summary>
                <div className="actions">
                  <button type="button" onClick={() => adjust({ reader: other(plan.reader) })}>
                    {t('Looks first', 'Pehle dekha')} · {plan.reader} ⇄
                  </button>
                  <button type="button" onClick={() => adjust({ first: other(plan.first) })}>
                    {t('Books first', 'Pehle book kiya')} · {plan.first} ⇄
                  </button>
                </div>
                <label>
                  {t('Ask again', 'Dobara poocho')}
                  <select
                    value={plan.retry}
                    onChange={(e) => adjust({ retry: e.target.value as Schedule['retry'] })}
                  >
                    <option value="off">{t('Never', 'Kabhi nahi')}</option>
                    <option value="during">
                      {t('Before the first answer', 'Pehle jawab se pehle')}
                    </option>
                    <option value="after">{t('After booking', 'Booking ke baad')}</option>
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
                        t("Lose the winner's reply", 'Jeetne wale ka jawab gum karo'),
                        t(
                          'Restart the server after booking',
                          'Booking ke baad server restart karo',
                        ),
                        t('Reuse the key for C03', 'Wahi key C03 ke liye bhejo'),
                      ][i]
                    }
                  </label>
                ))}
              </details>
            )}
          </section>
          <section className="card">
            <Hints
              locale={locale}
              list={[
                t(
                  'Play the first situation and stop at the pause. Compare what each fan saw with who owns B12 now.',
                  'Pehli situation chalao aur jahan ruke wahan dekho. Dono ne kya dekha tha, aur B12 ab kiski hai?',
                ),
                t(
                  'The gap between looking and writing causes the race. Change only that rule and test again. What still fails?',
                  'Dikkat dekhne aur likhne ke beech ke gap mein hai. Sirf woh rule badlo aur phir test karo. Ab kya fail hota hai?',
                ),
                t(
                  'For the repeats, ask what the server still knows after a restart.',
                  'Retry ke liye socho: restart ke baad server ko kya yaad rehta hai?',
                ),
              ]}
            />
            {!challenge && r.tried.length > 0 && (
              <details>
                <summary>{t('Why does this need two rules?', 'Do rules kyun chahiye?')}</summary>
                <p>
                  {t(
                    'Writing only if the seat is free lets one customer win. That alone cannot recognise a repeat. A saved result, called an idempotency record, gives repeats of the same request the same answer. Saving it in the same transaction as the booking means a crash cannot keep one and lose the other.',
                    'Khaali ho tabhi likhne se ek hi customer jeetta hai. Par isse retry pehchaani nahi jaati. Saved result, yaani idempotency record, usi request ki retry ko wahi jawab deta hai. Booking ke saath ek hi transaction mein save karne se crash ke baad dono rehte hain ya dono nahi.',
                  )}
                </p>
                <p className="quiet">
                  {t(
                    'This model covers one booking database. A payment or an email in another system needs its own recovery plan.',
                    'Ye model sirf ek booking database ka hai. Doosre system ke payment ya email ki recovery alag se sochni padegi.',
                  )}
                </p>
              </details>
            )}
          </section>
          <label>
            {t('Notebook', 'Notebook')}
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
