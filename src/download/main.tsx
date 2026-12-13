import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '../index.css'
import { registerServiceWorker } from '../pwa/pwa'

registerServiceWorker()
import { DownloadPage } from './DownloadPage'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <DownloadPage />
  </StrictMode>,
)
