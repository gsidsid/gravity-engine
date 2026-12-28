import test from 'node:test'
import assert from 'node:assert/strict'
import {installSurfaceFloor} from './surface-floor.mjs'
import {analyzeBracket,design,work} from './pass-search.mjs'
const {transform}=installSurfaceFloor()
const hdr='#define SHADER_NAME fragment:x\nvoid lumenSurface(){lumenNormal=lumenMeta=lumenBase;}\n'
const start='#define TILED\nvoid main(){vec3 p=landPoint;'
const clip='if(p.x>aperture.x&&p.x<aperture.z&&p.z>aperture.y&&p.z<aperture.w)discard;'
const end='sown=uint(landed);glFragColor=glimpse.a>0.?seenAround():vec4(0.);}'
test('preserve the aperture and decline ambiguous coverage',()=>{
  const src=hdr+start+clip+end
  const t=transform(src)
  assert.equal(t.kind,'earth')
  assert.ok(t.code.indexOf('if(studyFlat')>t.code.indexOf(clip))
  assert.equal(transform(hdr+'void skip(){discard;}'+start+clip+end),undefined)
  assert.equal(transform(src.replace(clip,'discard;')),undefined)
  assert.equal(transform(src.replace('sown=', 'gl_FragDepth=.1;sown=')),undefined)
  assert.equal(transform(src.replace('sown=', 'gl_SampleMask[0]=0;sown=')),undefined)
  assert.equal(transform(src.replace(end,end+'void more(){discard;}')),undefined)
  assert.equal(transform(src.replace('lumenMeta','other')),undefined)
})
test('only the real wall definition uses the wall mask',()=>{
  const names=['CITY_OPAQUE','CITY_COVER','WALL_PANES','LUMEN','THIN_INSTANCES','PORT_FACE']
  const wall=hdr+names.map(n=>'#define '+n+'\n').join('')+'void main(void) {glFragColor=vec4(0.);}'
  assert.equal(transform(wall).kind,'walls')
  assert.equal(transform(wall.replace('PORT_FACE','PORT_FACES')).kind,'other')
  assert.equal(transform(wall+'discard;'),undefined)
  assert.equal(transform(wall.replace('glFragColor','variant')),undefined)
})
test('surface census requires observed substitutions and matching control draws',()=>{
  const plan=design(['flatAll'],['timed'])
  assert.equal('newLinks' in design(['noWalls'],['timed'])[0].stats,false)
  const frame=(land,flat)=>({intervention:{...plan[0].stats,contact:0,walls:0,earthDraws:land,earthFlat:flat}})
  const scores=plan.map((p,i)=>({i,arm:p.name,mode:p.mode,ms:104,p95:160,p99:170,cpu:50,outside:54,
    work:work([frame(0,0),frame(8,p.flat?8:0)])}))
  assert.deepEqual(analyzeBracket(...scores.slice(2)).exposure,['earth'])
  scores[4].work.earthDraws=0
  assert.deepEqual(analyzeBracket(...scores.slice(2)).missing,['earth','no activation'])
})
