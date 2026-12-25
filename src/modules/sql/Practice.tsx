import { useEffect, useRef, useState } from 'react'
import type { Locale } from '../../platform/locale'
import type { Answer, Dataset } from './data'
import { submit } from './client'

const lesson = `WITH notices(id, active) AS (
  VALUES (3, 1), (2, NULL), (1, 1)
), visits(notice_id) AS (VALUES (3))
SELECT id FROM notices
WHERE active = 1
ORDER BY id;`
export function Practice({
  locale,
  dataset,
  back,
}: {
  locale: Locale
  dataset: Dataset
  back: () => void
}) {
  const t = (en: string, hi: string) => (locale === 'en' ? en : hi)
  const [draft, edit] = useState(lesson)
  const [answer, show] = useState<Answer | null>(null)
  const [busy, setBusy] = useState(false)
  const ref = useRef<AbortController | null>(null)
  useEffect(() => () => ref.current?.abort(), [])
  const run = async () => {
    const c = new AbortController()
    ref.current = c
    setBusy(true)
    const result = await submit(draft, [dataset], c.signal)
    if (!c.signal.aborted) {
      show(result)
      setBusy(false)
    }
  }
  return (
    <div className="callout">
      <p>
        {t(
          'Try filtering these three platform notices. First run the example. Then replace active = 1 with active IS NULL. Which ID appears?',
          'Teen platform notices par filter lagao. Pehle example chalao. Phir active = 1 ki jagah active IS NULL likho. Kaunsa ID aaya?',
        )}
      </p>
      <label>
        {t('Practice SQL · ungraded', 'SQL practice · bina score')}
        <textarea
          rows={7}
          spellCheck={false}
          maxLength={8192}
          value={draft}
          readOnly={busy}
          onChange={(e) => {
            edit(e.target.value)
            show(null)
          }}
        />
      </label>
      <div className="actions">
        <button type="button" disabled={busy || !draft.trim()} onClick={() => void run()}>
          {t('Run example', 'Example chalao')}
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => {
            edit(lesson)
            show(null)
          }}
        >
          {t('Start over', 'Phir se')}
        </button>
        <button type="button" onClick={back}>
          {t('Return to my draft', 'Draft par lauto')}
        </button>
      </div>
      <p role="status">
        {busy
          ? t('Running…', 'Chal raha hai…')
          : answer?.ok
            ? JSON.stringify(answer.tables[0]?.rows)
            : answer &&
              t('Check the SQLite syntax or limits.', 'SQLite syntax ya limits dekho.')}{' '}
        {!answer?.ok && answer?.error.detail}
      </p>
      <p>
        {t(
          'NULL means unknown. Only notice 3 has a visit. For active notices with a visit, add this condition before ORDER BY.',
          'NULL matlab pata nahi. Sirf notice 3 ko visit mila. Visit wale active notices ke liye ORDER BY se pehle ye shart lagao.',
        )}
      </p>
      <pre className="sample-code">
        AND EXISTS (SELECT 1 FROM visits WHERE notice_id = notices.id)
      </pre>
    </div>
  )
}
