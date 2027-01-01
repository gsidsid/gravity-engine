import { withGPU } from '../../../tests/gpu-fixture.mjs'
// Run with node src/sandbox/sky/phase.test.mjs --gpu
import assert from 'node:assert/strict'
import test from 'node:test'
import { bankShift } from './local.wgsl.ts'
import { cloudBlock } from './handoff.ts'

if (process.argv.includes('--gpu'))
  test('cloud samples cover a cycle without a screen-aligned beat over the coast', async () => {
    const rows = await withGPU(async ({ shift, block }) => {
      const width = 192, height = 108
      const fx = await window.fixture.fragment({
        width, height, uniforms: ['tick', 'height'],
        shaderLanguage: window.fixture.ShaderLanguage.WGSL,
        source: `
          uniform tick: f32;
          uniform height: f32;
          ${shift}
          @fragment
          fn main(input: FragmentInputs) -> FragmentOutputs {
            let phase = cloudShift(fragmentInputs.position.xy,uniforms.height,uniforms.tick);
            fragmentOutputs.color=vec4f(phase,0.,0.,1.);
          }`,
      })
      const count = block * block, samples = []
      for (const metres of [0, 1700, 4700, 13600, 28000]) {
        let maxBeat = 0, mean = 0, min = 1, max = 0
        const turns = new Set()
        for (let frame = 0; frame < count; frame++) {
          fx.draw(e => e.setFloat('height', metres).setFloat('tick', frame / count / .61803399))
          const data = await fx.read()
          turns.add(data[0])
          // The prior phase gradient made a diagonal peak at this
          // frequency. Measure its amplitude relative to total variation.
          let x = 0, y = 0, energy = 0
          for (let i = 0; i < data.length; i += 4) {
            const a = data[i] / 255, k = i / 4
            const angle = 2 * Math.PI * 52.9829189 * (.06711056 * (k % width) + .00583715 * Math.floor(k / width))
            x += (a - .5) * Math.cos(angle)
            y += (a - .5) * Math.sin(angle)
            energy += Math.abs(a - .5)
            mean += a
            min = Math.min(min, a)
            max = Math.max(max, a)
          }
          maxBeat = Math.max(maxBeat, Math.hypot(x, y) / energy)
        }
        samples.push({ metres, maxBeat, mean: mean / (count * width * height), span: max - min, turns: turns.size })
      }
      fx.dispose()
      return samples
    }, { shift: bankShift, block: cloudBlock })
    for (const r of rows) {
      assert(r.maxBeat < .05, JSON.stringify(r))
      assert(Math.abs(r.mean - .5) < .01, JSON.stringify(r))
      assert.equal(r.turns, cloudBlock * cloudBlock)
      assert(r.span > .1 && (r.metres < 3500 || r.span < .25), JSON.stringify(r))
    }
  })
