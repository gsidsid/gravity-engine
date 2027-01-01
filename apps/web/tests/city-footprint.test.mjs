import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import { footprint, districtPixels, districtMip } from '../scripts/cityFootprint.ts'

const empty={ capital:{wards:[],houses:[]} }
const chart=(town=empty,roads=[])=>footprint(town,new Float64Array(roads),128,64,1e6)
const point=(map,x,z)=>map.slice(2*((z+64)*128+x+64),2*((z+64)*128+x+64)+2)
const area=(map,channel=0)=>map.reduce((s,v,i)=>s+(i%2===channel?v/255:0),0)

test('the survey projects rotated addresses onto the same east/south axes as the flight',()=>{
  const map=chart({capital:{wards:[[4,3,14,12,81,4,0,1,0,1]],houses:[[6,7,3,2,90,2,0,0]]}})
  assert.ok(point(map,11,-3)[1]>0)
  assert.equal(point(map,-3,9)[1],0)
  assert.equal(point(map,11,-6)[1]>0,true)
  assert.equal(point(map,13,-3)[1],0)
  assert.equal(point(map,-30,0)[0],0)
  assert.ok(point(map,4,3)[0]>0)
})

test('roads taper independently of deck height and never invent lighted roofs',()=>{
  const road=[-40,0,40,0,2,4,49,180,250]
  const map=chart(empty,road)
  assert.ok(Math.abs(area(map)-80*6*.72)<3)
  assert.equal(area(map,1),0)
  const level=chart(empty,[...road.slice(0,7),0,0])
  assert.deepEqual(map,level)
  assert.ok(point(map,0,0)[0]>0)
  assert.equal(point(map,0,4)[0],0)
})

test('very small roofs retain fractional area and separately filtered height',()=>{
  const map=h=>chart({...empty,urban:[[0,0,.25,.25,2,h,1,0]]})
  assert.ok(Math.abs(area(map(30))-.25*.78)<.01)
  assert.ok(area(map(30),1)>0)
  assert.ok(area(map(200),1)>area(map(30),1))
  assert.equal(area(map(200)),area(map(30)))
  assert.equal(area(chart()),0)
})

test('a corrupt or incomplete city must never produce a plausible survey',()=>{
  assert.throws(()=>footprint(empty,new Float64Array(8)),/survey/)
  assert.throws(()=>districtPixels(gzipSync(Buffer.alloc(4)),Buffer.alloc(0)),/header/)
  assert.throws(()=>footprint(empty,new Float64Array(),0,1,1),/survey/)
})

test('the orbital survey reads every published city header and rejects unknown ones',()=>{
  // The small CI build skips the three production bakes. Exercise their
  // wire contract here too, without generating a whole city in this test.
  const writer=readFileSync(new URL('../../worker/src/planet/settlement/boroughs/package.rs',import.meta.url),'utf8')
  const version=Number(writer.match(/const FORMAT:\s*u8\s*=\s*(\d+);/)?.[1])
  const town={capital:{wards:[[0,0,60,28,50,0,1,0,0,1]],houses:[[0,0,12,12,90,2,0,0]]}}
  const read=(format,place=town)=>{
    const json=Buffer.from(JSON.stringify([format,{theme:'ice'},[],[],place]))
    const start=4+json.length
    const archive=Buffer.alloc(start+(format<3 ? 56 : 4+1+56))
    archive.writeUInt32LE(start)
    if(format>=3){
      archive.writeUInt32LE(1,start) // One literal contact, tag 0.
      archive.writeDoubleLE(1,start+5+24+16) // cos(rotation) = 1.
    }
    json.copy(archive,4)
    return districtPixels(gzipSync(archive),gzipSync(new Uint8Array()))
  }
  // A cached surface survey must produce the same district pixels after an upgrade.
  const current=read(version)
  assert.ok(current.some((v,i)=>i%2&&v>0))
  for(const legacy of [1,2,3])assert.deepEqual(read(legacy),current)
  for(const bad of [0,'2',version+1])assert.throws(()=>read(bad),/Unsupported city survey/)
  assert.throws(()=>read(version,empty),/Unsupported city survey/)
})

test('overview uses the same coverage and roof height as the corresponding detailed mip',()=>{
  const layer = chart({...empty,urban:[[1,1,5,6,2,130,1,0],[-9,-19,2,11,0,80,1,0]]})
  const mip=districtMip(layer,128)
  assert.equal(mip.length,2*32*32)
  for(let k=0;k<2;k++) assert.ok(Math.abs(area(mip,k)*16-area(layer,k))<2)
  assert.throws(()=>districtMip(layer,127),/dimensions/)
})

import { approachLayer } from '../src/sandbox/aloft/districtPlans.ts'
test('full surveys follow the nearest approach including the far side of the antimeridian',()=>{
  const axes=[[1,0,0],[0,1,0],[-1,0,0]]
  const layer=(below,alt,old=-1,pixel=.0008)=>approachLayer(axes,below,alt,1e6,pixel,old)
  assert.equal(layer([-1,0,0],160000),2)
  assert.equal(layer([0,1,0],1000),1)
  assert.equal(layer([1,0,0],250000),-1)
  assert.equal(layer([1,0,0],250000,0),0)
  assert.equal(layer([1,0,0],250000,-1,.0004),0)
  assert.equal(layer([0,0,1],6000),-1)
  assert.equal(layer([0,0,1],0,0),-1)
  assert.equal(layer([0,1,0],900000,1),-1)
})
