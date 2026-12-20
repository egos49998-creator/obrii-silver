import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv, type Plugin } from 'vite'

/** Dev-only: serve /api/order with the same logic as the Vercel function. */
function devApi(env: Record<string, string>): Plugin {
  return {
    name: 'obrii-dev-api',
    configureServer(server) {
      server.middlewares.use('/api/order', async (req, res) => {
        if (req.method !== 'POST') {
          res.statusCode = 405
          res.setHeader('Content-Type', 'application/json')
          res.end(JSON.stringify({ ok: false, error: 'method_not_allowed' }))
          return
        }
        let raw = ''
        for await (const chunk of req) raw += chunk
        let payload: unknown = null
        try { payload = JSON.parse(raw) } catch { /* handled downstream */ }
        const mod = await server.ssrLoadModule('/api/_lib/handleOrder.ts')
        const { status, body } = await mod.handleOrder(payload, { ...process.env, ...env })
        res.statusCode = status
        res.setHeader('Content-Type', 'application/json')
        res.end(JSON.stringify(body))
      })
    },
  }
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  return {
    plugins: [react(), devApi(env)],
    build: {
      chunkSizeWarningLimit: 1400,
      rollupOptions: {
        output: {
          manualChunks(id: string) {
            if (id.includes('node_modules/three/')) return 'three'
            if (id.includes('@react-three') || id.includes('postprocessing')) return 'r3f'
            if (id.includes('gsap') || id.includes('lenis') || id.includes('split-type')) return 'motion'
          },
        },
      },
    },
  }
})
