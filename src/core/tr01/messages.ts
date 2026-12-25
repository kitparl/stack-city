import type { Localized } from '../../platform/locale'

type PreviewMessages = {
  notice: (count: number) => string
  'fixture.unavailable': string
  'design.duplicate': string
  'design.overBudget': string
  'design.cacheConnection': string
  'design.liveRequiresDatabase': string
}

// UI-specific labels belong to U1. This catalog covers the shared preview and design errors.
export const previewMessages: Localized<PreviewMessages> = {
  en: {
    notice: (count) =>
      `${count} simulated ${count === 1 ? 'fixture' : 'fixtures'}. No live simulation.`,
    'fixture.unavailable': 'No sample for this design. Choose a listed scenario.',
    'design.duplicate': 'Choose each upgrade only once.',
    'design.overBudget': 'Remove an upgrade to stay within budget.',
    'design.cacheConnection': 'Connect the cache to a route or remove it from the design.',
    'design.liveRequiresDatabase': 'Send live seat checks to the database.',
  },
  'hi-Latn': {
    notice: (count) =>
      `${count} simulated ${count === 1 ? 'sample hai' : 'samples hain'}. Live simulation abhi nahi chal raha.`,
    'fixture.unavailable': 'Is design ka sample nahi hai. List se koi scenario chuno.',
    'design.duplicate': 'Har upgrade sirf ek baar chuno.',
    'design.overBudget': 'Budget mein rehne ke liye ek upgrade hatao.',
    'design.cacheConnection': 'Cache ko kisi route se jodo ya design se hatao.',
    'design.liveRequiresDatabase': 'Live seat checks ko database par bhejo.',
  },
}
