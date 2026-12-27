import base from './vite.config.ts'
// Replaces the weather that the flight worker reports by a staged one.
const staging = `
{
  const tell = self.postMessage.bind(self)
  let stage
  new BroadcastChannel('stage').onmessage = (e) => (stage = e.data)
  self.postMessage = (m) => {
    const air = m.tick?.air
    if (stage && m.kind === 'tick' && air?.environment) {
      const tick = { ...m.tick, air: { ...air, environment: { ...air.environment, ...stage.env } } }
      if (stage.ground) tick.ground = { ...tick.ground, ...stage.ground }
      if (stage.coat && tick.skin?.frost) tick.skin = { ...tick.skin, frost: tick.skin.frost.map((c) => ({ ...c, ...stage.coat })) }
      m = { ...m, tick }
    }
    tell(m)
  }
}`
export default { ...base, plugins: [...(base.plugins ?? []), { name: 'staged-weather', enforce: 'post', transform: (code, id) => (/flight\.worker\.ts/.test(id) ? code + staging : undefined) }], cacheDir: process.env.CACHE, server: { ...base.server, hmr: false, watch: null, fs: { strict: false } } }
