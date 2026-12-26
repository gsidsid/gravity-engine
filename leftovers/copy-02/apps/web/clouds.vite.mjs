import base from './vite.config.ts'
export default { ...base, cacheDir: 'node_modules/.vite-tyndall-clouds', server: { ...base.server, port: 5397, hmr: false, watch: { usePolling: false }, fs: { strict: false } } }
