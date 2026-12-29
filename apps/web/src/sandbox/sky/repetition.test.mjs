import assert from 'node:assert/strict'
import test from 'node:test'
import { withGPU } from '../../../tests/gpu-fixture.mjs'

// Remove the slowly varying weather, then compare the detail at every
// fourth pixel. A rotated tile would pass an axes-only check.
function contrast(pixels, width, height) {
  const step = 4
  const inset = 8
  const detail = new Float32Array(width * height)
  let energy = 0
  for (let y = inset; y < height - inset; y++) {
    for (let x = inset; x < width - inset; x++) {
      const i = x + y * width
      const row = width * inset
      detail[i] =
        pixels[i] - (pixels[i - inset] + pixels[i + inset] + pixels[i - row] + pixels[i + row]) / 4
      energy += detail[i] ** 2
    }
  }
  let peak = 0
  for (let dy = 0; dy <= height / 2; dy += step) {
    for (let dx = -width / 2; dx <= width / 2; dx += step) {
      if (dx * dx + dy * dy < 40 ** 2) continue // at least half the expected period
      let a = 0,
        b = 0,
        ab = 0
      for (let y = inset; y < height - inset - dy; y += step) {
        for (let x = inset - Math.min(0, dx); x < width - inset - Math.max(0, dx); x += step) {
          const l = detail[x + y * width]
          const r = detail[x + dx + (y + dy) * width]
          a += l * l
          b += r * r
          ab += l * r
        }
      }
      peak = Math.max(peak, ab / Math.sqrt(a * b))
    }
  }
  return { peak, rms: Math.sqrt(energy / ((width - 2 * inset) * (height - 2 * inset))) }
}

// node apps/web/src/sandbox/sky/repetition.test.mjs --gpu
if (process.argv.includes('--gpu'))
  test('rain over Forest has distinct sunlit heads in the low and middle banks', async () => {
    const { middle, low, w, h } = await withGPU(async () => {
      const { scene, fragment } = window.fixture
      const { createCloudscape, clouds, cloudUniforms, cloudSamplers } = await import('/src/sandbox/sky/cloudscape.ts')
      const weather = createCloudscape(scene)
      for (let i = 0; !weather.ready && i < 3000; i++) await new Promise(r => setTimeout(r, 10))
      if (!weather.ready) throw Error('Cloud generation did not finish')
      const w = 384, h = 256
      // Orthographic rays keep the 2 km middle and 7.3 km low periods
      // at 80 pixels without the flight camera's perspective and jitter.
      const fx = await fragment({
        width: w, height: h, samplers: cloudSamplers, uniforms: [...cloudUniforms, 'under'],
        source: 'precision highp float;\nprecision highp int;\nlayout(location=0) out vec4 pixel;\n' +
          clouds + `
          uniform int under;
          void main(){
            float distance_;
            if(under!=0){
              vec3 p=vec3(-242.26,22.56,-1186.84);
              p.xz+=(gl_FragCoord.xy-vec2(192.,128.))/(80.*.137);
              vec4 cloud=cloudLight(p,vec3(0.,-1.,0.),95.,.5,vec3(1.),vec3(.7),
                vec3(.2),normalize(vec3(-.179,.89,.419)),0.,24.,distance_);
              pixel=vec4(cloud.rgb,1.);
              return;
            }
            vec3 eye=vec3(-242.26,9.66,-1186.84);
            eye.xz+=(gl_FragCoord.xy-vec2(192.,128.))*.025;
            int used=0;
            vec4 cloud=middleLight(eye,vec3(0.,-1.,0.),eye.yy-cloudMiddle.yx,used,.5,
              cloudMiddle.x,cloudMiddle.y,smoothstep(.12,.6,cloudMiddle.w),vec3(1.),vec3(.7),
              vec3(.2),normalize(vec3(.793,.603,.088)),0.,distance_);
            pixel=vec4(cloud.rgb*.4,1.);
          }
        `,
      })
      async function read(under) {
        fx.draw(e => {
          e.setInt('under', under)
          e.setTexture('cloudBase', weather.base)
          e.setTexture('cloudFine', weather.fine)
          e.setTexture('cloudMap', weather.map)
          e.setFloat4('cloudMiddle', 3.67, 4.62, 0.98, 0.28)
          e.setFloat('cloudCell', 3.81)
          e.setFloat4('cloudLook', 0.61, 0, 1.9, 0.35)
          e.setFloat('cloudBend', 0.0005)
          e.setFloat4('cloudBody', 0.98, 7.98, 1, 0.6)
          e.setFloat4('cloudStyle', 1.1, 1.325, 0.5, 43.81)
          e.setFloat4('cloudKind', 0.103, 0, 0, 0)
          e.setFloat2('cloudLean', 7.59, 3.61)
          e.setFloat('cloudSteps', 72)
        })
        const rgba = await fx.read()
        return Array.from(rgba.filter((_, i) => i % 4 === 0))
      }
      const middle = await read(0)
      const low = await read(1)
      fx.dispose()
      return { middle, low, w, h }
    })
    for (const [bank, pixels, relief, limit] of [
      ['middle', middle, 2, 0.3],
      ['low', low, 6, 0.2],
    ]) {
      const { peak, rms } = contrast(pixels, w, h)
      assert.ok(rms > relief, `lost the ${bank} bank relief: ${rms}`)
      assert.ok(peak < limit, `coherent translated ${bank} cloud detail: ${peak}`)
    }
  })
