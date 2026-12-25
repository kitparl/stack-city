import { createRoot } from 'react-dom/client'
import { runScenario } from './engine'
import { createSaveStore } from './platform/save'
import { Workbench } from './ui'

const root = document.getElementById('root')
if (!root) throw new Error('Missing Stack City mount point')
createRoot(root).render(<Workbench runScenario={runScenario} store={createSaveStore()} />)
