import assert from 'node:assert/strict'
import {test} from 'node:test'
import {Script} from 'node:vm'
import {budgetSource,nearestTiles} from './forest-depth-budget.mjs'

test('both held arms execute the release seed before drawing and still require exact surfaces',async()=>{
  const {source}=await import('./hidden-cost.mjs')
  const text=source({site:'forest'},60,3)
  new Script(text)
  assert.match(text,/lumen.wide===seeded&&\(seeded\?all:one\)/)
  const begin=text.indexOf('function sample(arm')
  const start=text.indexOf('const start=performance.now()',begin)
  const contact=text.indexOf('lumen.contactDepth.seed(',start)
  const tiles=text.indexOf("if(prepass&&arm==='primed')prepass()",contact)
  const submit=text.indexOf('const sent=performance.now()',tiles)
  assert.ok(begin>0&&start>begin&&contact>start&&tiles>contact&&submit>tiles)
  assert.ok(text.indexOf('Contact admission changed',submit)>submit)
  assert.ok(text.indexOf('const differing=compareSurfaces(original,next)',submit)>submit)
  assert.throws(()=>budgetSource('hidden-page.mjs',''),/hook/)
  assert.throws(()=>budgetSource('depth-pass.mjs','',-1),/FOREST_SEEDS/)
})

test('only tiled fragments gain the branch and the aperture test still precedes it',async()=>{
  const {installPrepass}=await import('./depth-pass.mjs')
  const patch=installPrepass('tiles')
  const shader='#define TILED\nvec2 lots(ivec2 c){return vec2(0.);}\n'+
    'void main(){vec3 p=landPoint;if(p.x>1.)discard;sown=uint(landed);lumenNormal=vec4(0.);image=glimpse.a>0.?seenAround():vec4(0.);}'
  assert.equal(patch(shader.replace('TILED','CONTACT_GROUND')),undefined)
  assert.match(patch(shader),/discard;[^]*if\(prefillStudy/)
  assert.throws(()=>patch(shader+'discard;'))
})

test('ranking uses the live camera and corrected floor, respects queue length and never mutates the queue',()=>{
  const tile=(name,x,y)=>({getMesh:()=>({name,getBoundingInfo:()=>({
    terrainFloor:y,boundingBox:{minimumWorld:{x,y:-9999,z:-1},maximumWorld:{x:x+1,y:y+1,z:1}},
  })})})
  const a=tile('Ground -2:0:1',0,90),b=tile('Ground 0:-1:0',4,0)
  const data=Object.freeze([a,tile('Contact surface',0,0),b,tile('Ground 1:0:1',0,0)])
  const q={data,length:3},eye={x:0,y:0,z:0}
  assert.deepEqual(nearestTiles(q,eye,1),{data:[b],length:1,available:2})
  assert.deepEqual(nearestTiles(q,{...eye,y:91},200).data,[a,b])
  assert.throws(()=>nearestTiles(q,{...eye,x:NaN},1),/bounds/)
})
