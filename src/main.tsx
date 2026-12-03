import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import './graphite.css'
import './refinement.css'
import './workspace.css'
import App from './App.tsx'
import { openStorage } from './storage'

const flutterRoute = location.hash.match(/^#\/(login|app(?:\/(?:real|demo))?)$/)?.[1]
if (flutterRoute) {
  history.replaceState(history.state, '', flutterRoute === 'app' ? '#app/real' : '#' + flutterRoute)
}

const root = createRoot(document.getElementById('root')!)
void openStorage().then(
  (hasReal) =>
    root.render(
      <StrictMode>
        <App initialHasReal={hasReal} />
      </StrictMode>,
    ),
  () =>
    root.render(
      <main className="landing-error" role="alert">
        <p>Não foi possível abrir a base de dados local.</p>
        <button type="button" onClick={() => location.reload()}>
          Tentar novamente
        </button>
      </main>,
    ),
)
