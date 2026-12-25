import './platform/validation'
import { createRoot } from 'react-dom/client'
import { Campaign } from './campaign/App'
import { campaignStore } from './campaign/profile'
import { catalog } from './campaign/ticket'

const root = document.getElementById('root')
if (!root) throw new Error('Missing Stack City mount point')
createRoot(root).render(<Campaign registry={catalog} store={campaignStore(catalog)} />)
