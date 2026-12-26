import { type ReactNode, useId } from 'react'
import { Options } from '../../campaign/parts'
import type { Locale } from '../../platform/locale'
import { type Control, offered, type Settings, say, type Text, visible } from './model'

type FieldProps = {
  control: Control
  value: unknown
  locale: Locale
  twist: boolean
  disabled: boolean
  onChange: (value: unknown) => void
  onRun: () => void
}

function Order({
  control,
  value,
  locale,
  twist,
  disabled,
  onChange,
}: FieldProps & { control: Extract<Control, { kind: 'order' }> }) {
  const ids = value as string[]
  const t = (en: string, hi: string) => (locale === 'en' ? en : hi)
  const names = new Map(offered(control.items, twist).map((i) => [i.id, i]))
  const move = (from: number, to: number) => {
    const next = ids.slice()
    const [taken] = next.splice(from, 1)
    if (taken) next.splice(to, 0, taken)
    onChange(next)
  }
  return (
    <ol className="sequence">
      {Array.from(ids.entries()).map(([i, id]) => {
        const item = names.get(id)
        const name = say(item?.name ?? id, locale)
        return (
          <li key={id}>
            <span>
              <strong>{name}</strong>
              {item?.about && <small>{say(item.about, locale)}</small>}
            </span>
            <button
              type="button"
              disabled={disabled || i === 0}
              aria-label={t(`Move ${name} up`, `${name} ko upar karo`)}
              onClick={() => move(i, i - 1)}
            >
              ↑
            </button>
            <button
              type="button"
              disabled={disabled || i === ids.length - 1}
              aria-label={t(`Move ${name} down`, `${name} ko neeche karo`)}
              onClick={() => move(i, i + 1)}
            >
              ↓
            </button>
          </li>
        )
      })}
    </ol>
  )
}

export const togglePick = (list: string[], id: string, max: number) =>
  list.includes(id) ? list.filter((x) => x !== id) : list.length < max ? [...list, id] : list

function Pick({
  control,
  value,
  locale,
  twist,
  disabled,
  onChange,
}: FieldProps & { control: Extract<Control, { kind: 'pick' }> }) {
  const ids = value as string[]
  return (
    <div className="picks">
      {offered(control.items, twist).map((item) => {
        const place = ids.indexOf(item.id)
        return (
          <button
            key={item.id}
            type="button"
            disabled={disabled}
            aria-pressed={place >= 0}
            onClick={() => onChange(togglePick(ids, item.id, control.max))}
          >
            {place >= 0 && <b>{place + 1}.</b>} {say(item.name, locale)}
            {item.about && <small>{say(item.about, locale)}</small>}
          </button>
        )
      })}
      {ids.length > 0 && (
        <button type="button" className="plain" disabled={disabled} onClick={() => onChange([])}>
          {locale === 'en' ? 'Clear' : 'Saaf karo'}
        </button>
      )}
    </div>
  )
}

function Assign({
  control,
  value,
  locale,
  twist,
  disabled,
  onChange,
}: FieldProps & { control: Extract<Control, { kind: 'assign' }> }) {
  const given = value as Record<string, string>
  const bins = offered(control.bins, twist)
  // Long choices get a line of their own, so two of them never look alike when cut short.
  const longest = Math.max(...bins.map((bin) => say(bin.name, locale).length))
  return (
    <ul className="assign" data-names={longest > 22 ? 'long' : longest > 13 ? 'medium' : 'short'}>
      {offered(control.items, twist).map((item) => (
        <li key={item.id}>
          <label>
            <span>
              <strong>{say(item.name, locale)}</strong>
              {item.about && <small>{say(item.about, locale)}</small>}
            </span>
            <select
              value={given[item.id]}
              disabled={disabled}
              onChange={(e) => onChange({ ...given, [item.id]: e.target.value })}
            >
              {bins.map((bin) => (
                <option key={bin.id} value={bin.id}>
                  {say(bin.name, locale)}
                </option>
              ))}
            </select>
          </label>
        </li>
      ))}
    </ul>
  )
}

function Query({ control, value, locale, disabled, onChange, onRun }: FieldProps) {
  const text = value as string
  return (
    <div className="code-area">
      <pre aria-hidden="true">
        {text
          .split('\n')
          .map((_, i) => i + 1)
          .join('\n')}
      </pre>
      <textarea
        aria-label={say(control.label, locale)}
        spellCheck={false}
        autoCapitalize="off"
        autoCorrect="off"
        wrap="off"
        maxLength={4000}
        readOnly={disabled}
        value={text}
        onChange={(e) => onChange(e.target.value)}
        onScroll={(e) => {
          const line = e.currentTarget.previousElementSibling
          if (line) line.scrollTop = e.currentTarget.scrollTop
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
            e.preventDefault()
            onRun()
          }
        }}
      />
    </div>
  )
}

function Field(props: FieldProps) {
  const { control, value, locale, twist, disabled, onChange } = props
  const id = useId()
  const help = control.help && <p className="quiet">{say(control.help, locale)}</p>
  const group = (body: ReactNode) => (
    <fieldset className="field" disabled={disabled}>
      <legend>{say(control.label, locale)}</legend>
      {help}
      {body}
    </fieldset>
  )
  switch (control.kind) {
    case 'choice':
      return (
        <Options
          legend={say(control.label, locale)}
          value={value as string}
          options={offered(control.options, twist).map((o) => ({
            id: o.id,
            name: say(o.name, locale),
            about: say(o.about ?? '', locale),
          }))}
          onPick={(next) => !disabled && onChange(next)}
        />
      )
    case 'number': {
      const n = value as number
      const step = (by: number) => onChange(Number((n + by * control.step).toFixed(6)))
      const unit: Text = control.unit ?? ''
      return (
        <div className="field dial">
          <label htmlFor={id}>{say(control.label, locale)}</label>
          <output htmlFor={id}>
            {n} {say(unit, locale)}
          </output>
          <div>
            <button
              type="button"
              aria-label={`${say(control.label, locale)} −`}
              disabled={disabled || n <= control.min}
              onClick={() => step(-1)}
            >
              −
            </button>
            <input
              id={id}
              type="range"
              min={control.min}
              max={control.max}
              step={control.step}
              value={n}
              disabled={disabled}
              onChange={(e) => onChange(Number(e.target.value))}
            />
            <button
              type="button"
              aria-label={`${say(control.label, locale)} +`}
              disabled={disabled || n >= control.max}
              onClick={() => step(1)}
            >
              +
            </button>
          </div>
          {help}
        </div>
      )
    }
    case 'toggle':
      return (
        <label className="check switch">
          <input
            type="checkbox"
            checked={value as boolean}
            disabled={disabled}
            onChange={(e) => onChange(e.target.checked)}
          />
          <span>
            <strong>{say(control.label, locale)}</strong>
            {control.help && <small>{say(control.help, locale)}</small>}
          </span>
        </label>
      )
    case 'order':
      return group(<Order {...props} control={control} />)
    case 'pick':
      return group(<Pick {...props} control={control} />)
    case 'assign':
      return group(<Assign {...props} control={control} />)
    case 'sql':
      return group(<Query {...props} />)
  }
}

export function Controls({
  controls,
  settings,
  locale,
  twist,
  disabled,
  onChange,
  onRun,
}: {
  controls: Record<string, Control>
  settings: Settings
  locale: Locale
  twist: boolean
  disabled: boolean
  onChange: (key: string, value: unknown) => void
  onRun: () => void
}) {
  return (
    <div className="controls">
      {Object.entries(controls)
        .filter(([, control]) => visible(control, twist))
        .map(([key, control]) => (
          <Field
            key={key}
            control={control}
            value={settings[key]}
            locale={locale}
            twist={twist}
            disabled={disabled}
            onChange={(value) => onChange(key, value)}
            onRun={onRun}
          />
        ))}
    </div>
  )
}
