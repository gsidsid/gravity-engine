import base from './vite.config.ts'
export default { ...base, cacheDir: 'node_modules/.vite-haeckel', server: { ...base.server, port: 5417, strictPort: true, hmr: false, watch: null } }
