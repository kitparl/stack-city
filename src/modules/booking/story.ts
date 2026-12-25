// Turns one recorded booking step into plain words and a stage picture. It never changes the record.
import type { StandModel, Tone } from '../../world/city3d/stand'
import type { Schedule, Step, initial } from './model'

type Say = (en: string, hi: string) => string

/** One sentence on why this step went the way it did. */
export function explainStep(step: Step, durable: boolean, t: Say): string {
  const { event, seat, id } = step
  const fan = step.fan ?? ''
  switch (event) {
    case 'read':
      return t(
        `${fan} sees B12 free. Looking at a seat does not hold it.`,
        `${fan} ko B12 khaali dikhi. Sirf dekhne se seat pakki nahi hoti.`,
      )
    case 'pending':
      return t(
        `The app asks again before the first answer is ready. The key is the same, so the server knows it is ${fan}'s same request and makes the repeat wait.`,
        `Pehla jawab aane se pehle app ne dobara poocha. Key wahi hai, isliye server samajh gaya ki ye ${fan} ki wahi request hai. Use rukne ko kaha.`,
      )
    case 'unprotected':
      return t(
        `The app asks again before the first answer is ready. The server keeps no record of keys, so it treats the repeat as a new request.`,
        `Pehla jawab aane se pehle app ne dobara poocha. Server keys yaad nahi rakhta, isliye ise nayi request maan raha hai.`,
      )
    case 'won':
      return seat === 'C03'
        ? t(
            `The old key came back with a new seat. The server had nothing saved to compare, so ${fan} now holds two bookings.`,
            `Purani key nayi seat ke saath aayi. Milane ke liye kuch save nahi tha, isliye ${fan} ke paas ab do bookings hain.`,
          )
        : t(
            `B12 was still free. ${fan} gets the seat, and confirmation ${id} goes into the ledger.`,
            `B12 ab bhi khaali thi. Seat ${fan} ko mili aur confirmation ${id} ledger mein likhi gayi.`,
          )
    case 'taken':
      return step.seats[seat] === fan
        ? t(
            `${fan} already owns ${seat}, but the server has no saved result for this request. The repeat gets a wrong "no".`,
            `${seat} pehle se ${fan} ki hai, par is request ka result save nahi hai. Isliye retry ko galat "na" mila.`,
          )
        : t(
            `${seat} already has an owner. ${fan} gets a clear no and nothing is written.`,
            `${seat} kisi aur ki ho chuki hai. ${fan} ko saaf mana kiya aur kuch nahi likha.`,
          )
    case 'duplicate':
      return t(
        `${fan} acted on the earlier look that said "free". The owner changed, but the older confirmation is still in the ledger. ${step.effects.length} confirmations now exist for one seat.`,
        `${fan} ki write ne purani "khaali" wali read par bharosa kiya. Owner badal gaya, par purani confirmation ledger mein hi hai. Ek seat ki ab ${step.effects.length} confirmations hain.`,
      )
    case 'lost':
      return t(
        `The booking is saved, but the reply never reaches ${fan}. From the phone it looks like nothing happened.`,
        `Booking save ho gayi, par jawab ${fan} tak nahi pahuncha. Phone par lagta hai ki kuch hua hi nahi.`,
      )
    case 'restart':
      return durable && step.stored.length
        ? t(
            'Results saved with the booking are still there.',
            'Booking ke saath save kiye hue results ab bhi hain.',
          )
        : t(
            'Bookings are safe, but no saved result is left for a repeat to find.',
            'Bookings safe hain, par retry ke liye koi saved result nahi bacha.',
          )
    case 'replay':
      return t(
        `The server found the saved result before looking at the seat. The repeat gets the original ${id}.`,
        `Server ne seat dekhne se pehle saved result dhoondh liya. Retry ko pehli wali ${id} hi mili.`,
      )
    case 'conflict':
      return t(
        'Same key, different seat. The saved request was for B12, so the server refuses instead of guessing.',
        'Key wahi, seat alag. Saved request B12 ki thi, isliye server ne andaza lagane ke bajaye mana kar diya.',
      )
    case 'delivery':
      return !id
        ? t(
            `The story ends and ${fan} still has no answer.`,
            `Kahani khatam, ${fan} ko jawab nahi mila.`,
          )
        : id === 'taken'
          ? t(`The last answer ${fan} received was "no".`, `${fan} ko aakhri jawab "na" mila.`)
          : t(
              `${fan} ends up holding confirmation ${id}.`,
              `Aakhir mein ${fan} ke paas confirmation ${id} hai.`,
            )
  }
}

const settled = ['won', 'taken', 'duplicate', 'replay', 'conflict']
const FANS = ['Asha', 'Kabir'] as const
const toneOf = (fan: string): Tone => (fan === 'Asha' ? 'asha' : 'kabir')

export type FanView = {
  fan: (typeof FANS)[number]
  /** The earlier look is still all this fan knows. */
  sees: boolean
  lost: boolean
  reply: string | null
}
export function fansAt(steps: readonly Step[]): FanView[] {
  const now = steps.at(-1)
  return FANS.map((fan) => {
    const own = steps.filter((step) => step.fan === fan)
    const reply = now?.replies[fan] ?? null
    return {
      fan,
      sees: own.length > 0 && !own.some((step) => settled.includes(step.event)),
      lost: !reply && own.some((step) => step.event === 'lost'),
      reply,
    }
  })
}

export function stageFor(
  steps: readonly Step[],
  state: ReturnType<typeof initial>,
  plan: Schedule,
  board: Pick<StandModel, 'score' | 'outOf' | 'won'>,
): StandModel {
  const step = steps.at(-1)
  const seats = plan.conflict ? (['B12', 'C03'] as const) : (['B12'] as const)
  const event = step?.event
  return {
    seats: seats.map((key) => {
      const count = state.effects.filter((effect) => effect.seat === key).length
      const owner = state.seats[key]
      const extra = count > 1 || (key === 'C03' && count > 0)
      return { key, tone: extra ? 'wrong' : owner ? toneOf(owner) : 'idle' }
    }),
    fans: fansAt(steps).map((view) => ({
      key: view.fan,
      tone: view.fan === 'Asha' ? 'asha' : 'kabir',
      sees: view.sees,
      active: step?.fan === view.fan,
      card: view.reply === 'taken' ? '×' : (view.reply ?? (view.lost ? '?' : null)),
    })),
    slips: state.effects.map((effect, i) => ({
      text: effect.id,
      sub: `${effect.fan} · ${effect.seat}`,
      tone: i ? 'wrong' : toneOf(effect.fan),
    })),
    flight:
      step?.fan && event !== 'lost'
        ? {
            fan: FANS.indexOf(step.fan),
            back:
              event === 'taken' ||
              event === 'replay' ||
              event === 'conflict' ||
              event === 'delivery',
            tone: event === 'taken' || event === 'conflict' ? 'wrong' : toneOf(step.fan),
          }
        : null,
    dark: event === 'restart',
    ...board,
  }
}
