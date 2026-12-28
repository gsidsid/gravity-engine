// Node 24 from apps/web, original sward.ts followed by optional CI59
// requests.json. The census records positions but not floats. Rebuild
// them from the matching globe survey with no streaming relief updates.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { registerHooks,stripTypeScriptTypes } from 'node:module'
import { block, channels, steps, texels } from '../../src/sandbox/genesis/pasture.ts'

const [stock,census] = process.argv.slice(2)
assert.ok(stock,'Expected the original sward source')
const sward = new URL('../../src/sandbox/genesis/sward.ts', import.meta.url)
const pasture = new URL('./pasture.ts',sward)
const before = readFileSync(stock,'utf8')
assert.notEqual(before, readFileSync(sward,'utf8'))
const input = census && JSON.parse(readFileSync(census,'utf8'))
const hooks = registerHooks({
  resolve(name,ctx,next) {
    if(ctx.parentURL?.startsWith(pasture.href+'?stock') && name==='./sward.ts')
      return {shortCircuit:true,url:sward.href+'?stock'}
    if(ctx.parentURL?.includes('/src/sandbox/')){
      if(name.startsWith('@babylonjs/core/') && !name.endsWith('.js'))name+='.js'
      if(/^\.\.?\//.test(name) && !/\.(ts|json)$/.test(name))name+='.ts'
    }
    return next(name,ctx)
  },
  load(url,ctx,next) {
    if(url===sward.href+'?stock')return {shortCircuit:true,format:'module',source:stripTypeScriptTypes(before)}
    return next(url,ctx)
  },
})
async function actual() {
  const { initSync,landscape_share,ground_seat } = await import('../../src/pkg/gravity.js')
  const { goTo } = await import('../../src/sandbox/simulation/body.ts')
  const { launchParameters,initialSurvey } = await import('../../src/sandbox/simulation/launch.ts')
  const { seating,unpack,unseat } = await import('../../src/sandbox/simulation/survey.ts')
  const { grid,sowing,elevation } = await import('../../src/sandbox/land/field.ts')
  const { groundOf } = await import('../../src/sandbox/land/groundwork.ts')
  const { scatter } = await import('../../src/sandbox/land/scatter.ts')
  const { nearbyTrees,habitat } = await import('../../src/sandbox/genesis/lawn.ts')
  initSync({module:readFileSync('src/pkg/gravity_bg.wasm')})
  const key = input.worlds.find(w=>w.startsWith('{"theme"'))
  const world = JSON.parse(key)
  goTo(world)
  const { setup } = launchParameters(world.port?'flight=spaceport':'flight=forest&day=7')
  const at = initialSurvey(setup)
  const data = groundOf(world,unpack(landscape_share(key,0,1,...at)),at)
  const {step,half,rows}=seating
  data.seat = {step,...unseat(ground_seat(key,step/8,half,0,rows,...at))}
  const {climate}=grid(data), local=nearbyTrees(scatter(data,climate).patches)
  return {
    world:sowing(data)>>>0,
    sample:habitat(data,climate,(x,z)=>elevation(data,x,z),local.feet,local.crowns),
    jobs:input.rows.filter(q=>q.sequence===0 && q.kind==='survey' && q.replied),
  }
}
const {world,sample,jobs} = input ? await actual() : {
  world:1730561950,
  sample(x,z,out,k) {out.set([.1*x+.2*z,.55,.72,.42,.06,.2,0,0,285,.1,.35,.13,.09,.055,.2],k)},
  jobs:[132,82,77,24].flatMap((n,layer)=>Array.from({length:n},(_,k)=>({x:-12+k%6,z:-80+Math.floor(k/6),layer}))),
}
assert.ok(jobs.length)
const orders = jobs.map((q,id)=>{
  if(input)assert.equal(+input.worlds[q.world],world)
  const {x:i,z:j,layer:scale}=q
  const side=block*texels[scale], n=Math.max(steps,side/16)
  const ground=new Float32Array((n+1)**2*channels)
  for(let a=0;a<=n;a++)for(let b=0;b<=n;b++)
    sample(i*side+a*side/n,j*side+b*side/n,ground,(b*(n+1)+a)*channels)
  return {id,world,scale,i,j,n,ground}
})
const engines=[]
for(const name of ['stock','trial','trial','stock'])
  engines.push({name,...await import(pasture.href+'?'+name+engines.length)})
hooks.deregister()
assert.notEqual(engines[0].survey,engines[3].survey)
let expected
const runs = []
for(const {name,survey} of engines){
  const byScale=[0,0,0,0],counts=[0,0,0,0]
  const started=performance.now()
  const answers=orders.map(q=>{
    const begin=performance.now()
    const result=survey(q)
    byScale[q.scale]+=performance.now()-begin
    counts[q.scale]++
    return result
  })
  const elapsed=performance.now()-started
  expected ??= answers
  for(const [i,r] of answers.entries()){
    assert.equal(r.id,i)
    for(const key of ['heights','pixels'])
      assert.deepEqual(new Uint8Array(r[key].buffer),new Uint8Array(expected[i][key].buffer),key+' order '+i)
  }
  runs.push({name,elapsed,counts,byScale})
}
console.log(JSON.stringify({world,source:input?'pass 0 addresses and reconstructed seat habitat':'synthetic dense strip',runs}))
