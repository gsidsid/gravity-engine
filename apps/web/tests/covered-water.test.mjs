// Run with node tests/covered-water.test.mjs --gpu for the WebGL 2 boundary cases.
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import test from 'node:test'

const hooks = registerHooks({
  resolve(name, context, next) {
    if (context.parentURL?.includes('/src/sandbox/')) {
      if (name.startsWith('@babylonjs/core/') && !name.endsWith('.js')) name += '.js'
      if (name.startsWith('.') && !/\.[a-z]+$/.test(name)) name += '.ts'
    }
    if (name.endsWith('.json')) return { ...next(name, context), importAttributes: { type: 'json' } }
    return next(name, context)
  },
})
const { ground } = await import('../src/sandbox/light/ground.ts')
const { fragmentSource: src } = ground(await import('../src/sandbox/land/ground.ts'))
hooks.deregister()
const start = src.indexOf('#if defined(CONTACT_GROUND) && defined(CHARTED)')
const end = src.indexOf('  Rift rift=Rift(')
const branch = src.slice(start, end)

test('the early water draw follows displacement and uses the same coverage and surface as the bank', () => {
  assert.ok(start > src.indexOf('p.xz=meet(') && end > start)
  const crowns = branch.indexOf('vec2 canopy=overhead(')
  assert.ok(crowns >= 0 && crowns < branch.indexOf('if(pooled>'), 'read across mixed water and land quads')
  assert.ok(branch.includes('if(mere.water>=1.)'))
  const water = branch.slice(branch.indexOf('gTone=mere.tone;'), branch.indexOf('gRough=max(gRough,.5);') + 'gRough=max(gRough,.5);'.length)
  assert.ok(water.length > 100 && src.slice(end).includes(water))
  assert.ok(src.slice(end).includes('mere.water*=still'))
  assert.ok(src.slice(end).includes('if(woods>.015)'))
})

if (process.argv.includes('--gpu')) test('only the unoccluded, fully covered liquid can retire the bed', async t => {
  const { chromium } = await import('playwright')
  const browser = await chromium.launch({ channel: process.env.GRAVITY_BROWSER || 'chrome' })
  t.after(() => browser.close())
  const page = await browser.newPage()
  await page.evaluate(checkWater, branch)
})

function checkWater(branch) {
  const gl = new OffscreenCanvas(1, 1).getContext('webgl2', { antialias: false })
  gl.disable(gl.DITHER)
  // Exercise the renderer's actual branch. Vary the output of the bank
  // and sedge calculation independently of depth. A submerged leaf must
  // still shade as a leaf, never as sky-reflecting open water.
  function program(defines) {
    const shader = gl.createProgram()
    function add(type, code) {
      const part = gl.createShader(type)
      gl.shaderSource(part, '#version 300 es\n' + code)
      gl.compileShader(part)
      if (!gl.getShaderParameter(part, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(part))
      gl.attachShader(shader, part)
    }
    add(gl.VERTEX_SHADER, 'void main(){gl_Position=vec4(0.,0.,0.,1.);gl_PointSize=1.;}')
    add(gl.FRAGMENT_SHADER, `precision highp float;
      ${defines.map(x => '#define ' + x).join('\n')}
      uniform vec4 climate,bank,cover,heat;
      struct Mere { float water,raft,rough; vec3 tone; vec2 lean; };
      vec4 biome,glimpse,dry,fired;
      mat4 world=mat4(1.);
      vec3 illumination=vec3(1.),gTone,gN,sun=vec3(0.,1.,0.);
      float gRough,gCrease,gAo,gSun,shadows,focus;
      float sat(float x){return clamp(x,0.,1.);}
      float yearly(){return climate.y;}
      vec2 overhead(vec3 p,float r,float g){return vec2(.25,.5);}
      float salinity(float y){return 0.;}
      Mere waterAt(vec3 p,float d,float w,float r,float s){return Mere(bank.y,bank.z,.075,vec3(.1),vec2(0.));}
      float timber(float d,float r,float t,float s,float w){return 0.;}
      vec2 rootShade(float a,float b,vec2 p,float r,float f){return vec2(f);}
      float dapple(vec3 p,vec3 s,float f){return f;}
      float sunshine(float a,float b,float d,float r,float l){return (1.-r)*(1.-d);}
      out vec4 result;
      #define gl_FragColor result
      float kind=0.;
      void lumenSurface(vec3 n,vec3 c,float r,float m,float s,float a,float k,float e){kind=k;}
      void grow(){kind=1.;}
      vec4 groundMark(){return vec4(kind/255.,gRough,gSun,1.);}
      vec4 seenAround(){return vec4(1.);}
      void main(){
        biome=vec4(0.,0.,climate.x,cover.x);dry=vec4(0.,0.,climate.w,0.);
        fired=vec4(heat.x,0.,0.,heat.y);glimpse=vec4(cover.z);
        vec3 p=vec3(0.,bank.w,0.),n=vec3(0.,1.,0.);
        float range=cover.y,pooled=bank.x,oldIce=climate.z,footing=.1,shaded=1.;
        ${branch}
        result=vec4(0.);
      }`)
    gl.linkProgram(shader)
    if (!gl.getProgramParameter(shader, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(shader))
    gl.useProgram(shader)
    return (kind, { temp=282, mean=273, ice=0, snow=0, depth=.35, share=1, leaf=0, height=20,
      woods=.8, distance=300, probe=0, lava=0, hot=0 } = {}) => {
      const set = (name, ...v) => gl.uniform4f(gl.getUniformLocation(shader, name), ...v)
      set('climate', temp, mean, ice, snow)
      set('bank', depth, share, leaf, height)
      set('cover', woods, distance, probe, 0)
      set('heat', lava, hot, 0, 0)
      gl.drawArrays(gl.POINTS, 0, 1)
      const p = new Uint8Array(4)
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, p)
      if (gl.getError() || p[0] !== kind || kind && Math.abs(p[2] - 96) > 1 ||
          kind === 1 && p[1] < 127 || kind === 5 && p[1] > 44)
        throw Error('Incorrect cover ' + JSON.stringify({ defines, kind, p, temp, mean, depth, share, leaf, woods, distance }))
    }
  }
  const tile = ['TILED', 'GLOBE']
  const draw = program([...tile, 'SHORE 10.0'])
  draw(5)
  draw(1, { leaf: .5 })
  draw(5, { distance: 2000, woods: .014 })
  for (const edge of [{ depth: -.45 }, { share: .99999 }, { share: 0 }, { temp: 273 }, { mean: 271 },
    { ice: .02 }, { snow: .02 }, { height: 12 }, { distance: 2000, woods: .016 }, { probe: 1 },
    { lava: .02 }, { hot: .01 }]) draw(0, edge)
  for (const other of ['STREETS', 'YARD_EDGE', 'GRADED_SITE', 'FOREST_FLOOR']) program([...tile, other])(0)
  program([...tile, 'FOREST_FLOOR', 'CHARTED'])(5)
  const close = program(['CONTACT_GROUND', 'CHARTED', 'NO_DESERT_TILE', 'WARM_TILE'])
  close(5, { mean: 280 })
  close(0, { mean: 280, distance: 321 })
  close(0, { mean: 270 })
}
