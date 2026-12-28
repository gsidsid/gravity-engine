// Node 24. wood-replay.mjs wood.json [--verify] [--mib=16] > evidence.json
// Replay recorded far-worker traffic. This is separate from close-tree
// selection and the gardener. Keep every accepted atlas write and slot.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { pack } from '../../src/sandbox/genesis/far.ts'
import { WoodPackets, woodPool } from '../../src/sandbox/genesis/woodPackets.ts'
import { woodSummary } from './wood-capture.mjs'

const MiB=1024*1024
const group=b=>b.end[0]+(b.end[2]?' after':!b.end[1]?' warm':'')
const tree=([,species,x,z,height,seed])=>({species,x,z,height,seed})
const bytes=r=>776+16*r[6]
// Keep observed logical slots, replacement order and draw visibility.
// Extra storage holds retired bytes only. Hits would need to remap the
// plot or branch address. This does not grant extra trees a draw.
export function reserve(log,extraBodies,extraLimbs){
  const workers=new Map(),totals={}
  function pool(limit){
    const logical=[],active=new Set(),spare=new Map()
    return (slot,key)=>{
      assert.ok(!active.has(key),'Physical write for already resident tree')
      const hit=spare.delete(key)
      const old=logical[slot]
      if(old!==undefined){
        active.delete(old)
        spare.set(old,true)
        if(spare.size>limit)spare.delete(spare.keys().next().value)
      }
      logical[slot]=key
      active.add(key)
      return hit
    }
  }
  for(const b of log.batches){
    if(!b.end)continue
    if(!workers.has(b.worker))workers.set(b.worker,{body:pool(extraBodies),limb:pool(extraLimbs)})
    const atlas=workers.get(b.worker)
    const t=totals[group(b)]??={bodies:0,limbs:0,bodyHits:0,limbHits:0,avoidedPrefixBytes:0}
    for(const r of b.rows){
      const key=JSON.stringify([b.world,...r.slice(0,6)])
      if(r[7]>=0){
        t.bodies++
        if(atlas.body(r[7],key)){t.bodyHits++;t.avoidedPrefixBytes+=900}
      }
      if(r[8]>=0){
        t.limbs++
        if(atlas.limb(r[8],key)){t.limbHits++;t.avoidedPrefixBytes+=16*r[6]}
      }
    }
  }
  return {extraBodies,extraLimbs,extraPayload:900*extraBodies+3072*extraLimbs,totals}
}
// One survey worker owns its address namespace. Even equal numeric IDs
// cannot hit across worlds, changed roots, or height / species changes.
export function cache(budget){
  let used=0,peak=0
  const rows=new Map()
  function remove(id){
    used-=bytes(rows.get(id).row)
    rows.delete(id)
  }
  return {
    get peak(){return peak},
    get(world,row){
      const e=rows.get(row[0])
      if(!e||e.world!==world)return
      for(let j=1;j<=5;j++)if(!Object.is(e.row[j],row[j]))return
      return e
    },
    store(world,row,packet){
      if(rows.has(row[0]))remove(row[0])
      const n=bytes(row)
      if(n>budget)return
      while(used+n>budget)remove(rows.keys().next().value)
      rows.set(row[0],{world,row,packet})
      used+=n
      peak=Math.max(peak,used)
    },
  }
}

// Contiguous bodies need one padded strip; stop at each atlas row.
// For limbs use the widest live prefix in each contiguous row group.
function strips(b,t){
  const bodies=[],limbs=[]
  for(const row of b.rows){
    const [,,,,,,count,a,l]=row
    if(a>=0)bodies.push(a)
    if(l>=0)limbs.push([l,count])
  }
  bodies.sort((a,b)=>a-b)
  limbs.sort((a,b)=>a[0]-b[0])
  t.writes+=bodies.length+limbs.length
  t.bytes+=900*bodies.length+3072*limbs.length
  t.stripBytes+=900*bodies.length
  for(const [i,k] of bodies.entries()){
    assert.ok(k<4536&&k!==bodies[i-1])
    if(!i||k%56===0||k!==bodies[i-1]+1)t.strips++
  }
  for(let i=0;i<limbs.length;){
    let j=i,wide=0
    do{
      assert.ok(Number.isInteger(limbs[j][0])&&limbs[j][0]<2048&&limbs[j][0]!==limbs[j-1]?.[0])
      wide=Math.max(wide,limbs[j++][1])
    }while(j<limbs.length&&limbs[j][0]===limbs[j-1][0]+1)
    t.strips++
    t.stripBytes+=16*wide*(j-i)
    i=j
  }
}

const scratch=new Uint32Array(192*4)
function compact(g){
  assert.equal(g.count,g.table[3]&65535)
  return {...g,table:g.table.slice(0,4*g.count)}
}
// Shader reads header zero, then i<count and 1+o%(count-1). No
// trailing zero texel is ever required. Check every live word, both
// scalar attributes and the complete unpadded crown against fresh pack.
function check(g,p){
  assert.equal(p.count,g.count)
  assert.equal(p.leaf,g.leaf)
  assert.deepEqual(p.body,g.body)
  assert.deepEqual(p.table,g.table.subarray(0,4*g.count))
  assert.ok(!g.table.subarray(4*g.count).some(Boolean))
  assert.equal(p.table.buffer.byteLength,16*g.count)
}

export function replay(log,mib,verify=false){
  assert.equal(log.version,1)
  assert.deepEqual(log.errors,[])
  assert.ok(Number.isFinite(mib)&&mib>=0&&mib<=128)
  const complete=log.batches.filter(b=>b.end)
  assert.ok(complete.length,'No completed batches')
  const ordered=complete.every(b=>Number.isInteger(b.issued)&&b.received>b.issued)
  const workers=new Map(), pending=new Map(), totals={}
  const pool={...woodPool(),budget:mib*MiB,limit:mib*1024}
  const events=complete.flatMap((b,i)=>[
    {seq:ordered?b.issued:i*2,b,issue:true},{seq:ordered?b.received:i*2+1,b,issue:false}
  ]).sort((a,b)=>a.seq-b.seq)
  let referenceMs=0,candidateMs=0,checked=0
  for(const {b,issue} of events){
    const {worker,world,rows}=b
    let state=workers.get(worker)
    if(!state){
      state={world,client:new WoodPackets(pool),peak:0,worker:cache(mib*MiB),active:new Set()}
      workers.set(worker,state)
    }
    assert.equal(world,state.world,'Unexpected world change within one worker')
    const t=totals[group(b)]??={requests:0,workerHits:0,clientHits:0,allHitBatches:0,
      baseline:0,workerTransfer:0,clientTransfer:0,writes:0,bytes:0,strips:0,stripBytes:0}
    if(issue){
      assert.ok(rows.length&&rows.length<=24&&Number.isFinite(world))
      pending.set(b,rows.map(row=>{
        assert.ok(row.length===9&&row.every(Number.isFinite)&&row[6]>=1&&row[6]<=192)
        assert.ok(!state.active.has(row[0]),'Duplicate in-flight ID')
        state.active.add(row[0])
        return state.client.get(row[0],tree(row))
      }))
      continue
    }
    const hits=pending.get(b)
    pending.delete(b)
    if(b.sizes){
      assert.equal(b.sizes.length,rows.length)
      assert.equal(b.bytes,b.sizes.reduce((a,v)=>a+v,0))
      b.sizes.forEach((n,j)=>assert.ok(n===3848||n===bytes(rows[j])||n===0&&b.cached.includes(j)))
    }else assert.equal(b.bytes,rows.length*3848)
    t.baseline+=rows.length*3848
    if(hits.every(Boolean))t.allHitBatches++
    strips(b,t)
    const payload=[],references=[]
    let start
    if(verify){
      start=performance.now()
      for(const r of rows)references.push(pack(tree(r),world))
      referenceMs+=performance.now()-start
      start=performance.now()
    }
    for(const [i,r] of rows.entries()){
      assert.ok(state.active.delete(r[0]))
      t.requests++
      if(state.worker.get(world,r))t.workerHits++
      state.worker.store(world,r)
      t.workerTransfer+=bytes(r)
      if(hits[i])t.clientHits++
      else t.clientTransfer+=bytes(r)
      if(verify)payload.push(hits[i]?null:compact(pack(tree(r),world,scratch)))
    }
    if(verify)candidateMs+=performance.now()-start
    // Simulate transfer of just the misses. An immutable hit is pinned
    // while earlier replies can evict its cache entry. Reply order and
    // the original list of IDs are preserved, even for all-hit batches.
    const received=verify?structuredClone(payload,{transfer:payload.flatMap(p=>
      p?[p.body.buffer,p.table.buffer]:[])}):[]
    for(const [i,r] of rows.entries()){
      const p=hits[i]??received[i]
      if(verify){
        assert.equal(p.count,r[6])
        check(references[i],p)
        checked++
      }
      // Fast sensitivity runs need only the recorded byte lengths.
      state.client.put(r[0],tree(r),p??{
        body:{buffer:{byteLength:776}},table:{buffer:{byteLength:16*r[6]}}})
      assert.ok(pool.used<=pool.budget&&pool.count<=pool.limit)
      state.peak=Math.max(state.peak,state.client.bytes)
    }
  }
  assert.equal(pending.size,0)
  return {mib,ordered,peakPerWorker:[...workers.values()].map(w=>w.peak),totals,
    verify:verify?{checked,referenceMs,candidateMs}:undefined}
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const [file,...flags]=process.argv.slice(2)
  const log=JSON.parse(readFileSync(file,'utf8'))
  const target=Number(flags.find(s=>s.startsWith('--mib='))?.slice(6)??16)
  const runs=[...new Set([0,4,8,12,16,24,32,target])].map(n=>replay(log,n,n===target&&flags.includes('--verify')))
  const dormant=[1,2,3].map(n=>reserve(log,4536*n,1536*n))
  console.log(JSON.stringify({observed:woodSummary(log),incomplete:log.batches.filter(b=>!b.end).length,runs,dormant,
    reserveScope:'Hypothetical inactive GPU rows. Fixed logical admissions and removals, independent extra body and limb pools, no work on future arrivals. Excludes texture limits, root remapping and any other GPU costs. No change to actual residency.',
    scope:'Worker hits retain private immutable packets but still return compact copies. Client hits return an ID only. Counts use completed batches only, with unchanged observed demand and atlas assignments. Payload bytes exclude identifiers, wrappers, pinned outstanding batches and metadata. When ordered=false, issue and receive are modeled in FIFO succession. Verification times cover Node packing loops only, exclude transfer, GL and frame scheduling, and are not FPS.'},null,2))
}
