import assert from 'node:assert/strict'
import test from 'node:test'
import {runInNewContext} from 'node:vm'
import {readFileSync} from 'node:fs'
import {recordAlpine,summarizeAlpine} from './terrain-alpine.mjs'
import {alpineInstaller} from './terrain-alpine-webgl.mjs'

test('annual mean, ground water, forest and tundra stay live in the production shader replay',()=>{
  const read=path=>readFileSync(new URL('../../src/sandbox/'+path+'.ts',import.meta.url),'utf8')
  const result=[read('land/ground'),read('land/arctic'),read('light/ground')].join('\n')
  for(const keep of ['float yearly(){return 200.+127.5*lasting.w;}','mounded(biome.x,marshy)',
    'tundra(p.xz','heathAt(home.p','forestRoof(p.xz','mereAt(p.xz','if(mantle.x+mantle.y>0.'])
    assert(result.includes(keep),keep)
  const install=alpineInstaller().toString()
  assert(install.includes("present:link('present'),alpine:link('alpine')"))
  assert(install.includes("variant==='alpine'?data.alpineDefine:data.define"))
  assert(install.includes('const code=fragment?source.fragmentSource:source.vertexSource'))
  assert(install.includes('delta.physical=contactDifferences(a,b,empty'))
})

test('only passing ordinary tiled draws above 272 K can replace the shorter shader',()=>{
  const eligible={ordinary:true,contact:false,lowK:272.5,desert:19/255,lava:4/255,clay:4/255,ice:75/255,snow:0}
  const packets=[eligible,{...eligible,lowK:272},{...eligible,ordinary:false},{...eligible,contact:true}]
  const draw=(packet,variant='NO_DESERT_TILE',passed=true)=>({packet,mode:'zoom',target:'main',variant,passed})
  const {groups}=summarizeAlpine({packets,draws:[draw(0),draw(1),draw(2),draw(3),draw(0,'ALPINE_TILE'),
    draw(0,'general'),draw(0,'NO_DESERT_TILE',null),draw(0,'NO_DESERT_TILE',false)]})
  const t=groups['zoom/main/tile']
  assert.deepEqual([t.passed,t.unknown,t.ordinary,t.alpine,t.replaceable,t.specialized],[5,1,4,3,1,1])
  assert.equal(groups['zoom/main/contact'].alpine,0)
})

test('inspect live tile fields including a replacement parent and a mutable contact buffer',()=>{
  const window={__routeLog:{mode:'timed',frames:[{}]}}
  runInNewContext('('+recordAlpine.toString()+')()', {window,Float32Array,Uint8Array,ArrayBuffer})
  let ready=false
  const gl={QUERY_RESULT_AVAILABLE:1,QUERY_RESULT:2,ANY_SAMPLES_PASSED:3,
    createQuery:()=>({}),beginQuery(){},endQuery(){},deleteQuery(){},
    getQueryParameter(q,what){if(what===1)return ready;assert(ready);return true}}
  const engine={_gl:gl,currentRenderPassId:9,_currentEffect:{}}
  const scene={getEngine:()=>engine}
  const ctx={camera:{getScene:()=>scene,renderPassId:9}}
  class Mesh{
    constructor(name){
      this.name=name
      this.fields={}
      this.metadata={relief:{},contactRows:{}}
    }
    getVertexBuffer(name){return this.fields[name]}
    getTotalVertices(){return 2}
    getClassName(){return 'Mesh'}
    getScene(){return scene}
    _draw(){return 1}
    send(defines){
      engine._currentEffect.defines=defines
      assert.equal(this._draw({indexCount:6}),1)
    }
  }
  const tile=new Mesh('Ground 1:1:1'),contact=new Mesh('Contact surface')
  const names=['state','climate','burnt','arid','shape','farState','farArid']
  const data=new Uint8Array(8*names.length)
  names.forEach((name,i)=>{
    tile.fields[name]={getData:()=>data,getSize:()=>4,byteStride:4,byteOffset:i*8,type:5121,normalized:true}
    const v=new Float32Array(8)
    contact.fields[name]={getData:()=>v,getSize:()=>4,byteStride:16,byteOffset:0}
  })
  data[3]=data[7]=143
  data[45]=75
  data[39]=5
  data[43]=data[47]=0
  scene.meshes=[tile,contact]
  const flags='#define NO_DESERT_TILE\n#define TILED'
  window.__beforeFlightFrame({},ctx)
  tile.send(flags)
  contact.send('#define CONTACT_GROUND')
  const far=data.slice()
  far[45]=76
  tile.fields.farState={...tile.fields.farState,getData:()=>far}
  contact.fields.arid.getData()[5]=.3
  window.__routeLog.frames.push({})
  window.__beforeFlightFrame({},ctx)
  tile.send(flags)
  contact.send('#define CONTACT_GROUND')
  const trace=window.__terrainAlpine
  assert.equal(trace.pending,4)
  ready=true
  window.__alpinePoll()
  assert.equal(trace.errors.length,0)
  assert.equal(trace.packets.length,4)
  const groups=summarizeAlpine(trace).groups,t=groups['timed/main/tile'],c=groups['timed/main/contact']
  assert.deepEqual([t.existing,t.passed,t.clear,t.noCrack,t.mild,t.warm,t.noPool],[2,2,1,1,1,0,1])
  assert.deepEqual([c.passed,c.plain,c.clear,c.noPool],[2,1,1,0])

  const n=257**2
  contact.getTotalVertices=()=>n
  contact.metadata.contactRows.indices=new Uint32Array(6*256**2)
  contact.getIndices=()=>contact.metadata.contactRows.indices
  for(const field of Object.values(contact.fields)){
    const v=new Float32Array(4*n)
    field.getData=()=>v
  }
  const local=contact.fields.state.getData()
  for(let i=3;i<local.length;i+=4)local[i]=151/255
  const live='#define ALPINE_TILE\n#define NO_DESERT_TILE\n#define CONTACT_GROUND'
  window.__beforeFlightFrame({},ctx)
  contact.send(live)
  window.__alpinePoll()
  assert.equal(trace.errors.length,0)
  assert.equal(summarizeAlpine(trace).groups['timed/main/contact'].specialized,1)
  local[local.length-3]=.295
  window.__beforeFlightFrame({},ctx)
  contact.send(live)
  assert.match(trace.errors[0],/Unqualified ALPINE_TILE draw on Contact surface/)
})
