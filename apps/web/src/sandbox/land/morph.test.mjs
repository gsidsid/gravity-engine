import {test} from 'node:test'
import assert from 'node:assert/strict'
import {fall} from './curve.ts'
import {cell,quads,decode} from './tile.ts'
import {project,transitions,writeHeights} from './morph.ts'

const side=quads+1
const tile=(level,x,z,terrain=(u,v)=>180+32*Math.sin(Math.PI*u/16)*Math.cos(Math.PI*v/16))=>{
  const step=cell*2**level
  const heights=Float32Array.from({length:side*side},(_,k)=>terrain((x*quads+k%side)*step,(z*quads+Math.floor(k/side))*step))
  return {level,x,z,heights}
}
const split=(t,f)=>[0,1,2,3].map(k=>tile(t.level-1,t.x*2+(k&1),t.z*2+(k>>1),f))
const close=(a,b,eps=.0004)=>assert.ok(Math.abs(a-b)<=eps,`${a} differs from ${b}`)

test('projected vertices follow the exact previously rasterized diagonal, including curvature',()=>{
 const source=tile(5,-1,0,(x,z)=>100+30*Math.sin(.0031*x)+21*Math.cos(.002*z+.001*x))
 const x0=347,z0=267
 for(const t of [tile(4,-2,0),tile(4,-1,1),tile(0,-32,0),tile(0,-1,31)]){
  const h=project(t,source,source.heights)
  const drop=(x,z)=>fall(Math.hypot(x-x0,z-z0))
  const step=cell*2**source.level
  const raw=(i,j)=>source.heights[j*side+i]-drop((source.x*quads+i)*step,(source.z*quads+j)*step)
  for(let j=0;j<=quads;j++)for(let i=0;i<=quads;i++){
    const x=(t.x*quads+i)*cell*2**t.level,z=(t.z*quads+j)*cell*2**t.level
    const u=x/step-source.x*quads,v=z/step-source.z*quads
    const a=Math.min(quads-1,Math.floor(u)),b=Math.min(quads-1,Math.floor(v))
    const f=u-a,g=v-b
    const y=f+g<=1?(1-f-g)*raw(a,b)+f*raw(a+1,b)+g*raw(a,b+1)
      :(f+g-1)*raw(a+1,b+1)+(1-g)*raw(a+1,b)+(1-f)*raw(a,b+1)
    close(h[j*side+i]-drop(x,z),y)
  }
 }
})

test('refine, reverse a retreat and finally merge without an instantaneous height change',t=>{
 const root=tile(1,0,0),kids=split(root),tracker=transitions()
 const key=9+10*side,crest=kids[0].heights[key]
 const coarse=project(kids[0],root,root.heights)[key]
 const live=()=>tracker.shown.get(kids[0])?.heights[key]??coarse
 const set=tiles=>{
   const before=live()
   tracker.choose(tiles)
   close(live(),before)
 }
 let peak=0
 function move(n,tiles){
   for(let k=0;k<n;k++){
     const y=live()
     tracker.advance(1/60)
     tracker.choose(tiles)
     peak=Math.max(peak,Math.abs(live()-y))
     if(tracker.shown.has(kids[0]))for(let i=0;i<side;i++){
       const value=(q,k)=>tracker.shown.get(kids[q]).heights[k]
       close(value(0,i*side+quads),value(1,i*side))
       close(value(0,side*quads+i),value(2,i))
     }
   }
 }
 tracker.choose([root])
 set(kids)
 close(live(),coarse)
 move(60,kids)
 close(live(),crest)
 set([root])
 move(6,[root])
 assert.equal(tracker.shown.size,4)
 set(kids)
 move(60,kids)
 close(live(),crest)
 set([root])
 move(60,[root])
 assert.equal(tracker.shown.size,1)
 close(live(),coarse)
 const instant=Math.abs(crest-coarse)
 assert.ok(instant>31&&peak<instant*.13)
 t.diagnostic(`60 Hz crest, immediate ${instant.toFixed(3)} m, largest eased step ${peak.toFixed(3)} m`)
})

test('a stronger neighbour holds each finer edge even if it arrives two levels later',()=>{
 const f=(x,z)=>110+23*Math.sin(z*.11)+13*Math.cos(.04*x+.051*z)
 const left=tile(2,-1,0,f),right=tile(2,0,0,f),east=split(right,f).flatMap(n=>split(n,f)),west=split(left,f)
 const track=transitions()
 track.choose([left,right])
 const edge=(tiles)=>{
   for(const n of east.filter(t=>t.x===0)){
     const neighbour=tiles.find(t=>t.x===-1&&n.z>>t.level===t.z)
     const height=track.shown.get(neighbour).heights
     const projected=project({...n,x:-1},neighbour,height)
     for(let k=0;k<side;k++)close(track.shown.get(n).heights[k*side],projected[k*side+quads])
   }
 }
 for(let frame=0;frame<105;frame++){
   const side=frame<10||frame>=38?[left]:west
   track.choose([...side,...east])
   track.advance(1/60)
   edge(track.shown.has(left)?[left]:west)
 }
})

test('newly clipped vertices and the skirting ring move with their triangles',()=>{
 const n=side*side,data=new Uint8Array(12+36*n)
 new DataView(data.buffer).setUint32(0,n,true)
 const t=tile(0,0,0, (x,z)=>10+x+2*z)
 const source=decode(data,t,()=>0).position
 const positions=new Float32Array(source.length+6)
 positions.set(source)
 positions.set([3,1000,4,11,1000,14],source.length)
 writeHeights(t,positions,t.heights)
 assert.equal(positions[source.length+1],21)
 assert.equal(positions[source.length+4],49)
 for(let i=n*3;i<source.length;i+=3)close(positions[i+1]-source[i+1],10+source[i]+2*source[i+2])
})
