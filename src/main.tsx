import type { ComponentType } from 'react'
import { createRoot } from 'react-dom/client'
import type { WorkbenchProps } from './core/tr01/contract'
import { fixtures, mockRun } from './core/tr01/fixtures'

// U1 supplies this module in its own checkout. The lead owns the adapter swap at I1.
const modules = import.meta.glob<{ Workbench: ComponentType<WorkbenchProps> }>(
  './ui/index.tsx', { eager: true },
)
const Workbench = modules['./ui/index.tsx']?.Workbench
const root = document.getElementById('root')
if (!root) throw new Error('Missing Stack City mount point')
createRoot(root).render(
  Workbench ? <Workbench runScenario={mockRun} /> :
    <p>Stack City · TR-01 · {fixtures.length} simulated fixtures. No live simulation.</p>,
)
