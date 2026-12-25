import type { Copy } from '../../../content/ui/messages'

export type Guess = keyof Copy['prediction']['options']

export function MissionPanel({
  copy,
  guess,
  onGuess,
  hints,
  onHints,
}: {
  copy: Copy
  guess: Guess | null
  onGuess: (guess: Guess) => void
  hints: number
  onHints: (shown: number) => void
}) {
  return (
    <>
      <p className="story">{copy.briefing.story}</p>
      <section>
        <h3>{copy.briefing.goalHeading}</h3>
        <ul>
          {copy.briefing.goals.map((goal) => (
            <li key={goal}>{goal}</li>
          ))}
        </ul>
        <p className="quiet">{copy.traffic.total}</p>
      </section>
      <section>
        <h3>{copy.prediction.heading}</h3>
        <fieldset className="choices">
          <legend>{copy.prediction.question}</legend>
          {(Object.keys(copy.prediction.options) as Guess[]).map((id) => (
            <button key={id} type="button" aria-pressed={guess === id} onClick={() => onGuess(id)}>
              {copy.prediction.options[id]}
            </button>
          ))}
        </fieldset>
        {guess && <p className="quiet">{copy.prediction.saved(copy.prediction.options[guess])}</p>}
      </section>
      <section>
        <h3>{copy.hints.heading}</h3>
        <ol aria-live="polite">
          {copy.hints.list.slice(0, hints).map((hint) => (
            <li key={hint}>{hint}</li>
          ))}
        </ol>
        {hints < copy.hints.list.length && (
          <button type="button" onClick={() => onHints(hints + 1)}>
            {hints ? copy.hints.more : copy.hints.next}
          </button>
        )}
      </section>
    </>
  )
}
