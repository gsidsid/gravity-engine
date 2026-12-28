// node scripts/flight-study/terrain-regroup.mjs OUTPUT.json [forest dune ...]
// node scripts/flight-study/terrain-regroup.mjs OUTPUT.json --flight=RUN/timed.json
// CPU and submission experiment only. This is not connected to a renderer.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {NullEngine} from '@babylonjs/core/Engines/nullEngine.js'
import {Scene} from '@babylonjs/core/scene.js'
import {Mesh} from '@babylonjs/core/Meshes/mesh.js'
import {initSync,ground_tile,landscape} from '../../src/pkg/gravity.js'
import {goTo} from '../../src/sandbox/simulation/body.ts'
import {worldFor} from '../../src/sandbox/simulation/worlds.ts'
import {launchParameters} from '../../src/sandbox/simulation/launch.ts'
import {unpack} from '../../src/sandbox/simulation/survey.ts'
import {groundOf} from '../../src/sandbox/land/groundwork.ts'
import {grid} from '../../src/sandbox/land/field.ts'
import {gridTile,woodland,quads,cell} from '../../src/sandbox/land/tile.ts'
import {refine} from '../../src/sandbox/land/detail.ts'
import {bindSurface} from '../../src/sandbox/berths/foundations.ts'
import {contactHeights} from './terrain-heights.mjs'
import {contactWindow} from '../../src/sandbox/land/contact.ts'

const [file,...sites] = process.argv.slice(2)
if (!file) throw Error('Supply a fresh .json path')
const route = sites[0]?.startsWith('--flight=') ? JSON.parse(readFileSync(sites.shift().slice(9),'utf8')) : null
if (route) {
  assert.ok(!sites.length && route.done && !route.errors.length && route.mode==='timed' &&
    route.steps>=9 && route.frames.length===route.steps+1 && ['forest','dune'].includes(route.site))
  sites.push(route.site)
}
if (!sites.length) sites.push('forest','dune','alpine','ice','badlands')
// Use snapped ship samples for a given flight, not a claim about the
// exact timing or coordinates of asynchronous worker replies.
const course = route ? Array.from({length:10},(_,i)=>{
  const frame = route.frames[Math.round(i*route.steps/9)]
  assert.deepEqual(frame.chart,route.origin.place)
  assert.ok(frame.offset.length===2 && frame.offset.every(Number.isFinite))
  return frame.offset.map(v=>4*Math.round(v/4)||0)
}) : [[0,0],[8,0],[16,8],[16,16],[40,16],[64,32],[64,56],[108,56],[152,84],[152,128]]
assert.equal(new Set(course.map(String)).size,course.length)
const bits = a => new Uint32Array(a.buffer,a.byteOffset,a.length)
const fields = ['climate','grass','earth','state']
const flags = ['climate','pasture','earth','state']
const median = a => a.slice().sort((x,y)=>x-y)[a.length>>1]
const mean = a => a.reduce((x,y)=>x+y,0)/a.length

// One packer per mesh. A is always sent. For the other three, compare
// every final word, after all interpolation, including the rim and -0.
// Position, normals, UV, mineral, burnt and indices keep the existing path.
function packer(n) {
  const arrays = Object.fromEntries(fields.map(k=>[k,new Float32Array(n)]))
  const [A,B,C,D] = fields.map(k=>bits(arrays[k]))
  let first = true
  return function pack(high,keep) {
    const u = bits(high.climate), g = bits(high.grass), e = bits(high.earth), s = bits(high.state)
    let b = first, c = first, d = first
    for (let k=0;k<n;k+=4) {
      A[k]=u[k]; A[k+1]=u[k+2]; A[k+2]=s[k+2]; A[k+3]=s[k+3]
      if (B[k]!==u[k+3] || B[k+1]!==g[k+1] || B[k+2]!==g[k+2] || B[k+3]!==e[k]) {
        b=true
        B[k]=u[k+3]; B[k+1]=g[k+1]; B[k+2]=g[k+2]; B[k+3]=e[k]
      }
      if (C[k]!==u[k+1] || C[k+1]!==g[k] || C[k+2]!==g[k+3] || C[k+3]!==s[k+1]) {
        c=true
        C[k]=u[k+1]; C[k+1]=g[k]; C[k+2]=g[k+3]; C[k+3]=s[k+1]
      }
      if (D[k]!==e[k+1] || D[k+1]!==e[k+2] || D[k+2]!==e[k+3] || D[k+3]!==s[k]) {
        d=true
        D[k]=e[k+1]; D[k+1]=e[k+2]; D[k+2]=e[k+3]; D[k+3]=s[k]
      }
    }
    first = false
    return {source:{...high,...arrays},skip:{...keep,pasture:!b,earth:!c,state:!d}}
  }
}

// Independent inverse. A GPU version would have to perform exactly
// these swizzles in every pass that consumes the four attributes.
function verify(high,{source,skip},last={}) {
  const [a,b,c,d] = fields.map(k=>bits(source[k]))
  const [u,g,e,s] = fields.map(k=>bits(high[k]))
  for (let k=0;k<u.length;k+=4) {
    if (u[k]!==a[k] || u[k+1]!==c[k] || u[k+2]!==a[k+1] || u[k+3]!==b[k] ||
        g[k]!==c[k+1] || g[k+1]!==b[k+1] || g[k+2]!==b[k+2] || g[k+3]!==c[k+2] ||
        e[k]!==b[k+3] || e[k+1]!==d[k] || e[k+2]!==d[k+1] || e[k+3]!==d[k+2] ||
        s[k]!==d[k+3] || s[k+1]!==c[k+3] || s[k+2]!==a[k+2] || s[k+3]!==a[k+3])
      throw Error('Inverse failed at '+k/4)
  }
  for (const [i,name] of fields.entries()) {
    const data = Buffer.from(source[name].buffer)
    if (skip[flags[i]]) assert.ok(last[name]?.equals(data),'Wrong skip '+name)
    last[name] = Buffer.from(data)
  }
}

function controls() {
  const pack = packer(12), last = {}
  const high = Object.fromEntries(fields.map(k=>[k,new Float32Array(12)]))
  const check = () => {
    const out = pack(high,{})
    verify(high,out,last)
    return flags.filter(k=>!out.skip[k]).length
  }
  assert.equal(check(),4)
  assert.equal(check(),1)
  for (const name of fields) for (let k=0;k<12;k++) {
    high[name][k] = -0
    const a = check()
    bits(high[name])[k] = 1
    assert.equal(check(),a)
    high[name][k] = 0
    assert.equal(check(),a)
    assert.equal(check(),1)
  }
}

function study(site) {
  const query = 'flight='+(route?.query ?? site+'&day=7'), {setup} = launchParameters(query), world = worldFor(setup)
  if (setup.mission!==site || !world || world.port || world.theme==='ocean') throw Error('Expected uncut land')
  if (route) assert.deepEqual(world.place,route.origin.place)
  goTo(world)
  const key = JSON.stringify(world), woods = woodland(world)
  const data = groundOf(world,unpack(landscape(key,false,0,0))), base = grid(data)
  const tile = (level,x,z)=>gridTile(ground_tile(key,level,x,z),{level,x,z},woods)
  const {height} = contactHeights(tile,quads,cell,course)
  const packets = course.map(([x,z])=>unpack(landscape(key,true,x,z)))
  for (const [i,p] of packets.entries()) assert.deepEqual([p.east[128],p.south[128]],course[i])
  const engine = new NullEngine(), scene = new Scene(engine)
  const update = engine.updateDynamicVertexBuffer
  let bytes = 0
  engine.updateDynamicVertexBuffer = function(buffer,data,offset,length) {
    bytes += length ?? data.byteLength
    return update.call(this,buffer,data,offset,length)
  }
  const entries = 4*257**2
  function run(regroup) {
    const mesh = new Mesh('Contact',scene), ledger = contactWindow(), last = {}
    const pack = regroup ? packer(entries) : undefined
    let high
    return (packet,check) => {
      bytes = 0
      const t0 = performance.now()
      high = refine(data,base,packet,height,high,ledger)
      const t1 = performance.now()
      const result = pack ? pack(high,ledger.keep) : {source:high,skip:ledger.keep}
      const t2 = performance.now()
      bindSurface(mesh,result.source,undefined,true,result.skip)
      const t3 = performance.now()
      if (check) {
        assert.ok(high.nested && high.state.length===entries && mesh.getIndices()===high.indices)
        if (pack) verify(high,result,last)
        for (const [i,name] of fields.entries()) assert.ok(
          Buffer.from(mesh.getVertexBuffer(flags[i]).getData().buffer).equals(Buffer.from(result.source[name].buffer)))
      }
      return {ms:t3-t0,pack:t2-t1,bind:t3-t2,bytes,skip:{...result.skip}}
    }
  }
  try {
    const raw = run(false), packed = run(true), before = [], after = [], delta = [], rows = []
    for (let pass=0;pass<7;pass++) for (const [i,p] of packets.entries()) {
      let a,b
      if ((pass+i)%2) { a=raw(p,!pass); b=packed(p,!pass) }
      else { b=packed(p,!pass); a=raw(p,!pass) }
      if (!pass && i) rows.push({at:course[i],before:a.bytes,after:b.bytes,skip:b.skip})
      if (pass>=2 && i) { before.push(a); after.push(b); delta.push(b.ms-a.ms) }
    }
    const stats = a=>({ms:median(a.map(r=>r.ms)),bindMs:median(a.map(r=>r.bind)),
      packMs:median(a.map(r=>r.pack)),bytes:mean(a.map(r=>r.bytes))})
    const summary = {site,before:stats(before),after:stats(after),pairedDeltaMs:median(delta),samples:delta.length}
    console.log(JSON.stringify(summary))
    return {query,rows,summary,before,after}
  } finally { scene.dispose(); engine.dispose() }
}
initSync({module:readFileSync(new URL('../../src/pkg/gravity_bg.wasm',import.meta.url))})
controls()
writeFileSync(file,JSON.stringify({course,studies:sites.map(study),extraCPUBytes:16*257**2*4,
  limits:'Node, NullEngine, one uncut course per site. Byte counts are requested dynamic updates. Time includes CPU refill, optional repack and bind. Excludes GPU transfers, work at draw, shader cost and frame pacing. No visual or hardware result.'}),{flag:'wx'})
