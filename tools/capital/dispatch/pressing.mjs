// Hosted Node 24. Pair with "fleetcheck.mjs 0 4" and "roadpress.mjs 0 4".
// SHEET=1 saves oblique, hood and flank views of the actual passenger bodies.
import {createRequire} from 'node:module'
import {Works,library,root} from '../terrace/load.mjs'
const {vehicle,lamps}=await library('../urban/fleet/schedule.ts')
const {fleet}=await library('../urban/fleet.ts')
const {cross,dot,sub,unit}=await library('../vessel/geometry.ts')
const {rib}=await library('mobility/motor/monocoque.ts')
const {chariotFrame}=await library('mobility/motor/chariot.ts')
const {estateFrame}=await library('mobility/motor/estate.ts')
const {drawnWing}=await library('mobility/motor/pressingWing.ts')
const {brow,detectorBridge}=await library('mobility/motor/pressingNose.ts')
const {estateSocket,estateBlade}=await library('mobility/motor/pressingEstate.ts')
const {hireDoors,hoodSlots}=await library('mobility/motor/pressingCab.ts')
const {returnWing}=await library('mobility/motor/closures.ts')
const {mirror}=await library('mobility/motor/die.ts')
const themes=(process.env.THEMES??'alpine,ice,badlands').split(',')
const sheet=process.env.SHEET==='1'
const sharp=sheet?createRequire(new URL('station.ts',root))('sharp'):null
// kerbscoops fleetcheck. Includes the articulated wheels and the newer
// mirror/marker hardware already present at the kerbseal starting point.
const previous={
  alpine:[[4566,16268,41632],[4314,14968,40224]],
  ice:[[4554,16301,41725],[4302,15148,40464]],
  badlands:[[4590,16136,41772],[4338,14980,40424]],
}
const sides=[-1,1],flags=new Set(),plates=[]
const at=(p,i)=>p.slice(3*i,3*i+3)
const fmt=p=>p.map(v=>+v.toFixed(5)).join(',')
const face=(g,i)=>g.idx.slice(i,i+3).map(j=>at(g.pos,j))
const key=([a,b,c])=>a.map((v,j)=>Math.round((v+2*b[j]+3*c[j])*1e7)).join(',')
const lens=(g,j)=>Math.floor((-4-g.uv[2*j+1])*.5)
let rays=0,gap=Infinity,assemblies=0,arcs=0
function tags(b){
  const g=b.t,map=new Map()
  const draw=(name,fn)=>{
    const first=g.idx.length
    fn()
    for(let i=first;i<g.idx.length;i+=3)map.set(key(face(g,i)),name)
  }
  const wagon=b.model===4
  draw('visor',()=>brow(b,[]))
  if(!wagon)draw('detector',()=>detectorBridge(b))
  if(!wagon)draw('extractor',()=>hoodSlots(b))
  if(wagon&&b.fine)draw('socket',()=>estateSocket(b))
  for(const s of sides){
    if(wagon)draw('blade'+s,()=>estateBlade(b,s))
    else draw('doors'+s,()=>hireDoors(b,s))
    draw('case'+s,()=>mirror(b,s,wagon?[s*.828,1.091,.887]:[s*.747,.934,.934],wagon?.17:.144))
    draw('wing'+s,()=>drawnWing(b,wagon?estateFrame:chariotFrame,s,rib))
    for(const end of sides)draw('wrap'+s+'/'+end,()=>returnWing(b,end,s))
  }
  return map
}

// Point to triangle, including all three edges. The enclosing sphere
// of every driven vertex covers every possible spin and steering angle.
function clearance(a,b,c){
  const ab=sub(b,a),ac=sub(c,a),n=cross(ab,ac)
  const bc=sub(c,b),ca=sub(a,c)
  if(dot(cross(ab,a),n)<=0&&dot(cross(bc,b),n)<=0&&dot(cross(ca,c),n)<=0)
    return Math.abs(dot(n,a))/Math.hypot(...n)
  let d=Infinity
  for(const [p,v] of [[a,ab],[b,bc],[c,ca]]){
    const t=Math.max(0,Math.min(1,-dot(p,v)/dot(v,v)))
    d=Math.min(d,Math.hypot(...p.map((x,i)=>x+t*v[i])))
  }
  return d
}
function arch(w,b,names,tag){
  const {r,track,axles}=b,g=w.g
  let count=0,d=Infinity
  for(const s of sides)for(const z of axles){
    const sets=w.uniforms.filter(([i,,v,u])=>s*g.pos[3*i]>0&&Math.abs(v+32+z)<1e-6&&Math.abs(u-.25*r)<1e-6)
    if(sets.length!==1)throw Error(tag+' axle '+s+'/'+z)
    const [first,end]=sets[0],hub=[s*track,r,z]
    let sweep=0
    for(let i=first;i<end;i++)sweep=Math.max(sweep,Math.hypot(...sub(at(g.pos,i),hub)))
    for(let i=0;i<g.idx.length;i+=3)if(names[i/3]==='wing'+s){
      const h=clearance(...face(g,i).map(p=>sub(p,hub)))
      d=Math.min(d,h-sweep)
      count++
    }
    arcs++
  }
  if(count<2000||!(d>.007))flags.add(tag+' swept '+fmt([d,count]))
  gap=Math.min(d,gap)
  return d
}

function sight(g,b,names,tag){
  const all=[],emit=[],marker=new Map(),mirrors=new Map(),trim=[]
  const [,h,front]=lamps[b.model]
  for(let i=0;i<g.idx.length;i+=3){
    const tri=face(g,i),[a,c,d]=tri,j=g.idx[i],n=at(g.norm,j)
    const center=a.map((x,k)=>(x+c[k]+d[k])/3)
    const s=Math.sign(center[0]),end=Math.sign(center[2])
    const coat=lens(g,j),stock=g.finish[2*j+1]
    const name=names[i/3]??''
    all.push({a,u:sub(c,a),v:sub(d,a),lo:a.map((x,k)=>Math.min(x,c[k],d[k])),
      hi:a.map((x,k)=>Math.max(x,c[k],d[k])),name})
    if([5,6,9].includes(coat)&&tri.every(p=>Math.abs(end*p[2]-front)<.00001&&Math.abs(p[1]-h)<.24))
      emit.push({end,pts:[center,...tri.map(p=>p.map((v,k)=>.83*v+.17*center[k]))]})
    if(name.startsWith('wrap')&&stock===69&&n[0]*s>.977){
      if(!marker.has(name))marker.set(name,[])
      marker.get(name).push(center)
    }
    if(name.startsWith('case')&&n[2]<-.999&&Math.abs(center[2]-(b.model===4?.635:.708))<.00001)
      mirrors.set(name,center[2])
    if(b.mid&&b.model===4&&center[2]>1.45&&center[2]<2.243&&center[1]>.844&&n[1]>.7){
      const colour=g.tint.slice(j*4,j*4+3).reduce((a,v)=>a*256+Math.round(v*255),0)
      if((colour===0xd1ba91&&Math.abs(center[0])<.03)||(colour===0x968c7a&&Math.abs(center[0])<.689))
        trim.push(center)
    }
  }
  const cast=(eye,t,group)=>{
    const ray=sub(t,eye)
    rays++
    for(const {a,u,v,name} of group){
      const p=cross(ray,v),det=dot(p,u)
      if(Math.abs(det)<1e-14)continue
      const s=sub(eye,a),q=cross(s,u)
      const e=dot(s,p)/det,f=dot(ray,q)/det,k=dot(v,q)/det
      if(e<0||f<0||e+f>1||k<=0||k>=.9999998)continue
      flags.add(tag+' concealed '+fmt(t)+' by '+name+' '+fmt(a))
      return
    }
  }
  if(b.mid&&b.model===4){
    const crown=all.filter(f=>f.hi[2]>1.44&&f.hi[1]>.843)
    for(const position of [-1,0,1]){
      const runner=trim.filter(p=>(Math.abs(p[0])<.03?0:Math.sign(p[0]))===position)
      if(runner.length<4)flags.add(tag+' absent bonnet runner '+position)
      for(const p of runner)cast([p[0],2.6,p[2]],p,crown)
    }
  }
  for(const s of sides){
    const blockers=all.filter(f=>(s>0?f.hi[2]:-f.lo[2])>front+.000001)
    const targets=emit.filter(o=>o.end===s)
    if(targets.length<4)flags.add(tag+' missing lights '+s)
    for(const x of [-8,-2.8,0,2.8,8])for(const y of [.7,1.61,2.47])
      for(const {pts} of targets)for(const p of pts)cast([x,y,s*(front+6.6)],p,blockers)
    if(!b.mid)continue
    const side=all.filter(f=>(s>0?f.hi[0]:-f.lo[0])>.82)
    for(const end of sides){
      const points=marker.get('wrap'+s+'/'+end)
      if(!points){flags.add(tag+' missing side marker '+s+'/'+end);continue}
      for(const p of points)for(const k of [-.73,0,.73])
        cast([s*3.1,1.32,p[2]+k],p,side)
    }
    const z=mirrors.get('case'+s)
    if(z===undefined){flags.add(tag+' missing mirror '+s);continue}
    for(const u of [-.035,0,.035])for(const w of [-.014,.014])for(const x of [1.29,2.41])
      cast([s*x,1.5,z-3.23],[s*(b.half-.081+u),(b.model===4?1.163:1.006)+w,z],side)
  }
}

// Geometry sheet in neutral workshop light. Interpolate actual vertex
// normals on each surface. This intentionally omits the dynamic
// per-fleet repainting pass so the die's own highlights can be judged.
function project(g,names,config,w){
  const [look,eye,width]=config
  const h=Math.round(w*.57),pitch=w/width
  const right=unit(cross([0,1,0],eye)),out=unit(eye),up=cross(out,right)
  const depth=new Float32Array(w*h).fill(-Infinity)
  const ownership=new Array(w*h),data=sheet?Buffer.alloc(w*h*3,196):null
  const points=[]
  for(let i=0;i<g.pos.length/3;i++){
    const p=sub(at(g.pos,i),look)
    points.push([.5*w+dot(p,right)*pitch,.5*h-dot(p,up)*pitch,dot(p,out)])
  }
  for(let i=0;i<g.idx.length;i+=3){
    const ids=g.idx.slice(i,i+3),[a,b,c]=ids.map(j=>points[j])
    const x0=Math.max(0,Math.floor(Math.min(a[0],b[0],c[0]))),x1=Math.min(w,Math.ceil(Math.max(a[0],b[0],c[0])))
    const y0=Math.max(0,Math.floor(Math.min(a[1],b[1],c[1]))),y1=Math.min(h,Math.ceil(Math.max(a[1],b[1],c[1])))
    if(x0>=x1||y0>=y1)continue
    const u=sub(b,a),v=sub(c,a),d=u[0]*v[1]-u[1]*v[0]
    if(d<1e-7)continue
    const owner=names[i/3]
    const normals=sheet?ids.map(j=>at(g.norm,j)):null
    const stock=g.finish[ids[0]*2+1],pulse=lens(g,ids[0])
    const colour=sheet?g.tint.slice(ids[0]*4,ids[0]*4+3):null
    for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){
      const dx=x+.5-a[0],dy=y+.5-a[1]
      const j=(dx*v[1]-dy*v[0])/d,k=(dy*u[0]-dx*u[1])/d
      if(j<0||k<0||j+k>1)continue
      const z=a[2]+j*u[2]+k*v[2],p=y*w+x
      if(z<=depth[p])continue
      depth[p]=z;ownership[p]=owner
      if(!sheet)continue
      const n=unit(normals[0].map((q,m)=>q*(1-j-k)+normals[1][m]*j+normals[2][m]*k))
      const nd=Math.max(0,dot(n,out)),ry=2*nd*n[1]-out[1]
      const sun=Math.max(0,.807*n[1]-.266*dot(n,right)+.487*nd)
      const shiny=stock===72?.69:stock===65?.83:stock===66?.9:.16
      const shade=.34+.165*nd+.524*sun
      const sky=Math.max(0,ry)*.15+.43*Math.exp(-420*(ry-.196)**2)+.17*Math.exp(-34*(ry+.248)**2)
      const light=[5,6,9].includes(pulse)
      for(let m=0;m<3;m++){
        const v=light?colour[m]*1.33:colour[m]*shade+shiny*(sky+.117*(1-nd)**3)*(.84+.08*m)
        data[p*3+m]=Math.round(Math.min(255,Math.max(0,v*255)))
      }
    }
  }
  const visible=new Map()
  for(let i=0;i<depth.length;i++){
    const name=ownership[i]
    if(name)visible.set(name,(visible.get(name)??0)+1)
    if(!sheet||!Number.isFinite(depth[i]))continue
    let ao=0
    for(const off of [-1,1,w,-w,w-1,w+1,-w-1,-w+1]){
      if(depth[i+off]>depth[i]+.009)ao+=.039
      if(depth[i+off*7]>depth[i]+.049)ao+=.026
      if(depth[i+off*17]>depth[i]+.094)ao+=.013
    }
    for(let j=0;j<3;j++)data[3*i+j]*=Math.max(.34,1-ao)
  }
  return {w,h,visible,data}
}

const views=[
  [[0,.777,0],[.84,.285,.789],4.96],
  [[0,.708,1.823],[.466,.478,1],2.523],
  [[0,.788,-.07],[-.962,.29,-.512],5.393],
  [[0,.801,.117],[-.92,.146,.306],5.417],
  [[0,.871,.234],[.927,.126,-.418],5.442],
]
for(const [j,theme] of themes.entries())for(const [m,id] of [0,4].entries())for(const lod of [0,1,2]){
  const w=new Works(),g=w.g,b=vehicle(new Works(),theme,id,lod)
  const tag=[theme,id,lod].join('/')
  fleet(w,theme,id,lod)
  const tri=g.idx.length/3,verts=g.pos.length/3,old=previous[theme][m][lod]
  if(tri>(lod?1.08:1)*old)flags.add(tag+' triangles '+tri+'/'+old)
  const map=lod?tags(b):new Map(),names=[],left=new Set(map.keys())
  if(lod)for(let i=0;i<g.idx.length;i+=3){
    const k=key(face(g,i))
    names.push(map.get(k))
    left.delete(k)
  }
  if(left.size)flags.add(tag+' missing production triangles '+left.size)
  sight(g,b,names,tag)
  const swept=lod?arch(w,b,names,tag):null
  const visible=new Map()
  if(lod)for(const [v,config] of views.entries()){
    const high=sheet&&lod===2&&v<3
    const view=project(g,names,config,high?1392:380)
    for(const [name,n] of view.visible)visible.set(name,(visible.get(name)??0)+n)
    if(high){
      const input=await sharp(view.data,{raw:{width:view.w,height:view.h,channels:3}}).resize(728,415).png().toBuffer()
      plates.push({input,left:v*736,top:(j*2+m)*423})
    }
  }
  for(const name of new Set(map.values()))if((visible.get(name)??0)<9)flags.add(tag+' obscured '+name)
  console.log(tag,{tri,verts,growth:+((tri/old-1)*100).toFixed(2),registered:map.size,sweptMm:swept===null?null:Math.round(swept*1000),
    minVisible:lod?Math.min(...visible.values()):null})
  assemblies++
}
if(sheet)await sharp({create:{width:2200,height:846*themes.length-8,channels:3,background:'#151b1d'}})
  .composite(plates).png().toFile('pressing.png')
for(const f of [...flags].slice(0,48))console.log('FAIL',f)
console.log({assemblies,arcs,gap,rays,issues:flags.size})
if((flags.size||assemblies!==6*themes.length||arcs!==16*themes.length)&&process.env.STRICT!=='0')process.exitCode=1
