// SHEET=1 node tools/capital/dispatch/rivaFold.mjs
// Compare the old and new Riva wheel arches on the very same rolling
// stock. Keep the original angle-based count and separately record the
// exposed area of dark liner materials, excluding the painted turnover.
import {createRequire} from 'node:module'
import {Works,library,root} from '../terrace/load.mjs'
const {fleet}=await library('../urban/fleet.ts')
const {unit,cross,sub,dot}=await library('../vessel/geometry.ts')
const sharp=process.env.SHEET==='1'&&createRequire(new URL('station.ts',root))('sharp')
const point=(v,n)=>v.slice(3*n,3*n+3)
const W=618,H=405,gapPixels=4
const flags=new Set()
const check=(ok,...message)=>{if(!ok&&flags.size<42)flags.add(message.join(' '))}
const {min,max,abs}=Math
function image(g,from,target,focal,width,height,wheels=-1,axle=0){
  const f=unit(sub(target,from)),right=unit(cross(f,[0,1,0])),up=unit(cross(right,f))
  const depth=new Float32Array(width*height).fill(Infinity),data=Buffer.alloc(3*depth.length,222)
  const hits=new Uint8Array(width*height),projected=[]
  for(let i=0;i<g.pos.length/3;i++){
    const q=sub(point(g.pos,i),from),z=dot(q,f)
    projected.push([width*(.5+dot(q,right)*focal/z),height*.5-width*dot(q,up)*focal/z,1/z])
  }
  for(let j=0;j<g.idx.length;j+=3){
    const ids=g.idx.slice(j,j+3),[a,b,c]=ids.map(i=>projected[i])
    if(a[2]<=0||b[2]<=0||c[2]<=0)continue
    const u=sub(b,a),v=sub(c,a),D=u[0]*v[1]-u[1]*v[0]
    if(D<.00001)continue
    const left=Math.max(0,Math.floor(Math.min(a[0],b[0],c[0]))),rightmost=Math.min(width,Math.ceil(Math.max(a[0],b[0],c[0])))
    const top=Math.max(0,Math.floor(Math.min(a[1],b[1],c[1]))),base=Math.min(height,Math.ceil(Math.max(a[1],b[1],c[1])))
    let liner=false
    if(j<wheels){
      const [l,r,t]=ids.map(i=>point(g.pos,i))
      const dy=(l[1]+r[1]+t[1])/3-.343,dz=(l[2]+r[2]+t[2])/3-axle
      if(dy>0&&Math.hypot(dy,dz)<.38&&l[0]*from[0]>0){
        const n=unit(cross(sub(t,l),sub(r,l)))
        liner=n[1]*dy+n[2]*dz<-.215
      }
    }
    const rgb=ids.map(i=>{
      const n=point(g.norm,i),view=-dot(n,f)
      const amount=g.finish[2*i+1]===70?1.49:.58+.59*Math.max(0,.83*n[1]-.44*n[0]+.32*n[2])+.28*Math.max(0,view)
      return g.tint.slice(i*4,i*4+3).map(v=>amount*v*255)
    })
    for(let y=top;y<base;y++)for(let x=left;x<rightmost;x++){
      const dx=x+.5-a[0],dy=y+.5-a[1],i=(dx*v[1]-dy*v[0])/D,k=(dy*u[0]-dx*u[1])/D
      if(i<0||k<0||i+k>1)continue
      const z=1/(a[2]+i*u[2]+k*v[2]),j=x+width*y
      if(z>=depth[j])continue
      depth[j]=z
      hits[j]=liner?([67,68].includes(g.finish[2*ids[0]+1])?2:1):0
      for(let c=0;c<3;c++)data[3*j+c]=Math.min(255,Math.round(rgb[0][c]*(1-i-k)+rgb[1][c]*i+rgb[2][c]*k))
    }
  }
  for(let k=0;k<depth.length;k++)if(Number.isFinite(depth[k])){
    let ao=0
    for(const j of [1,-1,width,-width,width+1,width-1,-width+1,-width-1]){
      if(depth[k+j]+.013<depth[k])ao+=.037
      if(depth[k+j*6]+.081<depth[k])ao+=.022
      if(depth[k+j*23]+.28<depth[k])ao+=.019
    }
    for(let c=0;c<3;c++)data[k*3+c]*=1-ao
  }
  return {data,inside:hits.reduce((a,b)=>a+(b?1:0),0),dark:hits.reduce((a,b)=>a+(b===2?1:0),0)}
}
const {vehicle}=await library('../urban/fleet/schedule.ts')
const {chariotFrame:frame}=await library('mobility/motor/chariot.ts')
const {monocoque,rib}=await library('mobility/motor/monocoque.ts')
const {fareWell}=await library('mobility/motor/fareWell.ts')
const {fareWheels}=await library('mobility/motor/fareWheels.ts')
const mm=x=>+(x*1000).toFixed(2)
const previous={...frame,arch:.376,welt:.031,wing:undefined}
check(typeof frame.wing==='function'&&abs(frame.arch+frame.welt-.407)<1e-9,'sill opening')
function sight(center,heading,eye,target,fov){
  const loc=p=>{
    const [x,y,z]=sub(p,center),[dx,dz]=heading
    return [x*dz-z*dx,y,x*dx+z*dz]
  }
  return [loc(eye),loc(target),H*.5/(W*Math.tan(fov*.5))]
}
const poses=[
 sight([9071.547552543458,510.014,7994.138031196445],[-.6324250432509012,.7746215622283541],
    [9067.47998370079,511.09040600000003,7991.652059798295],[9071.496958539998,510.72974,7994.200000921423],.8630886644565922),
 sight([9164.361548076766,553.014,8105.686663171962],[.9234766547721096,-.38365462083873564],
    [9161.738890286451,554.5386144,8110.94926501718],[9164.287669944384,553.72974,8105.717355541629],.777195232703569),
 sight([8708.12901391966,510.014,8470.486663755084],[.6460474542200001,-.7632972467498209],
    [8708.292792267666,511.3268624,8464.217150026312],[8708.180697715998,510.72974,8470.425599975344],.6592443046179034),
]

// Minimum distance of every inside face from the spindle. Spin and
// steering are rigid rotations about it, so even the space BETWEEN
// control vertices must miss the entire wheel at simultaneous full lock.
function clearance(a,b,c){
  const u=sub(b,a),v=sub(c,a),n=cross(u,v),l=dot(n,n)
  if(l<1e-20)return -1
  const i=dot(cross(v,a),n)/l,j=dot(cross(a,u),n)/l
  if(i>=0&&j>=0&&i+j<=1)return abs(dot(a,n))/Math.sqrt(l)
  const edge=(p,q)=>{
    const h=sub(q,p),k=max(0,min(1,-dot(p,h)/dot(h,h)))
    return Math.hypot(p[0]+k*h[0],p[1]+k*h[1],p[2]+k*h[2])
  }
  return min(edge(a,b),edge(b,c),edge(c,a))
}
function facet(q,center){
  const pos=q.pos,triangles=[]
  let gap=Infinity
  for(let i=0;i<q.idx.length;i+=3){
    const [p,l,r]=q.idx.slice(i,i+3).map(k=>sub(point(pos,k),center))
    gap=min(gap,clearance(p,l,r))
    const u=sub(l,p),v=sub(r,p)
    triangles.push({p,u,v,n:cross(u,v),lo:min(p[0],l[0],r[0]),hi:max(p[0],l[0],r[0])})
  }
  const hit=(from,dir,inside)=>{
    let t=inside?Infinity:-Infinity
    for(const {p,u,v,n,lo,hi} of triangles){
      if(inside&&(from[0]<lo-1e-9||from[0]>hi+1e-9))continue
      const denom=dot(dir,n)
      if(abs(denom)<1e-12)continue
      const s=sub(from,p),k=dot(dir,cross(s,v))/denom
      if(k< -1e-7||k>1.0000001)continue
      const j=dot(dir,cross(u,s))/denom
      if(j< -1e-7||k+j>1.0000001)continue
      const h=-dot(s,n)/denom
      if(h>0)t=inside?min(t,h):max(t,h)
    }
    return t
  }
  return {gap,hit}
}

function envelope(work,b,s,z,tag){
  const {r,track,halfTyre}=b
  const q=new Works(),n=vehicle(q,b.theme,0,b.fine?2:b.mid?1:0)
  const rim=[]
  fareWell(n,frame,s,z,rib,([station],foot)=>rim.push([station,foot]))
  const {hit,gap}=facet(q.g,[track*s,r,z])
  const closure=rim.every(([station,p])=>abs(p[2]-station)<1e-6&&
    abs(Math.hypot(p[1]-r,p[2]-z)-.407)<1e-6)
  check(closure&&rim.length===(b.fine?32:b.mid?16:10),tag,s,z,'open heel')
  const wheels=work.uniforms.filter(([i,,g,x])=>s*work.g.pos[3*i]>0&&abs(g+32+z)<1e-7&&abs(x-r*.25)<1e-7)
  check(wheels.length===1,tag,s,z,'axle count',wheels.length)
  let sphere=0
  for(const [first,last] of wheels)for(let i=first;i<last;i++)
    sphere=max(sphere,Math.hypot(...sub(point(work.g.pos,i),[track*s,r,z])))
  check(sphere>r&&gap-sphere>.009,tag,s,z,'spin to shell',mm(gap-sphere))
  let lo=Infinity,hi=-Infinity,reach=0
  for(let j=0;j<120;j++){
    const a=Math.PI*(j+.5)/120,v=Math.sin(a),u=-Math.cos(a)
    for(const x of [.46,.59,.714,.787,.832]){
      const h=hit([s*(x-track),0,0],[0,v,u],true)
      lo=min(h,lo);hi=max(h,hi)
      check(h>=.363&&h<.377,tag,s,z,x,'exposed gap',j,mm(h))
    }
    const roll=frame.arch+.004
    const flange=hit([0,roll*v,roll*u],[s,0,0],false)-halfTyre
    check(flange>.016&&flange<.053,tag,s,z,'unsupported flare',j,mm(flange))
    reach=max(reach,flange)
  }
  return {sweep:mm(gap-sphere),inner:[mm(lo),mm(hi)],widest:mm(reach)}
}
function shell(theme,d,f){
  const kit=new Works(),b=vehicle(kit,theme,0,d)
  monocoque(b,f)
  const wheels=kit.g.idx.length
  fareWheels(b)
  return [kit.g,wheels]
}
function planes(g,a,lo=-Infinity){
  const {pos,idx,uv}=g
  const triangles=[],u=(a+1)%3,v=(a+2)%3
  for(let n=0;n<idx.length;n+=3){
    const [p,q,r]=idx.slice(n,n+3).map(i=>point(pos,i))
    if(max(p[a],q[a],r[a])<lo)continue
    const b=sub(q,p),c=sub(r,p),det=b[u]*c[v]-b[v]*c[u]
    if(abs(det)<1e-12)continue
    const band=g.finish[2*idx[n]+1]
    triangles.push({p,b,c,det,band,l:min(p[u],q[u],r[u]),h:max(p[u],q[u],r[u]),
      k:min(p[v],q[v],r[v]),j:max(p[v],q[v],r[v])})
  }
  return (s,t)=>{
    const out=[]
    for(const {l,h,k,j,p,b,c,det,band} of triangles){
      if(s<l-1e-6||s>h+1e-6||t<k-1e-6||t>j+1e-6)continue
      const i=((s-p[u])*c[v]-(t-p[v])*c[u])/det,w=((t-p[v])*b[u]-(s-p[u])*b[v])/det
      if(i>=-1e-7&&w>=-1e-7&&i+w<=1.0000001)out.push({d:p[a]+i*b[a]+w*c[a],band,facing:det>0})
    }
    return out.sort((a,b)=>a.d-b.d)
  }
}

const {hireSide}=await library('mobility/motor/fareDoors.ts')
function cutlines(work,theme,d,tag){
  if(!d)return []
  const full=planes(work.g,0),measure=[]
  for(const s of [-1,1]){
    const panel=new Works()
    hireSide(vehicle(panel,theme,0,d),s,frame)
    const {pos,finish}=panel.g
    for(const end of [-1,1]){
      const levels=new Map()
      for(let i=0;i<pos.length/3;i++){
        if(finish[2*i+1]!==67)continue
        const [x,y,z]=point(pos,i)
        if(x*s<.82||y<.428||y>.798||z*end<.978||z*end>1.338)continue
        const row=levels.get(y)??[]
        row.push(z)
        levels.set(y,row)
      }
      const line=[...levels].sort(([h],[k])=>h-k).map(([y,row])=>{
        const a=min(...row),b=max(...row)
        check(abs(b-a-.0051)<.000001,tag,s,end,'strip width',y,mm(b-a))
        return [y,(a+b)/2]
      })
      check(line.length>=(d===2?11:8),tag,s,end,'insufficient stations',line.length)
      let slope=0,bend=0,visible=0,total=0,hidden=[]
      for(let i=1;i<line.length;i++){
        const [v,w]=line[i-1],[y,z]=line[i],theta=Math.atan2(end*(z-w),y-v)*180/Math.PI
        check(theta>=-1e-4&&theta<62,tag,s,end,'reversal',y,theta)
        bend=max(bend,abs(theta-slope))
        slope=theta
        for(const k of [.109,.295,.499,.683,.901]){
          const h=v+(y-v)*k,q=w+(z-w)*k
          const first=full(h,q).at(s<0?0:-1)
          if(first?.band===67)visible++
          else hidden.push([mm(h),mm(q),first?.band])
          total++
        }
      }
      check(bend<=(d===2?22:31),tag,s,end,'sharp seam',bend)
      check(visible>=total*.95,tag,s,end,'lost gasket',visible,total,JSON.stringify(hidden))
      measure.push({visible,total,bend:+bend.toFixed(2)})
    }
  }
  return measure
}
for(const theme of (process.env.THEMES||'alpine,ice,badlands').split(',')){
  const tiles=[]
  for(const d of [0,1,2]){
    const tag=theme+'/'+d,work=new Works(),b=vehicle(new Works(),theme,0,d)
    fleet(work,theme,0,d)
    const before=shell(theme,d,previous),after=shell(theme,d,frame)
    const extra=(after[0].idx.length-before[0].idx.length)/3
    check(extra<=[354,500,2070][d],tag,'triangle increase',extra)
    const seats=[]
    for(const s of [-1,1])for(const z of b.axles)seats.push(envelope(work,b,s,z,tag))
    const door=cutlines(work,theme,d,tag)
    const cut=[]
    for(const [column,j] of [2,1,0].entries()){
      const eye=poses[j][0],z=b.axles[j===1?0:1],side=Math.sign(eye[0])
      const target=[side*.792,.436,z],focus=j===0?3.01:2.965
      const insert=async(row,data)=>{
        if(!sharp||d!==2)return
        const input=await sharp(data,{raw:{width:W,height:H,channels:3}}).png().toBuffer()
        tiles.push({input,left:column*(W+gapPixels),top:row*(H+gapPixels)})
      }
      const frames=[],materials=[]
      if(j!==0||d===2){
        for(const [g,wheels] of [before,after]){
          const {data,inside,dark}=image(g,eye,target,focus,W,H,wheels,z)
          await insert(frames.length,data)
          frames.push(inside)
          materials.push(dark)
        }
        const [old,now]=frames
        const [beforeDark,afterDark]=materials
        check(beforeDark>100&&afterDark<beforeDark,tag,j,'liner exposure',beforeDark,afterDark)
        cut.push({old,now,beforeDark,afterDark,interiorChange:Math.round(100*(now-old)/max(1,old))})
      }
      if(d===2&&sharp){
        const {data}=image(work.g,eye,target,focus,W,H)
        await insert(2,data)
        const shot=j===0?[side*.878,.257,.993]:[side*.9,.618,j===1?-1.151:1.103]
        await insert(3,image(work.g,eye,shot,5.473,W,H).data)
      }
    }
    for(const {old,now} of cut.slice(0,2))check(old>100&&now<old*.91,tag,'unreturned lip',old,now)
    console.log(tag,JSON.stringify({triangles:work.g.idx.length/3,extra,seats,cut,door}))
  }
  if(sharp)await sharp({create:{width:(W+gapPixels)*3-gapPixels,height:(H+gapPixels)*4-gapPixels,
    channels:3,background:'#172028'}}).composite(tiles).jpeg({quality:95,chromaSubsampling:'4:4:4'}).toFile('rivaFold-'+theme+'.jpg')
}
console.log([...flags],{flags:flags.size})
if(flags.size)process.exitCode=1
