import { expect, it } from 'vitest'
import { copy } from '../../content/ui/messages'
import { locales } from '../../src/platform/locale'

const shape = (value: unknown, path = ''): string[] => {
  if (typeof value === 'function') return [`${path}()${value.length}`]
  if (typeof value === 'string') {
    expect(value.trim(), path).not.toBe('')
    return [path]
  }
  return Object.entries(value as object).flatMap(([key, child]) => shape(child, `${path}.${key}`))
}

it('has the same nonempty keys and placeholders in both languages', () => {
  for (const locale of locales) expect(shape(copy[locale])).toEqual(shape(copy.en))
})
