import { releaseDetail } from './scripts/releaseDetail.ts'
import { raySynapse } from './scripts/raysynapse.ts'
import { releaseShaders } from './scripts/releaseShaders.ts'
import { workerEntries } from './scripts/streetEntry.ts'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { buildRevision } from './scripts/revision.ts'
import { developmentRoads, releaseRoads, releaseDistricts } from './scripts/releaseRoads.ts'
import { releaseElevations } from './scripts/releaseElevations.ts'
import { releaseFurniture } from './scripts/releaseFurniture.ts'
import { releaseGlobe } from './scripts/releaseGlobe.ts'

export default defineConfig({
  define: { __GRAVITY_REVISION__: JSON.stringify(buildRevision()) },
  plugins: [raySynapse(), releaseDetail(), releaseShaders(), react(), workerEntries(), releaseRoads(), developmentRoads(), releaseElevations(), releaseDistricts(), releaseGlobe(), releaseFurniture()],
  optimizeDeps: { exclude: ['raysynapse'], entries: ['index.html', 'compat.html', 'sandbox.html'] },
  worker: { format: 'es' },
  server: {
    host: '127.0.0.1',
    port: 5173,
    strictPort: true,
    fs: {
      allow: [
        '.',
        '../../examples/surface/entry.json',
        '../../worlds/home.json',
        '../../worlds/moon.json',
        '../host/client.ts',
        '../host/relay_pb.ts',
        '../host/node_modules/@bufbuild/protobuf',
      ],
    },
  },
  build: {
    // Worker dynamic imports use the native loader. Vite's preload links
    // require a document and are meaningful only in the page.
    modulePreload: {
      resolveDependencies: (_url, deps, { hostId }) => hostId.includes('.worker-') ? [] : deps,
    },
    target: 'es2022',
    rollupOptions: { input: ['index.html', 'sandbox.html'] },
  },
})
