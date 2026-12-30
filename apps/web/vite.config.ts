import { streetEntry } from './scripts/streetEntry.ts'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { buildRevision } from './scripts/revision.ts'
import { developmentRoads, releaseRoads, releaseDistricts } from './scripts/releaseRoads.ts'
import { releaseElevations } from './scripts/releaseElevations.ts'
import { releaseFurniture } from './scripts/releaseFurniture.ts'
import { releaseGlobe } from './scripts/releaseGlobe.ts'

export default defineConfig({
  define: { __GRAVITY_REVISION__: JSON.stringify(buildRevision()) },
  plugins: [react(), streetEntry(), developmentRoads(), releaseElevations(), releaseDistricts(), releaseGlobe(), releaseFurniture()],
  optimizeDeps: { entries: ['index.html', 'compat.html', 'sandbox.html'] },
  worker: { format: 'es', plugins: () => [releaseRoads()] },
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
    target: 'es2022',
    rollupOptions: { input: ['index.html', 'sandbox.html'] },
  },
})
