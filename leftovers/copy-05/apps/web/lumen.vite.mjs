import base from './vite.config.ts'
export default { ...base, cacheDir: 'node_modules/.vite-tyndall-run', server: { ...base.server, host: '127.0.0.1', port: 5398, strictPort: true, hmr: false, fs: { strict: false }, watch: { usePolling: false } } }
