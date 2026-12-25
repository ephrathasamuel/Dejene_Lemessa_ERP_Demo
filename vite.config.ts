import { fileURLToPath } from 'node:url'
import { defineConfig, type Connect, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import { handle, memory } from './server/api'

/* On this computer the shared copy lives in memory. Restart to clear it. */
function shared(): Plugin {
  const kv = memory()
  const mw: Connect.NextHandleFunction = async (req, res, next) => {
    if (!req.url?.startsWith('/api/state')) return next()
    let body = ''; for await (const c of req) body += c
    const r = await handle(new Request('http://local' + req.url, { method: req.method, headers: { authorization: req.headers.authorization || '' }, body: req.method === 'POST' ? body : undefined }), process.env.DEMO_OFFLINE ? null : kv)
    res.statusCode = r.status; res.setHeader('content-type', 'application/json'); res.end(await r.text())
  }
  return { name: 'shared-demo', configureServer: s => { s.middlewares.use(mw) }, configurePreviewServer: s => { s.middlewares.use(mw) } }
}
const am = (f: string) => fileURLToPath(new URL('./src/i18n/' + f, import.meta.url))
export default defineConfig({
  plugins: [react({ jsxImportSource: '#am' }), shared()],
  resolve: { alias: { '#am/jsx-runtime': am('runtime.ts'), '#am/jsx-dev-runtime': am('runtime.ts') } },
  base: './',
  build: { target: ['es2019', 'chrome80', 'safari13', 'firefox78'], cssTarget: ['chrome80', 'safari13', 'firefox78'] },
})
