// Hosted. Verify each replaceable optical cassette on the actual mast.
// THEMES=ice SHEET=1 node tools/capital/dispatch/yoke.mjs
import { createRequire } from 'node:module'
import { capture } from '../terrace/check.mjs'
import { islands,contact } from '../infrastructure/contact.mjs'
import { Works,library,root } from '../terrace/load.mjs'
const { spanLight }=await library('roadlights/mast.ts')
const { low,high }=await library('roadlights/survey.ts')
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
const totals={models:0,lenses:0,pathContacts:0,rays:0}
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
// The contact graph of ONE cassette, with adjacent units excluded.
// A closed return inside its own casting does not count as attached.
// Each joint must intersect a physical triangle in the supporting beam.
function unitFit(g,body,arms,theme,lod,h,small,slot,label){
  const dry=theme==='badlands',ice=theme==='ice',s=slot<3?-1:1,i=slot%3
  const x=s*(i===1?-1:1)*(dry?.235:ice?.133:.181)
  const y=h-(small?2.208:2.559),z=s*[2.48,6.135,9.987][i]
  const u=.381*((ice?2.322:dry?2.568:2.484)+(i===2?.619:0)),v=.362*[1.393,1.69,2.02][i]
  const lens=body[0]
  check(lens.end-lens.start===4&&lens.tris.length===2,label+' aperture topology')
  for(let j=lens.start;j<lens.end;j++){
    const [a,b,c]=at(g.pos,j)
    check(max(abs(abs(a-x)-u),abs(b-y),abs(abs(c-z)-v))<.00001,label+' datum',a,b,c)
    check(g.finish[2*j+1]===70&&at(g.norm,j)[1]<-.99999,label+' optical face',j)
  }
  const open=[lens],graph=new Set(open),roots=[]
  for(let j=0;j<open.length;j++){
    const a=open[j]
    for(const b of body)if(!graph.has(b)&&touches(a,b)){
      graph.add(b)
      open.push(b)
    }
    if(arms.some(p=>touches(a,p)))roots.push(a)
  }
  const expected=ice||dry&&lod?1:2
  const rootCentre=p=>(p.high[0]+p.low[0])*.5
  check(graph.size===body.length,label+' detached cassette pieces',
    body.filter(p=>!graph.has(p)).slice(0,4).map(p=>p.method+':'+key(p.low)))
  check(roots.length>=expected,label+' unseated',roots.length,expected)
  if(expected===2)for(const hand of [-1,1])
    check(roots.some(p=>hand*rootCentre(p)>.18),label+' missing side '+hand,roots.map(rootCentre))
  totals.lenses++
  totals.pathContacts+=roots.length
  // Trace 5 directions to normal driver eye height. Only parts below
  // the optical plane can intercept these rays. The lowest discharge
  // edge is 47 mm below that plane. This 30-degree cone fits within
  // a single 2.02 m deep unit even on the low-clearance underpass.
  const poly=body.flatMap(p=>p.tris).filter(t=>t.low[1]<y-.00001)
  const height=y-1.44
  for(let a=-6;a<=6;a++)for(let b=-4;b<=4;b++){
    const p=[x+a*u*.984/6,y,z+b*v*.984/4]
    for(const [f,r] of [[0,0],[.53,.19],[.53,-.19],[-.53,.19],[-.53,-.19]]){
      const q=blocked(poly,p,[f*height,-height,r*height])
      check(!q,label+' intercepted beam',p,q)
      totals.rays++
    }
  }
}
function rig(theme,small,lod){
  const w=new Works(),done=capture(w),h=small?low:high
  const label=[theme,small?'underpass':'span',lod].join('/')
  spanLight(w,theme,lod,small)
  const parts=done(),{g}=w,cut=[]
  for(const [i,p] of parts.entries())if(g.finish[2*p.start+1]===70)cut.push(i)
  if(cut.length!==6)throw Error(label+' aperture count '+cut.length)
  const arms=parts.slice(0,cut[0])
  const missing=islands(g,parts)
  check(!missing.length,label+' unseated structure',missing.length)
  const initial=totals.pathContacts
  for(let j=0;j<6;j++)unitFit(g,parts.slice(cut[j],cut[j+1]),arms,theme,lod,h,small,j,label+'/'+j)
  const tri=g.idx.length/3
  check(tri<=[564,5300,19100][lod],label+' mast cost',tri)
  console.log(label,'triangles',tri,'load contacts',totals.pathContacts-initial)
  totals.models++
  return {w,h,limit:parts[cut[0]].start}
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
      const flag=g.finish[2*ids[0]+1]===70?3:ids[0]>=limit?2:1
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


// Same approach at two LODs, followed by street-visible and
// inspection views of high and low units. Neutral studio plates only.
// The six optical faces and their seats must both remain legible.
for(const theme of (process.env.THEMES||'alpine,ice,badlands').split(',')){
  const span=[0,1,2].map(d=>rig(theme,false,d))
  const tunnel=[0,1,2].map(d=>rig(theme,true,d))
  const tiles=[]
  function view(name,r,from,target,fov){
    const {data,count}=image(r.w,from,target,fov,r.limit)
    const [sky,frame,shell,glass]=count
    check(frame>120&&shell>80&&glass>32,theme+' '+name+' coverage',count)
    console.log(theme,name,{sky,frame,shell,glass})
    const i=tiles.length
    tiles.push({input:data,raw:{width:W,height:H,channels:3},left:(i%2)*(W+gap),top:Math.floor(i/2)*(H+gap)})
  }
  for(const lod of [0,1])view('approach '+lod,span[lod],[-56,1.48,6.18],[0,high-3.52,0],.326)
  view('motorway',span[2],[-24.27,1.48,-6.18],[0,high-4.13,-.5],.524)
  view('underpass',tunnel[2],[-15.46,1.48,6.18],[0,low-2.19,5.9],.489)
  view('high yoke',span[2],[-5.87,high-3.73,12.92],[0,high-1.62,9.594],.503)
  view('low yoke',tunnel[2],[4.103,low-3.12,4.41],[0,low-1.377,6.07],.57)
  if(sharp)await sharp({create:{width:W*2+gap,height:H*3+gap*2,channels:3,background:'#242628'}})
    .composite(tiles).jpeg({quality:95,chromaSubsampling:'4:4:4'}).toFile('yoke-'+theme+'.jpg')
}
console.log({...totals,flags:problems.size,examples:[...problems].slice(0,24)})
if(problems.size)process.exitCode=1
