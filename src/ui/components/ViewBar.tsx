import type { ReactNode } from 'react'
import type { Copy } from '../../../content/ui/messages'
import type { QualityChoice, Tier } from '../../world/city3d/quality'

const LEVELS: QualityChoice[] = ['auto', 'low', 'medium', 'high']

const Icon = ({ children }: { children: ReactNode }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" className="icon">
    {children}
  </svg>
)

export function ViewBar({
  copy,
  threeD,
  canUse3D,
  following,
  quality,
  tier,
  onView,
  onQuality,
  onFollow,
  onKey,
}: {
  copy: Copy
  threeD: boolean
  canUse3D: boolean
  following: boolean
  quality: QualityChoice
  tier: Tier | null
  onView: (view: '3d' | 'map') => void
  onQuality: (quality: QualityChoice) => void
  onFollow: () => void
  /** Sends the matching camera key, so buttons and keys can never drift apart. */
  onKey: (key: string) => void
}) {
  const t = copy.view
  const moves = [
    ['0', t.overview, 'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5'],
    ['+', t.closer, 'M12 5v14M5 12h14'],
    ['-', t.farther, 'M5 12h14'],
    ['q', t.left, 'M4 5v5h5M4.6 10a8 8 0 1 1-.4 4'],
    ['e', t.right, 'M20 5v5h-5M19.4 10a8 8 0 1 0 .4 4'],
  ] as const
  return (
    <div className="viewbar">
      {threeD && (
        <fieldset className="segmented camera">
          <legend className="sr-only">{t.camera}</legend>
          {moves.map(([key, label, path]) => (
            <button
              key={key}
              type="button"
              aria-label={label}
              title={label}
              onClick={() => onKey(key)}
            >
              <Icon>
                <path d={path} />
              </Icon>
            </button>
          ))}
          <button
            type="button"
            aria-label={t.follow}
            title={t.follow}
            aria-pressed={following}
            onClick={onFollow}
          >
            <Icon>
              <circle cx="12" cy="12" r="3" />
              <path d="M12 3v4M12 17v4M3 12h4M17 12h4" />
            </Icon>
          </button>
        </fieldset>
      )}
      <fieldset className="segmented">
        <legend className="sr-only">{t.mode}</legend>
        <button
          type="button"
          aria-pressed={threeD}
          disabled={!canUse3D}
          onClick={() => onView('3d')}
        >
          {t.threeD}
        </button>
        <button type="button" aria-pressed={!threeD} onClick={() => onView('map')}>
          {t.map}
        </button>
      </fieldset>
      {threeD ? (
        <details className="options">
          <summary>{t.options}</summary>
          <div>
            <h3>{t.legendHeading}</h3>
            <ul>
              {t.legend.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
            <fieldset className="choices">
              <legend>{t.detail}</legend>
              {LEVELS.map((level) => (
                <button
                  key={level}
                  type="button"
                  aria-pressed={quality === level}
                  onClick={() => onQuality(level)}
                >
                  {t.detailLevel[level]}
                </button>
              ))}
            </fieldset>
            {tier && <p className="quiet">{t.current(t.detailLevel[tier])}</p>}
          </div>
        </details>
      ) : (
        !canUse3D && <p className="quiet unavailable">{t.unavailable}</p>
      )}
    </div>
  )
}
