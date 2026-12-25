import { useEffect, useRef, useState } from 'react'
import type { Copy } from '../../../content/ui/messages'
import { costOf, RULES, type RunSpec, specSchema, type Upgrade } from '../../core/tr01/contract'
import { previewMessages } from '../../core/tr01/messages'
import type { Locale } from '../../platform/locale'
import { canEdit, isLocked, type Session, type SessionAction } from '../session'
import { ToolIcon } from './ToolIcon'

const TOOLS: Upgrade[] = ['api', 'cache', 'database']

type DesignError = Extract<keyof (typeof previewMessages)['en'], `design.${string}`>
type Cache = { event: boolean; live: boolean; unsafe: boolean }

function proposal(design: RunSpec, tool: Upgrade, cache: Cache): RunSpec {
  const next = { ...design, upgrades: [...design.upgrades, tool] }
  if (tool !== 'cache') return next
  return {
    ...next,
    preview: cache.live && cache.unsafe,
    routes: {
      event: cache.event ? 'cache' : 'database',
      live: cache.live ? 'cache' : 'database',
    },
  }
}

function without(design: RunSpec, tool: Upgrade): RunSpec {
  const next = { ...design, upgrades: design.upgrades.filter((item) => item !== tool) }
  if (tool !== 'cache') return next
  return { ...next, preview: false, routes: { event: 'database', live: 'database' } }
}

function Placement({
  copy,
  locale,
  design,
  tool,
  onConfirm,
  onCancel,
}: {
  copy: Copy
  locale: Locale
  design: RunSpec
  tool: Upgrade
  onConfirm: (spec: RunSpec) => void
  onCancel: () => void
}) {
  const [cache, setCache] = useState<Cache>({ event: true, live: false, unsafe: false })
  const spec = proposal(design, tool, cache)
  const checked = specSchema.safeParse(spec)
  const code = checked.success ? null : checked.error.issues[0]?.message
  const reason = code?.startsWith('design.') ? previewMessages[locale][code as DesignError] : null
  const primary = useRef<HTMLButtonElement>(null)
  const secondary = useRef<HTMLButtonElement>(null)
  // Focus once on open; later option changes must not steal it.
  useEffect(() => {
    const button = primary.current?.disabled ? secondary.current : primary.current
    button?.focus()
  }, [])

  const option = (key: keyof Cache, label: string) => (
    <label>
      <input
        type="checkbox"
        aria-label={label}
        checked={cache[key]}
        onChange={(event) => setCache({ ...cache, [key]: event.target.checked })}
      />
      {label}
    </label>
  )

  return (
    <div
      className="placement"
      role="dialog"
      aria-label={copy.place.heading(copy.tools[tool].target)}
      onKeyDown={(event) => event.key === 'Escape' && onCancel()}
    >
      <h3>{copy.tools[tool].name}</h3>
      <p>{copy.tools[tool].effect}</p>
      <p className="quiet">
        {copy.place.targets}: {copy.tools[tool].target}
      </p>
      <p className="quiet">
        {copy.place.cost(RULES.costs[tool], Math.max(0, RULES.budget - costOf(spec.upgrades)))}
      </p>
      {tool === 'cache' && (
        <div className="routes">
          {option('event', copy.place.eventRoute)}
          {option('live', copy.place.liveRoute)}
          {cache.live && option('unsafe', copy.place.unsafe)}
        </div>
      )}
      {reason && (
        <p className="reason" id="placement-reason">
          {reason}
        </p>
      )}
      <div className="actions">
        <button
          type="button"
          className="primary"
          ref={primary}
          disabled={!checked.success}
          aria-describedby={reason ? 'placement-reason' : undefined}
          onClick={() => onConfirm(spec)}
        >
          {copy.place.confirm}
        </button>
        <button type="button" ref={secondary} onClick={onCancel}>
          {copy.place.cancel}
        </button>
      </div>
    </div>
  )
}

export function BuildTray({
  copy,
  locale,
  session,
  dispatch,
  placing,
  onPlacing,
  onRun,
}: {
  copy: Copy
  locale: Locale
  session: Session
  dispatch: (action: SessionAction) => void
  placing: Upgrade | null
  onPlacing: (tool: Upgrade | null) => void
  onRun: () => void
}) {
  const { design } = session
  const editable = canEdit(session)
  const buttons = useRef<Partial<Record<Upgrade, HTMLButtonElement | null>>>({})
  const close = (tool: Upgrade) => {
    onPlacing(null)
    buttons.current[tool]?.focus()
  }
  const locked = !session.playing && isLocked(session)

  return (
    <div className="tray" data-region="tray" tabIndex={-1}>
      {placing && editable && (
        <Placement
          key={placing}
          copy={copy}
          locale={locale}
          design={design}
          tool={placing}
          onConfirm={(spec) => {
            dispatch({ type: 'configure', spec })
            close(placing)
          }}
          onCancel={() => close(placing)}
        />
      )}
      <fieldset className="tools">
        <legend className="sr-only">{copy.tools.heading}</legend>
        {TOOLS.map((tool) => {
          const installed = design.upgrades.includes(tool)
          return (
            <button
              key={tool}
              type="button"
              className="tool"
              data-tool={tool}
              data-installed={installed || undefined}
              disabled={!editable}
              ref={(node) => {
                buttons.current[tool] = node
              }}
              onClick={() => {
                if (installed) {
                  dispatch({ type: 'configure', spec: without(design, tool) })
                  onPlacing(null)
                } else onPlacing(placing === tool ? null : tool)
              }}
            >
              <ToolIcon tool={tool} />
              <span>{installed ? copy.tools[tool].installed : copy.tools[tool].name}</span>
              <small>{copy.tools.credits(RULES.costs[tool])}</small>
            </button>
          )
        })}
      </fieldset>

      <fieldset className="segmented traffic">
        <legend>{copy.traffic.heading}</legend>
        {(['normal', 'changed'] as const).map((mix) => (
          <button
            key={mix}
            type="button"
            disabled={!editable}
            aria-pressed={design.mix === mix}
            onClick={() => dispatch({ type: 'configure', spec: { ...design, mix } })}
          >
            {copy.traffic[mix]}
          </button>
        ))}
        <p className="quiet">
          {copy.traffic.detail(RULES.mixes[design.mix].event, RULES.mixes[design.mix].live)}
        </p>
      </fieldset>

      <div className="commit">
        <div className="history">
          <button
            type="button"
            disabled={!editable || !session.past.length}
            onClick={() => dispatch({ type: 'undo' })}
          >
            {copy.run.undo}
          </button>
          <button
            type="button"
            disabled={!editable || !session.future.length}
            onClick={() => dispatch({ type: 'redo' })}
          >
            {copy.run.redo}
          </button>
        </div>
        {/* Stays enabled while playing so keyboard focus does not jump away from it. */}
        <button type="button" className="primary run" onClick={onRun}>
          {copy.run.test}
        </button>
      </div>

      {!editable && (
        <p className="lock">
          {locked ? copy.run.lockedHistory : copy.run.lockedPlaying}
          {locked && (
            <button type="button" onClick={() => dispatch({ type: 'branch' })}>
              {copy.run.branch}
            </button>
          )}
        </p>
      )}
    </div>
  )
}
