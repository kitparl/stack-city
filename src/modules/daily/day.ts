// Calendar days, apart from the puzzles so the map can use them without loading any.
const DAY = 86_400_000
export const dayNumber = (date: string) => Math.round(Date.parse(`${date}T00:00:00Z`) / DAY)
/** The calendar day where the player is. */
export const today = (now = new Date()) =>
  `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
export const daysBefore = (date: string, days: number) =>
  new Date((dayNumber(date) - days) * DAY).toISOString().slice(0, 10)
