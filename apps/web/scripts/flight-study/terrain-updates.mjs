// node scripts/flight-study/terrain-updates.mjs OUTPUT.json [dune forest ...]
// A single course per preset. Generate the actual survey and every tile
// before measurement. Track the existing update calls, including CPU reuse.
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
import {sandContact} from '../../src/sandbox/land/contactClimate.ts'

const [output,...sites]=process.argv.slice(2)
if(!output)throw Error('Supply a fresh .json path')
if(!sites.length)sites.push('dune','forest','alpine','ice','badlands')
const course=[[0,0],[8,0],[16,8],[16,16],[40,16],[64,32],[64,56],[108,56],[152,84],[152,128]]
const fields={position:3,normal:3,uv:2,climate:4,grass:4,mineral:4,earth:4,state:4,burnt:4}
const names=Object.keys(fields)
const bits=a=>new Uint32Array(a.buffer,a.byteOffset,a.length)
const sum=a=>a.reduce((s,v)=>s+v,0)
const median=a=>a.slice().sort((a,b)=>a-b)[a.length>>1]
const bytes=257**2*4*sum(Object.values(fields))
function survey(site){
  const query='flight='+site+'&day=7', {setup}=launchParameters(query),world=worldFor(setup)
  if(setup.mission!==site||!world||world.port||world.theme==='ocean')throw Error('Expected an uncut land preset')
  goTo(world)
  const key=JSON.stringify(world),woods=woodland(world)
  const data=groundOf(world,unpack(landscape(key,false,0,0))),base=grid(data)
  const tile=(level,x,z)=>gridTile(ground_tile(key,level,x,z),{level,x,z},woods)
  const {height,addresses}=contactHeights(tile,quads,cell,course)
  const packets=course.map(([x,z])=>{
    const p=unpack(landscape(key,true,x,z))
    assert.equal(p.east.length,257)
    assert.deepEqual([p.east[128],p.south[128]],[x,z])
    return p
  })
  return {query,world,data,base,height,addresses,packets}
}
function populate({data,base,height},packet,prior){
  const high=refine(data,base,packet,height,prior)
  for(let k=0;k<high.heights.length;k++)high.position[3*k+1]=packet.vertices[4*k]
  return high
}

// Inspect the final arrays after both refine() and the ledger overwrite.
// Compare Float32 bits, including signed zero. A byte-fit channel is only
// a diagnostic. WebGL UNORM need not round exactly like a JS division.
function inspect(a,previous,width){
  const values=bits(a),before=previous&&bits(previous)
  let constant=(1<<width)-1,unchanged=constant,byteFit=constant,changed=0
  for(let k=0;k<values.length;k++){
    const c=k%width,flag=1<<c
    if(values[k]!==values[c])constant&=~flag
    if(!before||values[k]!==before[k]){unchanged&=~flag;changed++}
    if(byteFit&flag){
      const v=a[k],b=Math.round(v*255)
      if(b<0||b>255||!Object.is(Math.fround(b/255),v))byteFit&=~flag
    }
  }
  return {constant,unchanged,byteFit,changed}
}
const raw=a=>Buffer.from(a.buffer,a.byteOffset,a.byteLength)
// Rust samples world points on the same quarter-metre lattice. Count both
// matching addresses and matching raw packet values at those addresses.
function overlap(a,b,previous,current){
  const align=(old,next)=>{
    const map=new Int32Array(next.length).fill(-1)
    for(let i=0,j=0;i<next.length&&j<old.length;i++){
      while(old[j]<next[i])j++
      if(old[j]===next[i])map[i]=j
    }
    return map
  }
  const xs=align(a.east,b.east),zs=align(a.south,b.south)
  const p=[bits(a.vertices),bits(a.biomes),new Uint32Array(a.soils.buffer,a.soils.byteOffset,a.soils.byteLength/4)]
  const q=[bits(b.vertices),bits(b.biomes),new Uint32Array(b.soils.buffer,b.soils.byteOffset,b.soils.byteLength/4)]
  const sizes=[4,8,3]
  const old=bits(previous.normal),next=bits(current.normal)
  let shared=0,equal=0,normal=0
  for(let j=0;j<zs.length;j++)if(zs[j]>=0)for(let i=0;i<xs.length;i++)if(xs[i]>=0){
    const u=zs[j]*xs.length+xs[i],v=j*xs.length+i
    let same=true
    for(let f=0;f<sizes.length;f++)for(let c=0;c<sizes[f];c++)
      if(p[f][sizes[f]*u+c]!==q[f][sizes[f]*v+c])same=false
    shared++
    if(same)equal++
    if(old[3*u]===next[3*v]&&old[3*u+1]===next[3*v+1]&&old[3*u+2]===next[3*v+2])normal++
  }
  return {shared,equal,normal,total:xs.length*zs.length}
}
function trial(context,baseline){
  const packets=context.packets,engine=new NullEngine(),scene=new Scene(engine),n=257
  const mesh=new Mesh('Reduced uploads',scene)
  const cache=contactWindow()
  let candidate
  function fill(packet){
    candidate=refine(context.data,context.base,packet,context.height,candidate,cache)
    return cache.keep
  }
  let skip={},calls=0,submitted=0,checked=0
  const climate=[]
  const verify=(reference,p)=>{
    skip=fill(p)
    const start=performance.now()
    const allowed=sandContact(candidate,skip)
    const ms=performance.now()-start
    assert.equal(allowed,sandContact(candidate))
    climate.push({allowed,ms})
    assert.equal(candidate.east,reference.east)
    assert.equal(candidate.south,reference.south)
    for(const k of [...names,'indices','heights']){
      const a=raw(candidate[k]),b=raw(reference[k])
      if(!a.equals(b))throw Error('Contact drift in '+k+' at byte '+a.findIndex((v,i)=>v!==b[i]))
      checked+=a.byteLength
    }
  }
  try{
    verify(populate(context,packets[0],baseline),packets[0])
    bindSurface(mesh,candidate,undefined,true,skip)
    const update=engine.updateDynamicVertexBuffer
    engine.updateDynamicVertexBuffer=function(buffer,data,offset,length){
      submitted+=length??data.byteLength;calls++
      return update.call(this,buffer,data,offset,length)
    }
    const rows=[]
    for(let i=1;i<packets.length;i++){
      const pairs={pasture:candidate.grass,arid:candidate.mineral,earth:candidate.earth,burnt:candidate.burnt}
      const packet=packets[i],before=Object.fromEntries(Object.entries(pairs).map(([k,v])=>[k,v.slice()]))
      verify(populate(context,packet,baseline),packet)
      for(const k in skip)if(skip[k])assert.ok(raw(before[k]).equals(raw(pairs[k])))
      submitted=calls=0
      bindSurface(mesh,candidate,undefined,true,skip)
      assert.equal(calls,names.length-Object.values(skip).filter(Boolean).length)
      rows.push({at:course[i],skip:{...skip},calls,submitted})
    }
    // A nonzero interior vertex and subsequent recovery both need updates.
    const p=packets[0],wet={...p,biomes:p.biomes.slice(),soils:p.soils.slice()}
    const center=128*n+128
    wet.biomes[8*center]=2**-56
    wet.biomes[8*center+5]=wet.biomes[8*center+5]===0?1:0
    wet.soils[12*center]^=255
    wet.soils[12*center+8]^=255
    for(const packet of [wet,p]){
      verify(populate(context,packet,baseline),packet)
      assert.ok(!Object.values(skip).some(Boolean))
    }
    // Keep inspection, byte checking and NullEngine calls outside timings.
    const original=[],proposed=[]
    for(let pass=0;pass<6;pass++)for(const [i,p] of packets.entries()){
      for(let j=0;j<2;j++){
        const old=(pass+i+j)%2===0,start=performance.now()
        if(old)populate(context,p,baseline)
        else fill(p)
        const dt=performance.now()-start
        if(pass&&i)(old?original:proposed).push(dt)
      }
    }
    const metrics={checked,submitted:sum(rows.map(r=>r.submitted))/rows.length,
      skipped:sum(rows.map(r=>bytes-r.submitted))/rows.length,repeats:original.length,
      referenceMs:median(original),candidateMs:median(proposed)}
    const cases=climate.slice(0,packets.length)
    metrics.duneContact=cases.filter(c=>c.allowed).length
    metrics.contactGuardMs=median(cases.slice(1).map(c=>c.ms))
    return {rows,metrics,original,proposed,climate:cases}
  }finally{scene.dispose();engine.dispose()}
}
function study(site){
  const context=survey(site),{world,query,addresses,packets}=context
  const engine=new NullEngine(),scene=new Scene(engine),mesh=new Mesh('Contact surface',scene)
  let calls=0,submitted=0,prior
  const update=engine.updateDynamicVertexBuffer
  engine.updateDynamicVertexBuffer=function(buffer,data,offset,length){
    submitted+=length??data.byteLength;calls++
    return update.call(this,buffer,data,offset,length)
  }
  const rows=[],previous={}
  try{
    for(const [i,packet] of packets.entries()){
      calls=submitted=0
      const start=performance.now()
      const high=populate(context,packet,prior)
      const formed=performance.now()
      bindSurface(mesh,high,undefined,true)
      const bound=performance.now()
      assert.ok(high.nested)
      if(prior){
        assert.equal(calls,names.length)
        assert.equal(submitted,bytes)
        for(const k of [...names,'indices','heights'])assert.equal(high[k],prior[k])
      }
      const common=i?overlap(packets[i-1],packet,previous,high):undefined
      const stats={}
      let sameFields=0,sameChannels=0
      for(const name of names){
        const a=high[name],width=fields[name]
        const s=stats[name]=inspect(a,previous[name],width)
        if(!s.changed)sameFields+=a.byteLength
        for(let c=0;c<width;c++)if(s.unchanged&(1<<c))sameChannels+=a.byteLength/width
        previous[name]??=a.slice()
        previous[name].set(a)
      }
      rows.push({at:course[i],refineMs:formed-start,bindMs:bound-formed,calls,submitted,sameFields,sameChannels,stats,common})
      prior=high
    }
    const moving=rows.slice(1),n=moving.length
    const counts=Object.fromEntries(names.map(k=>[k,moving.filter(r=>!r.stats[k].changed).length]))
    const stable=Object.fromEntries(names.map(k=>[k,moving.reduce((s,r)=>s&r.stats[k].unchanged,15)]))
    const overlapByStride=[8,24,44].map((stride,i)=>{
      const band=moving.slice(3*i,3*i+3),fields=['shared','equal','normal','total']
      return {stride,...Object.fromEntries(fields.map(k=>[k,sum(band.map(r=>r.common[k]))]))}
    })
    const summary={updates:n,bytes,calls:names.length,skipFields:sum(moving.map(r=>r.sameFields))/n,overlapByStride,
      skipChannels:sum(moving.map(r=>r.sameChannels))/n,counts,stable,
      refineMs:median(moving.map(r=>r.refineMs)),bindMs:median(moving.map(r=>r.bindMs))}
    const candidate=trial(context,prior)
    console.log(site,JSON.stringify({...summary,...candidate.metrics}))
    return {query,world,addresses,summary,rows,candidate}
  }finally{scene.dispose();engine.dispose()}
}
initSync({module:readFileSync(new URL('../../src/pkg/gravity_bg.wasm',import.meta.url))})
const studies=sites.map(study)
writeFileSync(output,JSON.stringify({approved:false,course,fields,studies,
  method:'Uncut 257² contact packets with all backing level-zero tiles resident. Actual refine, position rewrite and Babylon bind. Exclude first allocation from moving updates. Mask bit 0 means first channel, bit 1 means second. Counts use exact Float32 bits. Byte fit tests float32(byte / 255) on CPU alone.',
  limits:'Node and NullEngine measure CPU and submission payloads only. Candidate validates all arrays and records actual dynamic update requests in the binder. Timings pair five warmed passes of refinement and ledger rewrite, excluding checks and the binder. No WASM generation times, GPU copies, dynamic camera, chart handoff, excavation or frame times. Fields are measured independently. Channel savings would require a different layout.'},null,2),{flag:'wx'})
