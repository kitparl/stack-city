import { useEffect, useState } from 'react'
import type { PanelProps } from '../../campaign/registry'
import { cases } from './cases'
import {
  attempted,
  closeTo,
  freshInterview,
  freshRound,
  interviewRecord,
  readNumber,
  type Round,
} from './record'
import '../lab/lab.css'

const PLAN = 35 * 60

function Clock({ t }: { t: (en: string, hi: string) => string }) {
  const [left, tick] = useState<number | null>(null)
  const running = left !== null && left > 0
  useEffect(() => {
    if (!running) return
    const timer = setInterval(() => tick((s) => (s === null ? s : Math.max(0, s - 1))), 1000)
    return () => clearInterval(timer)
  }, [running])
  const text =
    left === null ? '35:00' : `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`
  return (
    <p className="clock">
      <span role="timer">{text}</span>
      <button type="button" onClick={() => tick(left === null ? PLAN : null)}>
        {left === null
          ? t('Start the clock', 'Ghadi chalao')
          : t('Reset the clock', 'Ghadi reset karo')}
      </button>
      {left === 0 && (
        <span role="status">
          {t(
            'Time is up. Finish your sentence and review.',
            'Time khatam. Line poori karo aur review karo.',
          )}
        </span>
      )}
    </p>
  )
}

export default function Studio({ record, locale, update }: PanelProps) {
  const t = (en: string, hi: string) => (locale === 'en' ? en : hi)
  const saved = record === undefined ? freshInterview : interviewRecord.parse(record)
  const it = cases.find((c) => c.id === saved.open) ?? cases[0]
  const [checked, check] = useState<string | null>(null)
  if (!it) return null
  const r = saved.rounds[it.id] ?? freshRound
  const set = (patch: Partial<Round>) =>
    update({ ...saved, open: it.id, rounds: { ...saved.rounds, [it.id]: { ...r, ...patch } } })
  const ready = attempted(r)
  return (
    <div className="lab studio">
      <p className="story">
        {t(
          'Practise a system design interview alone. Numbers are checked for you. Your own words are not: at the end you compare them with what a strong answer covers.',
          'System design interview ki practice akele karo. Numbers game check karta hai. Tumhari likhi baatein nahi: aakhir mein tum khud unhe achhe jawab se compare karte ho.',
        )}
      </p>
      <fieldset className="days">
        <legend>{t('Choose a round', 'Round chuno')}</legend>
        {cases.map((c) => {
          const done = attempted(saved.rounds[c.id] ?? freshRound)
          return (
            <button
              key={c.id}
              type="button"
              aria-pressed={c.id === it.id}
              data-done={done}
              onClick={() => {
                check(null)
                update({ ...saved, open: c.id })
              }}
            >
              {c.title[locale]}
              <small>{done ? t('✓ practised', '✓ practice ki') : t('open', 'baaki')}</small>
            </button>
          )
        })}
      </fieldset>
      <section className="card brief">
        <div>
          <h2>{it.title[locale]}</h2>
          <p>{it.brief[locale]}</p>
        </div>
        <Clock key={it.id} t={t} />
      </section>
      <div className="mission-grid">
        <div className="stack">
          <section className="card">
            <h2>{t('1. Ask first', '1. Pehle poocho')}</h2>
            <p>
              {t(
                'You have time for three questions. Which ones change the design?',
                'Teen sawaalon ka time hai. Kaunse design badalte hain?',
              )}
            </p>
            <div className="picks">
              {it.asks.map((a) => {
                const on = r.asks.includes(a.id)
                return (
                  <button
                    key={a.id}
                    type="button"
                    aria-pressed={on}
                    disabled={r.asked || (!on && r.asks.length >= 3)}
                    onClick={() =>
                      set({ asks: on ? r.asks.filter((x) => x !== a.id) : [...r.asks, a.id] })
                    }
                  >
                    {r.asked && <b aria-hidden="true">{a.good ? '✓' : '–'}</b>} {a.ask[locale]}
                    {r.asked && (
                      <small>
                        {a.good
                          ? t('Worth asking.', 'Poochne layak.')
                          : t('Can wait.', 'Baad mein.')}{' '}
                        {a.why[locale]}
                      </small>
                    )}
                  </button>
                )
              })}
            </div>
            <p role="status">
              {r.asked &&
                t(
                  `${r.asks.filter((id) => it.asks.find((a) => a.id === id)?.good).length} of 3 change the design.`,
                  `3 mein se ${r.asks.filter((id) => it.asks.find((a) => a.id === id)?.good).length} design badalte hain.`,
                )}
            </p>
            <button
              type="button"
              disabled={r.asks.length < 3 && !r.asked}
              onClick={() => set(r.asked ? { asked: false, asks: [] } : { asked: true })}
            >
              {r.asked ? t('Choose again', 'Phir chuno') : t('Ask these three', 'Ye teen poocho')}
            </button>
          </section>
          <section className="card">
            <h2>{t('2. Estimate', '2. Andaaza lagao')}</h2>
            <ul>
              {it.facts.map((f) => (
                <li key={f.en}>{f[locale]}</li>
              ))}
            </ul>
            <form
              onSubmit={(e) => {
                e.preventDefault()
                check(it.id)
              }}
            >
              {it.sums.map((s, i) => {
                const value = readNumber(r.numbers[i] ?? '')
                const ok = closeTo(value, s.answer)
                return (
                  <div key={s.ask.en} className="sum">
                    <label>
                      {s.ask[locale]}
                      <span>
                        <input
                          inputMode="decimal"
                          autoComplete="off"
                          maxLength={12}
                          value={r.numbers[i] ?? ''}
                          onChange={(e) => {
                            check(null)
                            const numbers = it.sums.map((_, n) => r.numbers[n] ?? '')
                            numbers[i] = e.target.value
                            set({ numbers })
                          }}
                        />{' '}
                        {s.unit[locale]}
                      </span>
                    </label>
                    <p role="status" className={ok ? 'won' : 'reason'}>
                      {checked === it.id &&
                        (value === null
                          ? t(
                              'Write a number, for example 1200 or 1.2k.',
                              'Number likho, jaise 1200 ya 1.2k.',
                            )
                          : ok
                            ? `${t('✓ Close enough.', '✓ Kaafi paas.')} ${s.how[locale]}`
                            : value < s.answer
                              ? t(
                                  '× Too small. Write the steps down.',
                                  '× Kam hai. Steps likh kar dekho.',
                                )
                              : t(
                                  '× Too big. Write the steps down.',
                                  '× Zyada hai. Steps likh kar dekho.',
                                ))}
                    </p>
                  </div>
                )
              })}
              <button type="submit">{t('Check my numbers', 'Mere numbers check karo')}</button>
            </form>
          </section>
        </div>
        <div className="stack">
          <section className="card">
            <h2>{t('3. Design', '3. Design')}</h2>
            <label>
              {it.design[locale]}
              <textarea
                rows={9}
                maxLength={5000}
                value={r.design}
                onChange={(e) => set({ design: e.target.value })}
              />
            </label>
            <h2 className="next">{t('4. Something breaks', '4. Kuch tootta hai')}</h2>
            <label>
              {it.fault[locale]}
              <textarea
                rows={6}
                maxLength={3000}
                value={r.fault}
                onChange={(e) => set({ fault: e.target.value })}
              />
            </label>
          </section>
          <section className="card">
            <h2>{t('5. Review yourself', '5. Khud review karo')}</h2>
            {r.shown ? (
              <>
                <p>
                  {t(
                    'Read your text again. Tick only what is really in it.',
                    'Apna likha phir padho. Sirf wahi tick karo jo sach mein likha hai.',
                  )}
                </p>
                {it.strong.map((s, i) => (
                  <label key={s.en} className="check">
                    <input
                      type="checkbox"
                      checked={r.review.includes(i)}
                      onChange={(e) =>
                        set({
                          review: e.target.checked
                            ? [...r.review, i]
                            : r.review.filter((x) => x !== i),
                        })
                      }
                    />
                    <span>{s[locale]}</span>
                  </label>
                ))}
                <p role="status">
                  {t(
                    `${r.review.length} of ${it.strong.length} covered. Pick one that is missing and add it to your text.`,
                    `${it.strong.length} mein se ${r.review.length} likhe hain. Ek chhoota hua chuno aur apne jawab mein jodo.`,
                  )}
                </p>
              </>
            ) : (
              <>
                <p className="quiet">
                  {ready
                    ? t('Ready to compare?', 'Compare karne ke liye taiyaar?')
                    : t(
                        'Write steps 3 and 4 first, a few sentences each. Seeing the list too early spoils the practice.',
                        'Pehle step 3 aur 4 likho, kuch lines har ek mein. List pehle dekh li toh practice bekaar.',
                      )}
                </p>
                <button
                  type="button"
                  className="primary"
                  disabled={!ready}
                  onClick={() => set({ shown: true })}
                >
                  {t('Show what a strong answer covers', 'Dikhao achhe jawab mein kya hota hai')}
                </button>
              </>
            )}
            <p className="quiet">
              {t(
                'This part is for you. It earns no stars.',
                'Ye hissa tumhare liye hai. Iske stars nahi milte.',
              )}
            </p>
          </section>
        </div>
      </div>
    </div>
  )
}
