import WebGL from 'three/addons/capabilities/WebGL.js'
import { expect, it, vi } from 'vitest'
import { previewMessages } from '../../src/core/tr01/messages'
import { isLocale, locales } from '../../src/platform/locale'
import { load3D, supports3D } from '../../src/platform/three'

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

it('never downloads a renderer when WebGL2 is absent', async () => {
  const load = vi.fn(async () => 'renderer')
  expect(supports3D()).toBe(false)
  expect(await load3D(load)).toBeNull()
  expect(load).not.toHaveBeenCalled()
})

it('loads the real city module after a positive probe without starting a renderer', async () => {
  const probe = vi.spyOn(WebGL, 'isWebGL2Available').mockReturnValue(true)
  try {
    const city = await load3D(() => import('../../src/world/city3d/city'))
    expect(city?.mountCity).toBeTypeOf('function')
  } finally {
    probe.mockRestore()
  }
})

it('passes a failed download on so the caller can offer the map', async () => {
  const probe = vi.spyOn(WebGL, 'isWebGL2Available').mockReturnValue(true)
  try {
    await expect(load3D(() => Promise.reject(new Error('offline')))).rejects.toThrow('offline')
  } finally {
    probe.mockRestore()
  }
})
