// Hosted only. Signed coverage is an optical experiment. Both stages use
// the actual staged meshes, including the worker's traffic material pass.
// Run unmarked first, then PROJECTORS=1 on the optional pupil overlay.
import assert from 'node:assert/strict'
import {Works,library} from '../terrace/load.mjs'
const {fleet,lamps}=await library('../urban/fleet.ts')
const {registerDye}=await library('mobility/workshop/dyes.ts')
const {cutLights}=await library('mobility/motor/transmission.ts')
const signed=process.env.PROJECTORS==='1'
const [offset,height,nose]=lamps[2]
const near=(x,y)=>Math.abs(x-y)<.000007
const abs=Math.abs
let bodies=0,facets=0,pupils=0
for(const theme of (process.env.THEMES??'alpine,ice,badlands').split(',')){
  for(const slot of [2,7])for(const d of [0,1,2]){
    const tag=[theme,slot,d].join('/')
    const w=new Works()
    fleet(w,theme,slot,d)
    registerDye(w,slot)
    cutLights(w,slot,d)
    const g=w.g,{idx,pos,norm}=g,{uv}=g.content(),groups=new Map()
    const z=nose-(d?.027:.056)
    const front=[0,0],turn=[0,0],back=[0,0]
    for(let i=0;i<idx.length;i+=3){
      const ids=[idx[i],idx[i+1],idx[i+2]],band=k=>Math.floor((-4-uv[2*k+1])*.5)
      const k=ids[0],code=band(k)
      if(![5,6,9].includes(code))continue
      const p=pos[3*k+2],side=pos[3*k]<0?0:1
      const behind=code===5&&near(p,z)
      if(behind){
        for(const j of ids){
          assert(near(pos[3*j+2],z)&&near(norm[3*j+2],1),tag+' pupil depth or direction')
          const x=abs(pos[3*j]),y=pos[3*j+1],key=side*2+(x<offset-.04?0:1)
          const group=groups.get(key)??new Set()
          group.add(j)
          groups.set(key,group)
          const center=offset+(key%2?.044:-.131)
          assert(near(Math.hypot(x-center,y-height+.058),d?.012:.019),tag+' pupil perimeter')
        }
      }else if(code===5&&near(p,nose))front[side]++
      else if(code===6&&near(p,-nose))back[side]++
      else if(code===9&&near(p,nose))turn[side]++
      for(const j of ids){
        assert.equal(band(j),code,tag+' mixed chart')
        assert.equal(uv[2*j]<-1e-6,behind&&signed,tag+' signed extent')
      }
      facets++
    }
    assert.equal(groups.size,4,tag+' optical inserts')
    for(const list of [front,turn,back])assert(list.every(n=>n>=6),tag+' unmatched signal '+list.join('/'))
    for(const [id,group] of groups){
      const ring=Array.from(group)
      assert.equal(ring.length,[6,11,16][d],tag+' circle '+id)
      const x=ring.map(j=>pos[3*j]),y=ring.map(j=>pos[3*j+1])
      if(signed){
        const coord=(a,v)=>(v-Math.min(...a))/(Math.max(...a)-Math.min(...a))
        for(const [i,j] of ring.entries()){
          assert(near(uv[2*j],-.018-.192*coord(x,x[i])),tag+' left-right orientation '+id)
          assert(near(uv[2*j+1],-14-coord(y,y[i])),tag+' shutter '+id)
        }
      }
      pupils++
    }
    console.log(tag,{signed,front,turn,back,pupils:groups.size})
    bodies++
  }
}
console.log({bodies,pupils,facets})
