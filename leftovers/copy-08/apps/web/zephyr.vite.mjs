import base from './vite.config.ts'
export default { ...base, cacheDir: '../../../out/vite-cache', optimizeDeps: { entries: ['sandbox.html'] }, server: { ...base.server, port: 5197, hmr: false, fs: { strict: false } } }
