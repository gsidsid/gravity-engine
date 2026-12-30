// Hosted. THEMES=ice SHEET=1 node tools/capital/dispatch/kerbCabinet.mjs
// Separate inspection of sign sightlines and low-level service hardware.
// Turquoise replaces the atlas in contact sheets; verify the actual atlas
// numbers, normal, texel coordinates, carriers and aperture through rays.
import { createRequire } from 'node:module'
import { Works,library,root } from '../terrace/load.mjs'
const { lantern }=await library('../urban/lantern.ts')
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
const totals={models:0,signs:0,bolts:0,base:0,rays:0}
function image(w,from,target,fov){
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
      const stock=g.finish[2*ids[0]+1],pole=g.pos[ids[0]*3+1]
      const flag=(stock===90||stock===91)?3:pole<1.29?2:1
      const light=flag===3?1.16:.512+.52*Math.max(0,n[1])+.51*Math.max(0,.81*n[1]+.58*dot(n,r)-.56*dot(n,f))+.231*view
      const rgb=flag===3?[78,163,146]:g.tint.slice(ids[0]*4,ids[0]*4+3).map(v=>Math.min(255,Math.round(255*v*light)))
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



const eps=1e-7,near=(a,b)=>abs(a-b)<eps
function sample(w,tag,height){
  const g=w.g,tri=[],plates=[[],[]]
  for(let i=0;i<g.idx.length;i+=3){
    const ids=g.idx.slice(i,i+3),[a,b,c]=ids.map(j=>at(g.pos,j))
    const role=g.finish[2*ids[0]+1]
    tri.push({a,e:sub(b,a),f:sub(c,a),role,minY:min(a[1],b[1],c[1]),maxY:max(a[1],b[1],c[1])})
    if(role!==90&&role!==91)continue
    const s=role===90?1:-1
    for(const j of ids){
      const [x,y,z]=at(g.pos,j),[u,v]=g.uv.slice(j*2,j*2+2)
      check(near(x,s*.244)&&near(abs(y-height),.0905)&&near(abs(z),.362),tag+' aperture corners',x,y,z)
      check(near(g.norm[3*j],s)&&near(g.finish[2*j],.82),tag+' plate normals',s)
      check(near(u,(.12+.76*(.5-z*s/.724))*.25)&&near(v,(.12+.76*(.5-(y-height)/.181))*.125),
        tag+' atlas address',j,u,v)
      plates[role-90].push(j)
    }
  }
  check(plates.every(a=>a.length===6&&new Set(a).size===4),tag+' doubled sign',plates)
  const poly=tri.filter(p=>p.minY<3.14)
  console.log(tag,'triangles',tri.length,'lower',poly.length)
  return (eye,target)=>{
    const v=sub(target,eye),low=min(eye[1],target[1]),high=max(eye[1],target[1])
    let t=1.02,role=0
    for(const p of poly){
      if(p.maxY<low-eps||p.minY>high+eps)continue
      const q=cross(v,p.f),det=dot(p.e,q)
      if(abs(det)<1e-12)continue
      const u=sub(eye,p.a),x=dot(u,q)/det
      if(x< -eps||x>1+eps)continue
      const r=cross(u,p.e),y=dot(v,r)/det
      if(y< -eps||x+y>1+eps)continue
      const k=dot(r,p.f)/det
      if(k<0||k>=t)continue
      t=k;role=p.role
    }
    totals.rays++
    return {t,role,point:eye.map((a,i)=>a+v[i]*t)}
  }
}

const themes=(process.env.THEMES??'alpine,ice,badlands').split(',')
for(const theme of themes){
  const y={ice:2.73,badlands:2.38,alpine:2.57}[theme],seats=[]
  const h={ice:7.64,badlands:8.83,alpine:8.46}[theme]
  function view(w,eye,target,fov,test){
    const {data,count}=image(w,eye,target,fov)
    const n=seats.length
    if(test)check(count[test]>=1350,theme+' view '+n,count)
    seats.push({input:data,raw:{width:W,height:H,channels:3},left:n%2*(W+gap),top:Math.floor(n/2)*(H+gap)})
    console.log(theme,'view',n,count)
  }
  for(const lod of [0,1,2]){
    const id=theme+'/'+lod,w=new Works()
    lantern(w,theme,lod)
    const cast=sample(w,id,y)
    for(const s of [-1,1]){
      for(const [x,eyeY,z] of [[12.59,1.21,4.12],[6.448,1.552,4.02],[4.528,1.277,2.251],[2.68,1.66,-1.92],
          [2.42,1.47,-1.31],[4.701,1.812,-1.217],[6.31,2.41,4.17],[10.05,2.83,2.917]]){
        const eye=[x*s,eyeY,z]
        for(let k=0;k<=4;k++)for(let j=0;j<=22;j++){
          const q=[s*.244,y+.0885*(k/2-1),.354*(j/11-1)]
          const hit=cast(eye,q)
          check(near(hit.t,1)&&hit.role===(s===1?90:91),id+' aperture '+s,key(eye),key(q),hit)
          totals.signs++
        }
      }
      const lower=cast([s*.088,.904,1.862],[0,.782,.29])
      check(lower.point[2]>.323&&lower.point[2]<.36,id+' buried disconnect',lower)
      const ground=cast([s*.21,-.31,.223],[s*.21,0,.223])
      check(near(ground.t,1),id+' foot contact',ground)
      totals.base++
    }
    if(theme==='ice'&&lod>0)for(const s of [-1,1]){
      const point=[s*.269,h-.328,.158]
      const hit=[.091,-.091].map(d=>point[1]+d)
      // The full pivot must fit on the broad flat of the bearing cheek.
      const cheek=[]
      for(let j=0;j<w.g.pos.length;j+=3){
        const [x,q,z]=w.g.pos.slice(j,j+3)
        if(near(x,s*.2555)&&q>h-1.01&&q<h-.2&&z<.314&&z>-.089)cheek.push([q,z])
      }
      check(cheek.length>=4&&min(...cheek.map(([q])=>q))<hit[1]&&max(...cheek.map(([q])=>q))>=hit[0]&&
        max(...cheek.map(([,z])=>z))>.249&&min(...cheek.map(([,z])=>z))<.067,id+' bearing seat',cheek)
      const rim=w.g.pos.some((x,j)=>!(j%3)&&near(x,point[0])&&
        near(Math.hypot(w.g.pos[j+1]-point[1],w.g.pos[j+2]-point[2]),.091))
      check(rim,id+' missing spindle')
      totals.bolts++
    }
    totals.models++
    if(!sharp)continue
    view(w,[2.036,y+.104,1.214],[0,y,.027],.368,3)
    view(w,[.992,.932,2.018],[0,.626,.012],.632,2)
    if(lod===2){
      view(w,[-1.613,1.44,-1.45],[0,y,-.029],.402,3)
      view(w,[-.871,.988,-1.466],[0,.678,-.128],.731,2)
      if(theme==='ice'){
        view(w,[1.85,h-.19,1.22],[.2,h-.331,.103],.815,0)
        view(w,[2.18,h-.89,.27],[.219,h-.29,.119],.699,0)
      }
    }
  }
  if(sharp)await sharp({create:{width:W*2+gap,height:(H+gap)*seats.length/2-gap,channels:3,background:'#242628'}})
    .composite(seats).jpeg({quality:96,chromaSubsampling:'4:4:4'}).toFile('kerbCabinet-'+theme+'.jpg')
}
console.log({...totals,flags:problems.size,examples:[...problems].slice(0,16)})
if(problems.size)process.exitCode=1
