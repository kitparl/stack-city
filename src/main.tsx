import type { ComponentType } from 'react'
import { createRoot } from 'react-dom/client'
import type { WorkbenchProps } from './core/tr01/contract'
import { fixtures, mockRun } from './core/tr01/fixtures'
import { previewMessages } from './core/tr01/messages'
import { locales } from './platform/locale'

// U1 supplies this module in its own checkout. The lead owns the adapter swap at I1.
const modules = import.meta.glob<{ Workbench: ComponentType<WorkbenchProps> }>('./ui/index.tsx', {
  eager: true,
})
const Workbench = modules['./ui/index.tsx']?.Workbench
const root = document.getElementById('root')
if (!root) throw new Error('Missing Stack City mount point')
createRoot(root).render(
  Workbench ? (
    <Workbench runScenario={mockRun} />
  ) : (
    <>
      <h1>Stack City · TR-01</h1>
      {locales.map((locale) => (
        <p key={locale} lang={locale}>
          {previewMessages[locale].notice(fixtures.length)}
        </p>
      ))}
    </>
  ),
)
