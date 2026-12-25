import WebGL from 'three/addons/capabilities/WebGL.js'
import { expect, it, vi } from 'vitest'
import { previewMessages } from '../../src/core/tr01/messages'
import { isLocale, locales } from '../../src/platform/locale'
import { loadThree } from '../../src/platform/three'

it('recognizes supported locale IDs and keeps the same nonempty messages for each', () => {
  for (const locale of locales) {
    expect(isLocale(locale)).toBe(true)
    const messages = previewMessages[locale]
    expect(Object.keys(messages).sort()).toEqual(Object.keys(previewMessages.en).sort())
    for (const value of Object.values(messages)) {
      if (typeof value === 'string') expect(value.trim()).not.toBe('')
    }
    expect(messages.notice(1)).toContain('1 ')
    expect(messages.notice(7)).toContain('7 ')
  }
  for (const invalid of [null, {}, 'hi', 'fr', 'constructor']) expect(isLocale(invalid)).toBe(false)
  expect(previewMessages.en.notice(1)).toContain('1 simulated fixture.')
  expect(previewMessages['hi-Latn'].notice(1)).toContain('1 simulated sample hai.')
})

it('leaves the HTML path available when WebGL2 is absent', async () => {
  expect(await loadThree()).toBeNull()
})

it('loads real Three.js constructors after a positive capability probe without starting a renderer', async () => {
  const probe = vi.spyOn(WebGL, 'isWebGL2Available').mockReturnValue(true)
  try {
    const three = await loadThree()
    if (!three) throw new Error('Three.js did not load')
    expect(new three.Scene().isScene).toBe(true)
    expect(new three.OrthographicCamera().isOrthographicCamera).toBe(true)
    expect(three.WebGLRenderer).toBeTypeOf('function')
  } finally {
    probe.mockRestore()
  }
})
