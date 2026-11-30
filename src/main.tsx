import '@fontsource-variable/manrope'
import '@fontsource-variable/newsreader'
import '@fontsource-variable/jetbrains-mono'

import 'chessground/assets/chessground.base.css'
import 'chessground/assets/chessground.cburnett.css'

import './styles/tokens.css'
import './styles/base.css'
import './styles/app.css'

import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App'
import ErrorBoundary from './components/ErrorBoundary'
import { initStorage } from './db/db'

void initStorage()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </ErrorBoundary>
  </StrictMode>,
)
