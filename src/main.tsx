import { Component, StrictMode, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter } from 'react-router-dom'
import '@fontsource/ibm-plex-sans/latin-400.css'
import '@fontsource/ibm-plex-sans/latin-500.css'
import '@fontsource/ibm-plex-sans/latin-600.css'
import '@fontsource/noto-sans-ethiopic/ethiopic-400.css'
import '@fontsource/noto-sans-ethiopic/ethiopic-600.css'
import './index.css'
import App from './App'
import { wipe } from './store'

class Guard extends Component<{ children: ReactNode }, { e?: Error }> {
  state: { e?: Error } = {}
  static getDerivedStateFromError(e: Error) { return { e } }
  render() {
    return this.state.e ? <div className="crash"><h1>This page could not open</h1><p>{this.state.e.message}</p><button className="btn main" onClick={() => { wipe(); location.hash = '#/'; location.reload() }}>Start again with fresh sample data</button></div> : this.props.children
  }
}
createRoot(document.getElementById('root')!).render(<StrictMode><Guard><HashRouter><App /></HashRouter></Guard></StrictMode>)
