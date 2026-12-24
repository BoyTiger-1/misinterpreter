import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource/bricolage-grotesque/latin-800.css'
import '@fontsource/schibsted-grotesk/latin-400.css'
import '@fontsource/schibsted-grotesk/latin-700.css'
import '@fontsource/jetbrains-mono/latin-600.css'
import '@fontsource/kalam/latin-700.css'
import '@fontsource/caveat/latin-700.css'
import '@fontsource/patrick-hand/latin-400.css'
import '@fontsource/gaegu/latin-700.css'
import '@fontsource/reenie-beanie/latin-400.css'
import '@fontsource/covered-by-your-grace/latin-400.css'
import './index.css'
import App from './App'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
