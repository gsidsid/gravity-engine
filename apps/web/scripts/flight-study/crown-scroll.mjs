// Node 24 in apps/web. crown-scroll.mjs PASS.json NEW.json [ORIGINAL_CROWN_LIGHT.ts]
// Replay the 768 x 768 projected crown receiver on an actual forest survey.
// Variants affect only this process. No renderer, workers or texture uploads.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {registerHooks,stripTypeScriptTypes} from 'node:module'
import {initSync,landscape_share,ground_seat} from '../../src/pkg/gravity.js'
import {goTo} from '../../src/sandbox/simulation/body.ts'
import {worldFor} from '../../src/sandbox/simulation/worlds.ts'
import {initialSurvey,launchParameters} from '../../src/sandbox/simulation/launch.ts'
import {seating,unpack,unseat} from '../../src/sandbox/simulation/survey.ts'
import {grid} from '../../src/sandbox/land/field.ts'
import {groundOf} from '../../src/sandbox/land/groundwork.ts'
import {scatter} from '../../src/sandbox/land/scatter.ts'
import {shading} from '../../src/sandbox/land/company.ts'
import {canopy} from '../../src/sandbox/land/canopy.ts'
import {finish} from '../../src/sandbox/view/slices.ts'
import {opacity,crownProjection} from '../../src/sandbox/land/crownLight.ts'

const paint=process.argv.includes('--paint')
const [path,out,reference]=process.argv.slice(2).filter(s=>s!=='--paint')
assert.ok(path&&out)
const route=JSON.parse(readFileSync(path))
assert.ok(route.query==='forest&day=7'&&route.frames.every(f=>f.survey===0)&&!route.errors.length)
const paths={},source=new URL('../../src/sandbox/land/crownLight.ts',import.meta.url)
async function arm(name,code){
  const urlKey=source.href+'?'+name
  const previous=stripTypeScriptTypes(code)
  const hook=registerHooks({load(url,ctx,next){
    if(url!==urlKey)return next(url,ctx)
    return {format:'module',source:previous,shortCircuit:true}
  }})
  const make=(await import(urlKey)).crownProjection
  hook.deregister()
  return make
}
if(reference)paths.previous=await arm('previous',readFileSync(reference,'utf8'))
paths.direct=(...args)=>crownProjection(...args,0)
paths.forecast=crownProjection
if(!paint)paths.eager=(...args)=>crownProjection(...args,2.2)
else{
  const current=readFileSync(source,'utf8')
  // Compare against the former combined loop, as well as the separate
  // channels with no saturation guard. Leave the scheduler untouched.
  const from=current.indexOf('          // Contact is independent')
  const to=current.indexOf('\n          }',current.indexOf('map[offset] = Math.min(246,',from))+12
  assert.ok(from>=0&&to>from&&current.slice(from,to).includes('beam)'))
  const combined=current.slice(0,from)+`
          for (let k = start; k <= finish; k++) {
            const q2 = squared[k]
            const offset = 2 * (k + j * crownSize)
            const ground = 1 - q2 - zeta * zeta
            if (ground > 0) map[offset + 1] = Math.max(map[offset + 1], 158 * bleed * ground)
            if (t < 0 || t >= 1) continue
            const cover = alpha[dir + column[k]]
            const mass = Math.max(0, 1 - q2 / (width * width)) * density
            const beam = bleed * (0.83 * cover + 61 * mass + trunk[k])
            const shadow = map[offset]
            map[offset] = Math.min(246, shadow + (1 - shadow / 255) * beam)
          }`+current.slice(to)
  const split=current.replace('if (shadow === 246) continue','')
  assert.notEqual(split,current)
  for(const [name,code] of Object.entries({combined,split})){
    const make=await arm(name,code)
    paths[name]=(...args)=>make(...args,0)
  }
}
initSync({module:readFileSync('src/pkg/gravity_bg.wasm')})
const {setup}=launchParameters('flight='+route.query)
const world=worldFor(setup),key=JSON.stringify(world),at=initialSurvey(setup)
goTo(world)
const land=groundOf(world,unpack(landscape_share(key,0,1,...at)),at)
const {step,half,rows}=seating
land.seat={step,...unseat(ground_seat(key,step/8,half,0,rows,...at))}
const {patches}=scatter(land,grid(land).climate)
const size=1536,alpha=opacity({pixels:finish(canopy(size)),size})
const held=shading(land)
for(const patch of patches)held(patch.trees)
let light
const inputs=route.frames.map(f=>{
  const {observer:o,eye:e,sun:[x,y,z]}=f
  if(!light||(x-light.x)**2+(y-light.y)**2+(z-light.z)**2>.00004)light={x,y,z}
  return [o[0]-.52*e[0],o[2]-.52*e[2],light,f.cameraHeight<515]
})
const expected=[]
function run(name,check){
  const proj=paths[name](land,patches,alpha,held)
  const events=[],updates=[]
  let sum=0
  for(let i=0;i<inputs.length;i++){
    const start=performance.now()
    const changed=proj.update(...inputs[i])
    const ms=performance.now()-start
    if(i)sum+=ms
    if(changed)updates.push(i)
    if(check){
      if(name===Object.keys(paths)[0]){
        expected.push({changed,origin:{...proj.origin},map:changed?proj.map.slice():expected.at(-1).map})
      }else{
        const ref=expected[i]
        assert.equal(changed,ref.changed)
        assert.deepEqual(proj.origin,ref.origin)
        assert.equal(Buffer.compare(proj.map,ref.map),0,name+' pose '+i)
      }
    }
    events.push({i,ms,changed})
  }
  assert.ok(updates.length>1)
  const samples=events.slice(1).map(row=>row.ms).sort((a,b)=>a-b)
  const scrolls=events.slice(1).filter(row=>row.changed)
  return {name,initial:events[0].ms,sum,mean:sum/samples.length,
    scroll:scrolls.reduce((s,f)=>s+f.ms,0)/scrolls.length,
    p95:samples[Math.ceil(samples.length*.95)-1],peak:samples.at(-1),events}
}
for(const key of Object.keys(paths))run(key,true)
const rounds=[]
for(let i=0;i<4;i++){
  const order=Object.keys(paths)
  if(i%2)order.reverse()
  const rows=order.map(name=>run(name,false))
  rounds.push(rows)
  console.log(i,rows.map(r=>[r.name,...['initial','sum','scroll','p95','peak'].map(k=>r[k].toFixed(2))]))
}
writeFileSync(out,JSON.stringify({path,rounds,updates:expected.flatMap((e,i)=>e.changed?[i]:[]),checked:expected.length,
  scope:'CPU only. Direct disables speculation. Forecast uses the production default and eager uses 2.2 ms. Every frame including holds checks all map bytes, publication and origin against the first arm before timing. Launch survey has no tile corrections or texture uploads. Movement measures every call after the first, including unfinished forecasts at the end.'},null,2),{flag:'wx'})
