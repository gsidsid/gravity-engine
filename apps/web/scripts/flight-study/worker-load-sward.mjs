// Node 24. First run worker-load.mjs ... --capture. Then use
// node worker-load-sward.mjs /tmp/sward-before.ts FRESH_DIR/capture.jsonl
// Omitting the capture runs synthetic parity only. No timing is published
// if a result differs, even from the original browser reply.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { registerHooks,stripTypeScriptTypes } from 'node:module'
import { root } from '../../src/sandbox/genesis/exact.ts'
import * as next from '../../src/sandbox/genesis/sward.ts'
import * as now from '../../src/sandbox/genesis/pasture.ts'

const [before,log]=process.argv.slice(2)
assert.ok(before,'Expected the original sward.ts, optionally followed by capture.jsonl')
const source=new URL('../../src/sandbox/genesis/sward.ts',import.meta.url)
const prior=readFileSync(before,'utf8')
assert.notEqual(prior,readFileSync(source,'utf8'),'Baseline and candidate source must differ')
const sward=source.href+'?before',pasture=new URL('./pasture.ts?before',source).href
// Resolve old imports relative to the same source directory. Only the old
// sward implementation and the old worker's module-local caches differ.
let wired=0
const hooks=registerHooks({
  resolve(specifier,context,resolve){
    if(context.parentURL===pasture&&specifier==='./sward.ts'){
      wired++
      return {shortCircuit:true,url:sward}
    }
    return resolve(specifier,context)
  },
  load(url,context,load){
    if(url===sward)return {shortCircuit:true,format:'module',source:stripTypeScriptTypes(prior)}
    return load(url,context)
  }
})
const old=await import(sward),was=await import(pasture)
hooks.deregister()
assert.equal(wired,1,'Old worker did not bind to the saved sward source')
assert.notEqual(old.canopy,next.canopy)
assert.notEqual(was.survey,now.survey)

let checks=0,empty=0,living=0
for(const seed of [1,17,4101,0xffffffff]){
  for(const kinds of [undefined,[],['grass'],['moss','herb','creeper']]){
    const a=old.turf(root(seed),kinds),b=next.turf(root(seed),kinds)
    for(let i=0;i<192;i++){
      const x=(i%31-17)*.8125,z=((i*43)%127-61)*1.5
      const s={height:i-30,slope:[0,0,.1,1.7][i%4],sx:0,sz:0,kelvin:[240,273,283,293,308,345][(i>>1)%6],
        moist:[0,.4,.5,.82][(i>>2)%4],light:i%5?1:.15,soil:i%7 ? .7 : 0,frozen:i%9?0:1,
        pool:i%11?0:1,sand:0,fresh:0,stone:i%5 ? .1 : 1,clay:.2,shed:i%8 ? .05 : 1,
        worn:i%9?0:1,tone:[-.0,.13,.27],sere:i%3*.5}
      const goals=old.stand(a,s,x,z)
      if(a.grasses.length && goals.fit===0)empty++
      if(goals.grassy>0)living++
      const strew=i%2?undefined:t=>[t[0],t[1]+.125,-0]
      assert.deepEqual(next.canopy(b,s,s.tone,x,z,strew),old.canopy(a,s,s.tone,x,z,strew))
      checks++
    }
  }
}
assert.ok(empty && living)
const bytes=a=>ArrayBuffer.isView(a)?Buffer.from(a.buffer,a.byteOffset,a.byteLength):Buffer.from(a)
function packet(engine,{kind,q}){
  return kind==='survey'?engine.survey(q):engine.sowFar(q)
}
function arrays(kind,v){
  return kind==='survey'?[v.pixels,v.heights]:[v.blades,v.ranks,...(v.sight?[v.sight.counts]:[])]
}
function verify(job,r){
  const {q,kind,expected,fields}=job
  assert.equal(r.id,q.id)
  if(kind==='afar'){
    assert.equal(r.level,q.ring)
    assert.equal(r.count*16,r.blades.byteLength)
    assert.equal(r.sight?.minimum,fields)
  }else{
    assert.equal(r.pixels.byteLength,1024)
    assert.equal(r.heights.byteLength,64)
  }
  const out=arrays(kind,r)
  assert.equal(out.length,expected.length)
  for(let i=0;i<out.length;i++)assert.ok(bytes(out[i]).equals(expected[i]),'Changed '+kind+' #'+q.id+' output '+i)
}
let generated=0
for(const world of [1,4101,0xffffffff]){
  for(const kind of ['survey','afar'])for(let scale=0;scale<(kind==='afar'?5:4);scale++){
    const n=scale===3?8:4, ground=new Float32Array((n+1)**2*15)
    for(let k=0;k<ground.length/15;k++)
      ground.set([world===1?0:k*.024,.55,.8,world===4101?0:.54,.13,.1,0,0,
        world===4101?240:286,.1,.31,.06,.04,.02,.27],k*15)
    const q={id:++generated,world,i:scale-2,j:-scale,n,ground}
    if(kind==='afar')Object.assign(q,{ring:scale,minimum:scale%2 ? .00015 : undefined})
    else q.scale=scale
    const job={q,kind}
    const a=packet(was,job)
    verify({...job,expected:arrays(kind,a).map(bytes),fields:a.sight?.minimum},packet(now,job))
  }
}

const summary={checks,empty,living,generated,captured:0,partial:false,passes:{}}
function decode(s) {
  assert.equal(typeof s,'string')
  const raw=Buffer.from(s,'base64')
  assert.equal(raw.toString('base64'),s)
  return raw
}
function floats(s,expected,clearance=false) {
  const raw=decode(s)
  assert.equal(raw.length,expected*4)
  const values=new Float32Array(raw.buffer,raw.byteOffset,expected)
  assert.ok(values.every(v=>Number.isFinite(v)||clearance&&v===Infinity))
  return values
}
function capture(o){
  const {world,i,j,id,kind,n,m,minimum,scale,sequence,index,fields}=o
  assert.ok(kind==='survey'||kind==='afar')
  assert.ok([world,i,j,id,n,scale,sequence,index].every(Number.isSafeInteger))
  assert.ok(index>0 && sequence>=0 && n>0 && n<=256 && scale>=0 && scale<(kind==='survey'?4:5))
  assert.ok(minimum===undefined||Number.isFinite(minimum)&&minimum>0)
  const q={world,i,j,id,n,ground:floats(o.input,(n+1)**2*15)}
  if(kind==='survey')q.scale=scale
  else Object.assign(q,{ring:scale,minimum})
  if(m!==undefined){
    assert.ok(kind==='afar'&&Number.isSafeInteger(m)&&m>0&&m<=1024)
    q.room={m,metres:floats(o.room,(m+1)**2,true)}
  }else assert.equal(o.room,'')
  const expected=o.arrays.map(decode)
  assert.equal(o.bytes,q.ground.byteLength+(q.room?.metres.byteLength??0)+expected.reduce((s,a)=>s+a.length,0))
  summary.passes[sequence]=(summary.passes[sequence]??0)+1
  return {kind,q,expected,fields}
}
const jobs=[]
if(log){
  const lines=readFileSync(log,'utf8').split('\n')
  if(lines.at(-1)==='')lines.pop()
  else {
    // The capture only appends newline-terminated records. Never accept
    // a truncated final object or charge its pass to the timing sample.
    summary.partial=true
    lines.pop()
  }
  for(const line of lines)jobs.push(capture(JSON.parse(line)))
  assert.ok(jobs.length||summary.partial,'No complete captures')
}
for(const job of jobs){
  verify(job,packet(was,job))
  verify(job,packet(now,job))
}
summary.captured=jobs.length
if(jobs.length&&!summary.partial){
  summary.paired={}
  for(const kind of ['survey','afar']){
    const slice=jobs.filter(j=>j.kind===kind)
    if(!slice.length)continue
    const r={n:slice.length,prior:[],candidate:[]}
    for(const name of ['prior','candidate','candidate','prior']){
      const engine=name==='prior'?was:now
      const begin=performance.now()
      const replies=slice.map(j=>packet(engine,j))
      const elapsed=performance.now()-begin
      replies.forEach((reply,i)=>verify(slice[i],reply))
      r[name].push(elapsed)
    }
    r.savedFraction=1-(r.candidate[0]+r.candidate[1])/(r.prior[0]+r.prior[1])
    summary.paired[kind]=r
  }
}
summary.scope='Exact packed outputs for complete captures and strict unrounded canopy comparisons. Timings in milliseconds per captured subset on this Node host, no frame-rate inference.'
console.log(JSON.stringify(summary))
