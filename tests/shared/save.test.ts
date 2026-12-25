import { describe, expect, it } from 'vitest'
import { createSaveStore, makeSave, type Preferences, parseSave } from '../../src/platform/save'

const KEY = 'stack-city/save'
const preferences: Preferences = { locale: 'hi-Latn', still: true, view: 'map', quality: 'low' }

function memory(start: Record<string, string> = {}) {
  const data = new Map(Object.entries(start))
  return {
    data,
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
    removeItem: (key: string) => void data.delete(key),
  }
}

describe('save file', () => {
  it('round-trips preferences and keeps packs this build does not know', () => {
    const save = makeSave(preferences, { 'ZZ-99': { future: ['data'] } })
    expect(parseSave(JSON.stringify(save))).toEqual({ ok: true, save })
  })

  it.each([
    ['broken JSON', '{'],
    ['another file', '{"hello":1}'],
    ['a missing version', '{"format":"stack-city-save"}'],
    ['an oversized file', ' '.repeat(500_001)],
  ])('rejects %s', (_, text) => {
    expect(parseSave(text)).toEqual({ ok: false, reason: 'damaged' })
  })

  it('names a newer version', () => {
    const text = JSON.stringify({ format: 'stack-city-save', version: 2 })
    expect(parseSave(text)).toEqual({ ok: false, reason: 'newer' })
  })
})

describe('save store', () => {
  it('starts empty and loads what it wrote', () => {
    const box = memory()
    const store = createSaveStore(() => box)
    expect(store.load()).toEqual({ save: null, problem: null })
    const save = makeSave(preferences, {})
    expect(store.write(save)).toBe(true)
    expect(createSaveStore(() => box).load()).toEqual({ save, problem: null })
  })

  it('sets a damaged file aside before anything replaces it', () => {
    const box = memory({ [KEY]: '{broken' })
    const store = createSaveStore(() => box)
    expect(store.load()).toEqual({ save: null, problem: 'damaged' })
    store.write(makeSave(preferences, {}))
    expect(box.data.get(`${KEY}/damaged`)).toBe('{broken')
  })

  it('never writes over a file from a newer build', () => {
    const text = JSON.stringify({ format: 'stack-city-save', version: 9 })
    const box = memory({ [KEY]: text })
    const store = createSaveStore(() => box)
    expect(store.load().problem).toBe('newer')
    expect(store.write(makeSave(preferences, {}))).toBe(false)
    expect(store.reset()).toBe(false)
    expect(box.data.get(KEY)).toBe(text)
  })

  it('keeps the replaced and the reset copy for restoring', () => {
    const box = memory()
    const first = makeSave(preferences, { a: 1 })
    const second = makeSave(preferences, { a: 2 })
    const live = createSaveStore(() => box)
    expect(live.previous()).toBeNull()
    live.write(first)
    live.replace(second)
    expect(live.previous()).toEqual(first)
    live.reset()
    expect(live.previous()).toEqual(second)
    expect(live.load().save).toBeNull()
  })

  it('reports blocked and full storage instead of throwing', () => {
    const denied = createSaveStore(() => {
      throw new Error('denied')
    })
    expect(denied.load()).toEqual({ save: null, problem: 'blocked' })
    expect(denied.write(makeSave(preferences, {}))).toBe(false)
    const full = createSaveStore(() => ({
      ...memory(),
      setItem: () => {
        throw new Error('quota')
      },
    }))
    expect(full.write(makeSave(preferences, {}))).toBe(false)
  })
})
