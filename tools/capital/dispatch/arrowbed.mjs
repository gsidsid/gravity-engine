// Hosted Node 24. Measure actual triangular markings in the local frame of
// every surveyed turnout. Include all three host cuts and the full A1 lane.
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {library,Works} from '../terrace/load.mjs'
const {orbits}=await library('orbits/survey.ts')
const {wearing}=await library('orbits/steel.ts')
const {traverse,reach}=await library('orbits/weave.ts')
const {offset,exchange}=await library('orbits/alignment.ts')
const {deck}=await library('../urban/motorways/deck.ts')
const {first,pitch,axleSeat}=await library('../urban/motorways/timetable.ts')
const {axles,rolling}=await library('../urban/fleet.ts')
const host=first+pitch*2,ring=offset-3.76
const transfer=traverse(ring)
const h=exchange/2,eps=.00002
function height(tri,x,z){
  let h=-1
  for(const t of tri){
    if(x<t.lo-1e-7||x>t.hi+1e-7||z<t.l-1e-7||z>t.h+1e-7)continue
    const [a,b,c]=t.r,dx=x-a[0],dz=z-a[2],bx=b[0]-a[0],bz=b[2]-a[2],cx=c[0]-a[0],cz=c[2]-a[2]
    const den=bx*cz-bz*cx
    if(Math.abs(den)<1e-12)continue
    const u=(dx*cz-dz*cx)/den,v=(dz*bx-dx*bz)/den
    if(u>=-1e-6&&v>=-1e-6&&u+v<=1.000001)h=Math.max(h,a[1]+u*(b[1]-a[1])+v*(c[1]-a[1]))
  }
  return h
}

// Keep all faces in the crossing's operating envelope, even vertical hardware.
function faces(w,toRoad){
  const {pos,idx}=w.g,tri=[]
  const point=i=>toRoad(pos[i*3],pos[i*3+1],pos[i*3+2])
  for(let i=0;i<idx.length;i+=3){
    const r=[point(idx[i]),point(idx[i+1]),point(idx[i+2])]
    const x=r.map(q=>q[0]),y=r.map(q=>q[1]),z=r.map(q=>q[2])
    const lo=Math.min(...x),hi=Math.max(...x),l=Math.min(...z),h=Math.max(...z)
    if(Math.max(...y)<-.02||Math.min(...y)>.14||lo>108||hi<.5||l>16.2||h<8.8)continue
    tri.push({r,lo,hi,l,h})
  }
  return tri
}
function probe(theme,span,lod){
  const {a}=span,j=a.opening
  assert(Math.abs(a.length-exchange)<eps)
  const w=new Works()
  wearing(w,theme,[span],[j.x,j.y,j.z],lod)
  const tri=faces(w,(x,y,z)=>[h+x*j.tx+z*j.tz,y,z*j.tx-x*j.tz])
  const graphics=tri.filter(t=>t.r.every(p=>Math.abs(p[1]-.0032)<1e-6))
  const arrows=[graphics.filter(t=>t.h<12.4),graphics.filter(t=>t.l>12.9)]
  assert.equal(graphics.length,28,'both arrows and all eleven dashes expected')
  const measures=[]
  for(const [side,arrow] of arrows.entries()){
    assert.equal(arrow.length,3)
    const p=arrow.flatMap(t=>t.r),xs=p.map(q=>q[0]),zs=p.map(q=>q[2])
    const start=Math.min(...xs),tip=Math.max(...xs)
    const [l,r]=[Math.min(...zs),Math.max(...zs)]
    assert(tip-start>8.6&&r-l>.94,'mark clipped')
    const ends=p.filter(q=>q[0]<start+.09),tail=(Math.min(...ends.map(q=>q[2]))+Math.max(...ends.map(q=>q[2])))/2
    assert((p.find(q=>q[0]===tip)[2]-tail)*(side?-1:1)>.56,'arrow points the wrong way')
    if(side)assert(l>=12.959&&r<ring-1.1,'seam or ring track')
    else assert(l>host+1.06&&r<12.36,'loaded shoulder')
    measures.push([l,r].map(z=>+z.toFixed(4)))
  }
  const base=new Works()
  deck(base,theme,lod,j.hand)
  for(let k=0;k<3;k++)tri.push(...faces(base,(x,y,z)=>[(k+.5+x*j.hand/36)*exchange/3,y,j.hand*z]))
  // No sliver of raised paint enters the wider-than-tyres through corridor.
  for(const t of tri)if(t.l<host+1.06&&t.h>host-1.06)
    assert(Math.max(...t.r.map(q=>q[1]))<eps,'through lane intrusion '+JSON.stringify(t.r))
  for(const t of graphics){
    const [x,,z]=[0,1,2].map(i=>t.r.reduce((s,q)=>s+q[i]/3,0))
    assert(Math.abs(height(tri,x,z)-.0032)<eps,'covered paint')
  }
  let checks=0,low=1,high=0
  function tyre(x,z,datum){
    const top=height(tri,x,z),gap=datum-top
    assert(top>-.001&&gap>.00032,'bad tyre clearance '+[theme,lod,x,z,top,datum])
    checks++
    low=Math.min(low,gap)
    high=Math.max(high,gap)
  }
  for(const id of [0,4]){
    const p={y:0,grade:0},seat=axleSeat(p,id,65,1,false),track=rolling[id][1]
    for(let x=6;x<104;x+=.17)for(const k of [-1,1]){
      tyre(x,host+k*track,p.y+seat)
      tyre(x,ring+k*track,.014)
    }
    for(let t=-reach;t<=reach;t+=.24)for(const enter of [true,false]){
      const {p}=transfer.cross(j,1,{number:11,id,origin:0},t,0,enter)
      const dx=p.dx*j.tx+p.dz*j.tz,dz=p.dz*j.tx-p.dx*j.tz
      const x=h+(p.x-j.x)*j.tx+(p.z-j.z)*j.tz,z=(p.z-j.z)*j.tx-(p.x-j.x)*j.tz
      for(const axis of axles[id])for(const side of [-1,1])for(const edge of [-.086,.086])
        tyre(x+dx*axis-dz*(side*track+edge),z+dz*axis+dx*(side*track+edge),p.y-j.y)
    }
  }
  return {checks,low,high,measures}
}
for(const filename of process.argv.slice(2)){
  const raw=JSON.parse(readFileSync(filename)),c=raw.capital??raw
  const theme=['alpine','badlands','ice'][c.gate[6]]
  const spans=orbits(c).loops.flatMap(q=>q.spans.filter(s=>s.a.opening))
  assert(spans.length,'no open A1 seats')
  let first,checks=0,low=1,high=0
  for(const span of spans)for(const lod of [0,1,2]){
    const p=probe(theme,span,lod)
    first??=p.measures
    assert.deepEqual(p.measures,first)
    checks+=p.checks
    low=Math.min(low,p.low)
    high=Math.max(high,p.high)
  }
  console.log({filename,theme,openings:spans.length,levels:3,checks,tracks:first,minMM:low*1000,maxMM:high*1000})
}
