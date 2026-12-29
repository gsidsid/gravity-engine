// Hosted Node 24 only. Prove the actual six-lane sections on straight,
// cubic return, and live city alignments. No render, no client runtime.
import {readFileSync} from 'node:fs'
import {Works,library} from '../terrace/load.mjs'
import {capture} from '../terrace/check.mjs'
import {skins} from '../terrace/skins.mjs'
import {islands} from '../infrastructure/contact.mjs'
const {deck}=await library('../urban/motorways/deck.ts')
const {profiles,bends,bend}=await library('mobility/ordinary/curvature.ts')
const {first,pitch}=await library('../urban/motorways/timetable.ts')
const {trusses}=await library('../urban/motorways/section.ts')
const {orbits}=await library('orbits/survey.ts')
const {streetPlan}=await library('projectors/plan.ts')
const {dot,cross,sub}=await library('../vessel/geometry.ts')
const {prepareWorks}=await library('../port/prepared.ts')
const {bufferBytes}=await library('layers/residency.ts')
const themes=(process.env.THEMES??'alpine,ice,badlands').split(',')
const errors=new Set()
const check=(ok,key,arg)=>{
  if(ok)return
  if(!errors.has(key)&&errors.size<32)console.log('FAIL',key,arg)
  errors.add(key)
}
const point=(p,i)=>p.slice(3*i,3*i+3)
const key=p=>p.map(x=>+x.toFixed(6)).join(',')
const name=p=>p.method+' '+key(p.low.map((v,i)=>(v+p.high[i])*.5))
const eps=1e-6,feet=new Map(),angles=new Map()
let tests=0,vertices=0,ducts=0,maxZ=0,steps=0,checks=0,feetChecks=0
function model(theme,lod,code){
  const w=new Works(),finish=capture(w),g=w.g,info=[theme,lod,code].join('/')
  const test=(ok,reason,value)=>check(ok,info+' '+reason,value)
  deck(w,theme,lod,0,0,code)
  const parts=finish(),{pos:p,norm,idx}=g
  // Curvature is applied to the fabricated stock before upload. Refresh
  // captured bounds for the contact solver after this final operation.
  for(const part of parts)for(let k=0;k<3;k++){
    let low=Infinity,high=-Infinity
    for(let i=part.start;i<part.end;i++){
      const v=p[3*i+k]
      low=Math.min(low,v);high=Math.max(high,v)
    }
    part.low[k]=low;part.high[k]=high
  }
  test(idx.length&&[p,norm,g.finish,g.tint,g.uv].every(a=>a.every(Number.isFinite)),'streams')
  const ends=[new Set(),new Set()],seen=new Set(),center=new Map(),bed=[],coping=[],lip=[new Map(),new Map()]
  let area=0,bores=0
  for(let i=0;i<p.length;i+=3){
    const x=p[i],y=p[i+1],z=p[i+2],v=Math.abs(z)
    maxZ=Math.max(maxZ,v)
    test(Math.abs(x)<=18+eps&&v<=13.18+eps&&y>=-13&&y<=1.46,'envelope',[x,y,z])
    if(y>.065)for(const s of [-1,1])for(let k=0;k<3;k++){
      test(Math.abs(z-s*(first+k*pitch))>1.47,'clearance',[x,y,z])
    }
    // A tight left turn also pulls the outboard lip within 135 mm.
    // The web seam is the nearest crown vertex to the surveyed axis.
    if(y===1.05&&Math.abs(z)<Math.abs(center.get(x)??.135))center.set(x,z)
    if(y===1.34&&Math.abs(Math.abs(z)-12.65)<.106)lip[z>0?1:0].set(x,z)
    if(Math.abs(Math.abs(x)-18)<eps&&y!==0){
      ends[x>0?1:0].add(key([y,z]))
      for(const h of [-4,-5.03])if(Math.abs(Math.hypot(y-h,v-8.51)-.257)<eps)bores++
    }
  }
  const controls=bend(code)?.rows??[{x:-18,offset:0},{x:18,offset:0}]
  const expected=controls.length
  for(const {x,offset} of controls)
    test(center.has(x)&&Math.abs(center.get(x)-offset)<eps,'control station',[x,offset,center.get(x)])
  // All extra crown vertices at the new inspection lids must sit on
  // the existing, immutable curved chord. They are material boundaries,
  // never extra changes of direction or repairs to a missing station.
  for(const [x,z] of center){
    let i=1
    while(i<expected-1&&controls[i].x<x)i++
    const a=controls[i-1],b=controls[i]
    const f=(x-a.x)/(b.x-a.x)
    test(f>=-eps&&f<=1+eps&&Math.abs(a.offset+(b.offset-a.offset)*f-z)<eps,'crooked lid',[x,z])
  }
  test(lod?center.size>=expected+12:center.size===expected,'lid cuts',[center.size,expected])
  // Independently measure the actual first chord under each handrail.
  // The surface normals can be smooth even on an unacceptably coarse lip.
  const sampled=lip.map(p=>{
    const stations=[...p.entries()].sort(([x],[y])=>x-y)
    test(stations.length===expected,'lip stations',[stations.length,expected])
    const slope=(l,r)=>36*(r[1]-l[1])/(r[0]-l[0])
    return [slope(stations[0],stations[1]),slope(stations.at(-2),stations.at(-1))]
  })
  angles.set(code,sampled)
  for(const [x,z] of center){
    test(Math.abs(z)<.104&&(!code||z*code>=0),'centre rail',[x,z])
    if(Math.abs(x)===18)test(z===0,'moved join',[x,z])
  }
  const a=[...ends[0]].sort().join('|'),b=[...ends[1]].sort().join('|')
  if(!feet.has(theme))feet.set(theme,a)
  test(a===b&&a===feet.get(theme),'open cut',[ends[0].size,ends[1].size])
  test(bores===14*4*2*2,'tube ring',bores)
  ducts+=bores
  for(let i=0;i<idx.length;i+=3){
    const ids=idx.slice(i,i+3),v=ids.map(i=>point(p,i))
    const n=cross(sub(v[1],v[0]),sub(v[2],v[0]))
    test(Math.hypot(...n)>1e-10&&ids.every(k=>dot(n,point(norm,k))<0),'winding',v)
    if(n[1]<0&&v.every(r=>r[1]>=1.039&&Math.abs(r[2])<.4))coping.push(v)
    if(n[1]<0&&v.every(r=>r[1]===0)){area-=.5*n[1];bed.push(v)}
    const hash=v.map(key).sort().join('/')
    test(!seen.has(hash),'repeat',v)
    seen.add(hash)
  }
  test(Math.abs(area-72*(12.38-.44))<eps,'asphalt area',area)
  // Mast stretch cancels out the projection of the skew cut. Require
  // the full 429 mm footprint, including its outside corners, everywhere.
  for(let j=0;j<=144;j++)for(const z of [-.2145,-.145,-.073,0,.073,.145,.2145]){
    const x=j*.25-18
    const held=coping.some(([p,q,r])=>{
      const u=q[0]-p[0],v=q[2]-p[2],a=r[0]-p[0],b=r[2]-p[2],d=u*b-a*v
      const f=((x-p[0])*b-(z-p[2])*a)/d,t=(u*(z-p[2])-v*(x-p[0]))/d
      return f>=-eps&&t>=-eps&&f+t<=1+eps
    })
    test(held,'mast overhang',[x,z])
    feetChecks++
  }
  for(const x of [-17.999,-16,-8,.17,4.68,15.738,17.999])for(const s of [-1,1])for(let lane=0;lane<3;lane++){
    const z=s*(first+pitch*lane)
    const over=bed.some(([p,q,r])=>{
      const u=q[0]-p[0],v=q[2]-p[2],a=r[0]-p[0],b=r[2]-p[2],d=u*b-a*v
      const f=((x-p[0])*b-(z-p[2])*a)/d,t=(u*(z-p[2])-v*(x-p[0]))/d
      return f>=-eps&&t>=-eps&&f+t<=1+eps
    })
    test(over,'missing seat',[x,z])
    checks++
  }
  const overlaps=skins(g,parts)
  test(!overlaps.length,'surface',overlaps.slice(0,4))
  const raised=parts.map(t=>({...t,low:[t.low[0],t.low[1]+14,t.low[2]],high:[t.high[0],t.high[1]+14,t.high[2]]}))
  const loose=islands({idx,pos:p.map((x,i)=>i%3===1?x+14:x)},raised)
  test(!loose.length,'detached',loose.slice(0,3).map(a=>a.slice(0,3).map(n=>name(parts[raised.indexOf(n)]))))
  vertices+=p.length/3
  tests++
  const bake=prepareWorks(w,false,true)
  let item=bake.next()
  while(!item.done)item=bake.next()
  test(!item.value.optical&&item.value.data.indices.length===idx.length,'upload')
  return [idx.length/3,bufferBytes(item.value)]
}
for(const theme of themes){
  const totals=[0,0,0],bytes=[0,0,0]
  for(const lod of [0,1,2])for(let code=lod?1-bends.length:0;code<(lod?bends.length:1);code++){
    const [tris,size]=model(theme,lod,code)
    totals[lod]+=tris
    bytes[lod]+=size
  }
  console.log(theme,'triangles',totals,'all variants MiB',bytes.map(b=>+(b/1048576).toFixed(3)))
}
const deg=x=>x*180/Math.PI
function inspect(label,city){
  const live=city.gate
  const [gx,gz,gy,,gc,gs]=live??[0,0,0,0,1,0]
  const joins=live?orbits(city).joins:new Map(),images=new Map()
  let old=0,next=0,actual=0,curves=0,chords=0,locked=0,maxPitch=0,projected=0,hot=0
  for(const road of city.motorways??[]){
    const w=city.wards[road[0][3]-1],c=w[6],s=w[7]
    const codes=profiles(road,c,s),{panels}=trusses(road)
    let last,prior,rails
    for(let i=1;i<road.length;i++){
      const [x,y,z]=road[i-1],[X,,Z]=road[i]
      const h=(X-x)*c-(Z-z)*s,v=(X-x)*s+(Z-z)*c,len=Math.hypot(h,v)
      const slices=Math.max(1,Math.round(len/36))
      const code=codes[i],k=Math.sign(code)*bends[Math.abs(code)]
      const mouth=joins.get(road)?.get(i)
      if(mouth||i===1||i===road.length-1||slices>1){
        check(!code,label+' terminal or mouth moved',[i,code])
        locked++
      }
      if(!panels[i].drop&&!mouth)maxPitch=Math.max(maxPitch,len/3)
      const direction=Math.atan2(v,h),entry=Math.atan2(v+k,h),exit=Math.atan2(v-k,h)
      chords++;steps++
      if(last!==undefined){
        const before=Math.abs(direction-prior),after=Math.abs(entry-last)
        old=Math.max(old,before)
        next=Math.max(next,after)
        if(before>.015)hot++
        check(after<.016,label+' tangent',[i,code,h,v,deg(before),deg(after)])
      }
      const profile=angles.get(code)
      if(rails)for(const [j,[edge]] of profile.entries()){
        const angle=Math.abs(rails[j]-Math.atan2(v+edge,h))
        actual=Math.max(actual,angle)
        check(angle<.023,label+' visible rail tangent',[i,code,h,v,deg(angle)])
      }
      rails=profile.map(([,z])=>Math.atan2(v+z,h))
      last=exit;prior=direction
      if(!code)continue
      curves++
      const yaw=Math.abs(direction),span=1.47/Math.cos(yaw)+3.22*Math.max(Math.abs(entry-direction),Math.abs(exit-direction))
      const clearance=Math.min(first-span-.44-.104,12.38-(first+2*pitch)-.104-span)
      check(clearance>.12,label+' swept clearance',[i,code,yaw,span,clearance])
      projected=Math.max(projected,span)
      if(!live)continue
      const rank=Math.abs(code)*100000-Math.hypot(x-gx,z-gz)
      const hand=Math.sign(code)
      function view(key,A,B,fov){
        if((images.get(key)?.rank??-Infinity)>=rank)return
        function p([a,b,d]){
          const u=x+(X-x)*a/len+s*d*hand-gx,r=z+(Z-z)*a/len+c*d*hand-gz
          return [u*gc-r*gs,y+b-gy,u*gs+r*gc].map(n=>+n.toFixed(5))
        }
        images.set(key,{rank,frame:[['range','copper','frost'][live[6]]+'-'+key,p(A),p(B),fov]})
      }
      view('sixrail',[1.13,1.51,10.73],[12.37,.92,12.7],.654)
      view('sixarc',[-20.61,5.21,8.8],[38.84,1.46,9.93],.705)
      view('sixweb',[2.6,-7.77,18.92],[24.2,-5.81,8.91],.774)
    }
  }
  console.log(label,{chords,curves,locked,hot,before:+deg(old).toFixed(4),after:+deg(next).toFixed(4),visible:+deg(actual).toFixed(4),
    projected:+projected.toFixed(4),oldPitch:+maxPitch.toFixed(3)})
  if(old>.02)check(next<old*.5,label+' joint improvement',[old,next])
  if(images.size&&label.endsWith('live.json'))console.log('camberViews',JSON.stringify([...images.values()].map(p=>p.frame)))
}
// The limiting S in the worker survey has 982 m or more to shift and
// permits at most 1/3.65 of the run in transverse displacement.
for(const hand of [-1,1]){
  const length=1008,width=hand*length/3.65,n=28,road=[[-350,0,0,1,2]]
  for(let j=0;j<=n;j++){
    const f=j/n,end=j===0||j===n
    road.push([f*length,0,width*f*f*(3-2*f),+end,+end])
  }
  road.push([length+374,0,width,1,2])
  inspect('limit '+hand,{motorways:[road],wards:[[0,0,0,0,0,0,1,0]]})
}
for(const path of process.argv.slice(2)){
  const data=JSON.parse(readFileSync(path,'utf8'))
  inspect(path,streetPlan(data.capital??data))
}
console.log({tests,vertices,ducts,maxZ,checks,feetChecks,steps,flagged:errors.size})
if(errors.size&&process.env.STRICT!=='0')process.exitCode=1
