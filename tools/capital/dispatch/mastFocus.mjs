// Hosted. Verify the actual bifurcation of each motorway beam.
// THEMES=ice SHEET=1 node tools/capital/dispatch/mastFocus.mjs seatplan/live.json
import {readFileSync,writeFileSync} from 'node:fs'
import { createRequire } from 'node:module'
import { capture } from '../terrace/check.mjs'
import { islands,contact } from '../infrastructure/contact.mjs'
import { Works,library,root } from '../terrace/load.mjs'
const { spanLight }=await library('roadlights/mast.ts')
const { works }=await library('roadlights/mastShop.ts')
const { clamp }=await library('roadlights/mastClamp.ts')
const { tower }=await library('roadlights/mastTower.ts')
const { low,high,mastSchedule }=await library('roadlights/survey.ts')
const { dot,sub,unit,cross }=await library('../vessel/geometry.ts')
const sharp=process.env.SHEET==='1'?createRequire(new URL('station.ts',root))('sharp'):null
const problems=new Map()
function fail(label,item=''){
  if(!problems.has(label))problems.set(label,item)
}
const check=(test,label,...note)=>{if(!test)fail(label,note)}
const key=p=>p.map(x=>+x.toFixed(5)).join(',')
const at=(a,i)=>a.slice(3*i,3*i+3)
const series=(a,b,t)=>a+(b-a)*t
const W=800,H=450,gap=3
const {min,max,abs}=Math
const totals={models:0,lenses:0,braces:0,roots:0,rays:0}
const touches=(a,b)=>a.low.every((x,i)=>x<b.high[i]+.00012&&a.high[i]>b.low[i]-.00012)&&
    a.tris.some(u=>b.tris.some(v=>contact(u,v)))
function blocked(poly,p,d){
  for(const {a,b,c,n} of poly){
    const du=dot(d,n)
    if(abs(du)<1e-12)continue
    const t=dot(sub(a,p),n)/du
    if(t<.0000001||t>=1)continue
    const q=p.map((x,i)=>x+t*d[i])
    if(dot(cross(sub(b,a),sub(q,a)),n)<-1e-15)continue
    if(dot(cross(sub(c,b),sub(q,b)),n)<-1e-15)continue
    if(dot(cross(sub(a,c),sub(q,c)),n)<-1e-15)continue
    return {q,d,t}
  }
}
function image(w,from,target,fov,limit){
  const f=unit(sub(target,from)),r=unit(cross(f,[0,1,0])),u=unit(cross(r,f))
  const focal=(W*711/1264)*.5/Math.tan(.5*fov),clip=.15
  const projected=([a,b,c])=>[W*.5+focal*a/c,H*.5-focal*b/c,1/c]
  const depth=new Float64Array(W*H).fill(Infinity),features=new Uint8Array(depth.length)
  const data=Buffer.alloc(3*depth.length,170)
  function draw(a,b,c,rgb,feature){
    const u=sub(b,a),v=sub(c,a),D=u[0]*v[1]-u[1]*v[0]
    if(D<=1e-6)return
    const l=Math.max(0,Math.floor(Math.min(a[0],b[0],c[0]))),r=Math.min(W,Math.ceil(Math.max(a[0],b[0],c[0])))
    const t=Math.max(0,Math.floor(Math.min(a[1],b[1],c[1]))),d=Math.min(H,Math.ceil(Math.max(a[1],b[1],c[1])))
    for(let y=t;y<d;y++)for(let x=l;x<r;x++){
      const dx=x+.5-a[0],dy=y+.5-a[1],i=(dx*v[1]-dy*v[0])/D,k=(u[0]*dy-u[1]*dx)/D
      if(i<0||k<0||i+k>1)continue
      const z=1/(a[2]+i*u[2]+k*v[2]),j=x+y*W
      if(z>=depth[j])continue
      depth[j]=z
      features[j]=feature
      for(let f=0;f<3;f++)data[j*3+f]=rgb[f]
    }
  }
  {
    const {g}=w,coords=[]
    for(let i=0;i<g.pos.length;i+=3){
      const q=sub(g.pos.slice(i,i+3),from)
      coords.push([dot(q,r),dot(q,u),dot(q,f)])
    }
    for(let k=0;k<g.idx.length;k+=3){
      const ids=[g.idx[k],g.idx[k+1],g.idx[k+2]]
      const v=ids.map(i=>coords[i])
      if(v.every(p=>p[2]<=clip))continue
      const poly=[]
      for(let j=0;j<3;j++){
        const a=v[j],b=v[(j+1)%3]
        if(a[2]>=clip)poly.push(projected(a))
        if((a[2]<clip)!==(b[2]<clip)){
          const t=(clip-a[2])/(b[2]-a[2])
          poly.push(projected([series(a[0],b[0],t),series(a[1],b[1],t),clip]))
        }
      }
      const n=at(g.norm,ids[0]),view=Math.max(0,-dot(n,f))
      const flag=g.finish[2*ids[0]+1]===70?3:ids[0]>=limit[0]&&ids[0]<limit[1]?2:1
      const light=flag===3?1.16:.512+.52*Math.max(0,n[1])+.51*Math.max(0,.81*n[1]+.58*dot(n,r)-.56*dot(n,f))+.231*view
      const rgb=g.tint.slice(ids[0]*4,ids[0]*4+3).map(v=>Math.min(255,Math.round(255*v*light)))
      for(let j=1;j<poly.length-1;j++)draw(poly[0],poly[j],poly[j+1],rgb,flag)
    }
  }
  const count=[0,0,0,0]
  for(let j=0;j<depth.length;j++){
    count[features[j]]++
    if(!Number.isFinite(depth[j]))continue
    let ao=0
    for(const k of [-1,1,-W,W,-W-1,-W+1,W-1,W+1]){
      if(depth[j+k]<depth[j]-.014)ao+=.029
      if(depth[j+4*k]<depth[j]-.063)ao+=.019
      if(depth[j+17*k]<depth[j]-.25)ao+=.014
    }
    for(let k=0;k<3;k++)data[j*3+k]*=1-ao
  }
  return {data,count}
}


// Read back the overlap between the clamp, the top of the actual mast
// and both working beams. Each contact is a real triangle pair, not
// merely an overlap of its axis-aligned bounds.
function inspect(theme,short,lod){
  const sample=new Works(),a=works(sample,theme,lod,short),h=short?low:high
  const id=[theme,short?'underpass':'span',lod].join('/')
  tower(a)
  const l=sample.g.pos.length/3
  clamp(a)
  const r=sample.g.pos.length/3
  const w=new Works(),g=w.g,done=capture(w)
  spanLight(w,theme,lod,short)
  const all=done(),post=all.filter(p=>p.end<=l),head=all.filter(p=>p.start>=l&&p.end<=r)
  const lens=all.filter(p=>g.finish[p.start*2+1]===70)
  const arms=all.filter(p=>p.start>=r&&p.end<=lens[0].start)
  check(sample.g.pos.every((v,k)=>v===g.pos[k]),id+' production prefix')
  check(!islands(g,all).length,id+' isolated member')
  const load=head.filter(p=>post.some(b=>touches(p,b)))
  const ties=arms.filter(p=>head.some(b=>touches(p,b)))
  check(load.length>0,id+' floating cap')
  for(const s of [-1,1])
    check(ties.some(p=>s*(p.low[2]+p.high[2])>0),id+' failed seat '+s)
  for(const p of head){
    check(p.low[1]>h-2.68&&p.high[1]<=h&&max(abs(p.low[0]),abs(p.high[0]))<=1.71&&
      max(abs(p.low[2]),abs(p.high[2]))<=1.341,id+' envelope',key(p.low),key(p.high))
  }
  const body=head.flatMap(p=>p.tris)
  for(const p of lens){
    const blockers=body.filter(f=>f.low[1]<p.low[1]-.00002)
    const cent=p.low.map((x,k)=>(x+p.high[k])*.5)
    // Test the real lane positions, both directions 18 m away and the
    // vertical ray from every edge. Lower parts of the hub must clear
    // even the innermost aperture on the low arm.
    for(const t of [-.484,0,.484])for(const v of [-.484,0,.484]){
      const origin=[cent[0]+t*(p.high[0]-p.low[0]),cent[1],cent[2]+v*(p.high[2]-p.low[2])]
      const rays=[[origin[0],1.48,origin[2]]]
      for(const x of [-18,0,18])for(const z of [2.42,6.18,9.94])
        rays.push([x,1.48,z*Math.sign(cent[2])])
      for(const point of rays){
        const q=blocked(blockers,origin,sub(point,origin))
        check(!q,id+' shade',q)
        totals.rays++
      }
    }
    totals.lenses++
  }
  const tri=head.reduce((n,p)=>n+p.tris.length,0)
  totals.braces+=ties.length
  totals.roots+=load.length
  totals.models++
  console.log(id,'hub',tri,'post',load.length,'arm contacts',ties.length)
  return {w,h,range:[l,r]}
}

const themes=(process.env.THEMES??'alpine,ice,badlands').split(',')
for(const theme of themes){
  const top=[0,1,2].map(lod=>inspect(theme,false,lod))
  const short=[0,1,2].map(lod=>inspect(theme,true,lod))
  const seats=[]
  function view(prototype,eye,aim,fov){
    const {w,h,range}=prototype
    const xyz=([x,y,z])=>[x,h+y,z]
    const {data,count}=image(w,xyz(eye),xyz(aim),fov,range)
    const i=seats.length
    check(count[2]>1300,theme+' visible hub '+i,count)
    seats.push({input:data,raw:{width:W,height:H,channels:3},left:i%2*(W+gap),top:Math.floor(i/2)*(H+gap)})
    console.log(theme,'view',i,count)
  }
  for(const lod of [0,1])view(top[lod],[-41.84,1.48-high,2.42],[0,-1.549,0],.16)
  view(top[2],[-7.39,-2.82,2.369],[0,-1.386,0],.519)
  view(short[2],[4.921,-3.311,-2.36],[.195,-1.381,0],.587)
  if(sharp)await sharp({create:{width:W*2+gap,height:H*2+gap,channels:3,background:'#242628'}})
    .composite(seats).jpeg({quality:95,chromaSubsampling:'4:4:4'}).toFile('mastFocus-'+theme+'.jpg')
}

// A matched 3/4 for the live lantern-fork station chosen in yokeViews.
// The camera and the target are above the swept traffic enclosure.
// Reject the selection if the original surveyed station was changed.
if(process.argv[2]){
  const {streetPlan}=await library('projectors/plan.ts')
  const raw=JSON.parse(readFileSync(process.argv[2],'utf8')),city=streetPlan(raw.capital??raw)
  const [name,ward,chord,station]=[
    ['range',5100,31,1451.3487861348167],
    ['copper',3546,2,644.3489418753582],
    ['frost',4317,3,1240.3454954340718],
  ][city.gate[6]]
  let seat
  for(const [road,list] of mastSchedule(city))if(road[0][3]-1===ward&&list[chord])
    seat??=list[chord].find(p=>!p.low&&abs(p.station-station)<.002)
  if(!seat)throw Error('missing original lantern-fork site in '+name)
  const {x,y,z,c,s,stretch}=seat
  const point=(u,h,v)=>[x-c*u-s*stretch*v,y+high+h,z+s*u-c*stretch*v]
  const pose={name:name+'-lantern-hub',from:point(-7.39,-2.82,2.369),at:point(0,-1.386,0),fov:.519,metric:true,wait:136}
  console.log(pose)
  writeFileSync('mastFocus.json',JSON.stringify([pose]))
}
console.log({...totals,flags:problems.size,examples:[...problems].slice(0,24)})
if(problems.size)process.exitCode=1
