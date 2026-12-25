/** Figures keep one format in both languages. */
export const num = (value: number) => value.toLocaleString('en-US')

export const signed = (value: number) =>
  value === 0 ? '0' : value > 0 ? `+${num(value)}` : `−${num(-value)}`
