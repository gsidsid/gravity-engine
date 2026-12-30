import { readFileSync } from 'node:fs'
import { withGPU } from './gpu-fixture.mjs'

export function withLightControl(stage) {
  const encoded = readFileSync(new URL('./baselines/light/' + stage + '.f32.gz', import.meta.url), 'base64')
  return withGPU(async ({ stage, encoded }) => {
    const { exercise } = await import('/tests/gpu-' + stage + '-browser.mjs')
    return exercise(window.fixture, encoded)
  }, { stage, encoded })
}
