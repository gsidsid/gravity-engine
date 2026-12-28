import test from 'node:test'
import assert from 'node:assert/strict'
import {createServer} from 'vite'
import {rateShader,rateProof,splitMasks} from './terrain-rate-page.mjs'
import {heldSource,ratePlan,rateResult} from './terrain-rate.mjs'
import {cubeProof,cubeSource} from './terrain-rate-cube.mjs'

test('injection follows coverage and real depth seed and leaves non-land programs alone',async()=>{
  const server=await createServer({configFile:false,appType:'custom',logLevel:'error',server:{middlewareMode:true,hmr:false,watch:null},optimizeDeps:{noDiscovery:true}})
  try {
    const load=file=>server.ssrLoadModule('/src/sandbox/'+file+'.ts')
    const input=(await load('light/ground')).ground(await load('land/ground')).fragmentSource
    assert.equal(rateShader(input),undefined)
    assert.equal(rateShader('#define TILED\nvoid main(){}'),undefined)
    for(const tag of ['#define TILED','#define CONTACT_GROUND\n#define PRIME_CONTACT']) {
      const text=tag+'\n'+input.replaceAll('gl_FragColor','outputColor')
      const patched=rateShader(text),i=patched.indexOf('if(studyRate.x')
      assert.ok(i>0&&patched.indexOf('discard;')>0&&patched.lastIndexOf('discard;')<i)
      assert.ok(patched.indexOf('if(contactDepthOnly!=0)')<i)
      assert.ok(patched.includes('outputColor=vec4(0.);return;'))
      assert.ok(patched.includes('glimpse.a<=0.'))
      assert.ok(patched.includes('studyTiles[i>>7][(i>>5)&3]'))
      assert.ok(patched.indexOf('if(eligible&&rank>=studyRate.y)')<patched.indexOf('bool shortRay='))
      const reflected=rateShader(text,true)
      assert.ok(reflected.includes('if(studyRate.x!=0 && glimpse.a>0.)'))
      assert.ok(reflected.includes('outputColor=vec4(shortRay?1.:0.,'))
      assert.throws(()=>rateShader(text+'discard;'),/coverage/)
      assert.throws(()=>rateShader(patched),/coverage/)
    }
  } finally {await server.close()}
})

test('replay instruments the terminal primary group once',()=>{
  const content=heldSource({site:'forest',query:'forest&day=7'},60,ratePlan(),2)
  assert.doesNotThrow(()=>new Function(content))
  assert.equal(content.match(/return \(function ratesHeld/g).length,1)
  assert.ok(content.indexOf('const restore=(function saveSeed')<content.indexOf('read(original)'))
  assert.throws(()=>ratePlan(4))
})

test('cube mode uses one actual scheduled face with no primary handler',()=>{
  const content=cubeSource({site:'dune',query:'dune',cube:true,face:2},6,ratePlan(),2)
  assert.doesNotThrow(()=>new Function(content))
  assert.ok(content.includes('if(active!==face)return'))
  assert.equal(content.includes('function hiddenPage'),false)
  const base=new Uint8Array(16*8*4).fill(255),witness=base.slice()
  witness.set([255,255,255,0],0)
  witness.set([0,0,255,0],32)
  const {coverage,verify}=cubeProof(16,8,base,witness)
  assert.deepEqual(coverage,{other:126,contact:1,tile:1,close:1,remote:1})
  const partial=base.slice(),half=ratePlan().find(a=>a.key==='keep50')
  partial.set([0,0,255,0],32)
  assert.deepEqual(verify(partial,half),{close:0,remote:1})
  partial[9]--
  assert.throws(()=>verify(partial,half),/Unexpected cube/)
  witness[9]--
  assert.throws(()=>cubeProof(16,8,base,witness),/Invalid reflected/)
})

function attachments(n){
  return [new Float32Array(n*4),...Array.from({length:4},()=>new Uint8Array(n*4))]
}
test('whole-cell eligibility preserves both winners on a quad straddling 400 m',()=>{
  const w=24,h=8,n=w*h,base=attachments(n)
  for(let i=0;i<n;i++)base[3][4*i+3]=1
  const witness=structuredClone(base)
  for(let i=0;i<n;i++){
    witness[3].set([i%w<=8?255:0,0,255,255],4*i)
    witness[2].set([255,0,255,255],4*i)
  }
  const {masks,verify}=rateProof(w,h,base,witness)
  assert.deepEqual(masks.eligible,{close:64,remote:64})
  assert.equal(masks.close[0],1)
  assert.equal(masks.remote[0],4)
  const get=key=>ratePlan().find(a=>a.key===key)
  const trial=structuredClone(base)
  for(let i=0;i<n;i++)if(i%w<8)for(const k of [2,3])trial[k].set(witness[k].subarray(i*4,i*4+4),i*4)
  assert.deepEqual(verify(trial,get('close0')),{close:64,remote:0})
  assert.deepEqual(verify(witness,get('keep0')),{close:72,remote:120})
  trial[1][9*4]++
  assert.throws(()=>verify(trial,get('close0')),/retained.*"mixed":1/)
})

test('tile mask at packed word edges and a non-aligned screen edge',()=>{
  const w=1280,h=718,field=new Uint8Array(w*h)
  for(const tile of [31,32,127,128])field[8*tile]=1
  field[field.length-1]=2
  const m=splitMasks(w,h,field)
  assert.equal(m.span,8)
  assert.equal(m.stride,160)
  assert.deepEqual([...m.close.slice(0,5)],[2**31,1,0,2**31,1])
  assert.equal(m.remote[449],2**31)
  assert.deepEqual(m.eligible,{close:4,remote:1})
})
test('signed zeros, depth changes, invalid witnesses, wrong tiles and changes outside the domain fail',()=>{
  const w=16,h=16,original=attachments(w*h)
  const z=new Float32Array(original[4].buffer)
  z[0]=1
  original[3][7]=9
  for(let i=2;i<w*h;i++) original[3][i*4+3]=1
  const paint=(a,i)=>{
    a[3].set([i<128?255:0,0,255,255],4*i)
    a[2].set([255,0,255,255],4*i)
  }
  const marked=structuredClone(original)
  for(let i=2;i<w*h;i++) paint(marked,i)
  const {verify,coverage}=rateProof(w,h,original,marked)
  assert.deepEqual(coverage,{close:126,remote:128,contact:0,tile:254,sky:1,ship:1,other:0})
  const arms=ratePlan(),get=k=>arms.find(a=>a.key===k)
  assert.deepEqual(verify(original,get('noop')),{close:0,remote:0})
  assert.deepEqual(verify(marked,get('keep0')),{close:126,remote:128})
  const partial=structuredClone(original)
  for(let y=0;y<h;y++)for(let x=0;x<w;x++)if((x<8)!==(y<8))paint(partial,w*y+x)
  assert.deepEqual(verify(partial,get('keep50')),{close:64,remote:64})
  assert.throws(()=>verify(partial,get('remote50')),/retained/)
  assert.throws(()=>verify(partial,get('keep0')),/bypassed/)
  for(const i of [0,1,2]) {
    const bad=structuredClone(original)
    bad[0][i*4]=-0
    assert.throws(()=>verify(bad,get('noop')),i===2?/retained/:/foreign/)
  }
  const changed=structuredClone(marked)
  changed[4][211]++
  assert.throws(()=>verify(changed,get('keep0')),/Depth/)
  paint(marked,1)
  assert.throws(()=>rateProof(w,h,original,marked),/Non-terrain/)
})

test('a valid treatment reports independent clocks and only complete matched pairs',()=>{
  const plan=ratePlan()
  const arms=plan.map((p,i)=>({...p,cut:{close:2*(4-p.close),remote:2*(4-p.remote)},
    rounds:[(i%2?[true,false,false,true]:[false,true,true,false]).map(trial=>
      ({trial,wallMs:trial?9:12,submitMs:1,gpuMs:trial?7:11}))]}))
  const log={plan,rounds:1,gpu:'hardware',routeErrors:[],at:6,options:{site:'dune',query:'dune'},
    frame:{mission:'dune',theme:'dune',index:6,tiles:{covered:true},level:2,requested:2,active:true,
      low:true,whole:true,view:[1],projection:[1],render:[4,4],output:[4,4]},viewport:{width:4,height:4},
    report:{done:true,errors:[],size:[4,4],families:{TILED:1},rate:{timer:true,linked:1,programs:[{calls:1}],
      restored:true,pending:0,split:{span:8,eligible:{close:8,remote:8}},
      coverage:{close:8,remote:8,contact:0,tile:16,sky:0,ship:0,other:0},arms}}}
  const pair=rateResult(log).keep50.pairs[0]
  assert.equal(pair.gpuSaved,4)
  assert.equal(pair.wallSaved,3)
  const probe=structuredClone(log)
  Object.assign(probe.options,{cube:true,face:2,steps:12})
  Object.assign(probe.report,{cube:true,requested:6,at:8,seen:[[7,4],[8,2]],face:2,depthBits:16,origin:[0,0,0],size:[64,64]})
  probe.report.rate.coverage.other=64*64-16
  probe.frame.index=8
  assert.equal(rateResult(probe).keep50.pairs[0].wallSaved,3)
  probe.report.seen.pop()
  assert.throws(()=>rateResult(probe),/Unverified cube face/)
  const failed=structuredClone(log),rejected=failed.report.rate.arms.find(a=>a.key==='close50')
  rejected.rejected={stage:'after',error:'Bad retained pixel'}
  assert.throws(()=>rateResult(failed,true),/Rejected/)
  rejected.rounds=[]
  assert.throws(()=>rateResult(failed),/Rejected/)
  assert.equal(rateResult(failed,true).close50,undefined)
  assert.equal(rateResult(failed,true).keep50.pairs[0].gpuSaved,4)
  const noop=failed.report.rate.arms[0]
  noop.rejected=rejected.rejected
  noop.rounds=[]
  assert.throws(()=>rateResult(failed,true),/Rejected noop/)
  for(const edit of [
    r=>r.report.rate.disjoint=true,r=>r.report.rate.pending=1,r=>r.report.rate.restored=false,
    r=>r.report.rate.split.eligible.close--,
    r=>r.report.rate.arms[0].cut.remote=1,r=>r.report.rate.arms[0].rounds[0].pop(),
    r=>r.report.rate.arms[0].rounds[0][1].gpuMs=NaN,r=>r.frame.tiles.covered=false,
  ]){
    const bad=structuredClone(log)
    edit(bad)
    assert.throws(()=>rateResult(bad))
  }
})
