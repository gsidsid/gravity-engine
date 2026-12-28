// Hosted Node 24. Run alongside fleetcheck and roadpress for IDs 3 and 5.
// SHEET=1 writes the production shell and closest visible surface views.
import {createRequire} from 'node:module'
import {Works,library,root} from '../terrace/load.mjs'
const {vehicle,lamps}=await library('../urban/fleet/schedule.ts')
const {fleet}=await library('../urban/fleet.ts')
const {cross,dot,sub,unit}=await library('../vessel/geometry.ts')
const {windPost,cheekRail}=await library('mobility/motor/pressingCoach.ts')
const {frontLip,vaneCount,airBlade,exchange}=await library('mobility/motor/pressingIntake.ts')
const {headsign}=await library('mobility/motor/pressworkTram.ts')
const {request,access}=await library('mobility/motor/curbDoor.ts')
const {airChannel,rainBrow,frontWing}=await library('mobility/heavy/pressingReefer.ts')
const {coldSignal,topIntake,coldIntake}=await library('mobility/heavy/curbFreight.ts')
const {shorePower}=await library('mobility/heavy/curbPower.ts')
const themes=(process.env.THEMES??'alpine,ice,badlands').split(',')
const sheet=process.env.SHEET==='1'
const sharp=sheet?createRequire(new URL('station.ts',root))('sharp'):null

// kerbscoops fleetcheck totals. The preceding commuter changes skip both.
const previous={
  alpine:[[5572,22973,54107],[8750,32842,69360]],
  ice:[[5588,22621,53201],[8602,32788,69242]],
  badlands:[[5632,23268,54056],[8730,32585,69295]],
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

  if(b.model===3){
    if(b.mid)draw('header',()=>headsign(b))
    for(const s of sides){
      if(b.mid){
        draw('pillar'+s,()=>windPost(b,s))
        draw('recess'+s,()=>exchange(b,s))
      }
      for(let j=0;j<vaneCount(b);j++)draw('vane'+s+'/'+j,()=>airBlade(b,s,j))
      if(!b.mid)continue
      for(const q of sides){
        draw('post'+s+'/'+q,()=>cheekRail(b,s,q,frontLip(b)))
        draw('control'+s+'/'+q,()=>{request(b,s,q);access(b,s,q)})
      }
    }
  }else{
    draw('visor',()=>rainBrow(b,2.988-.336))
    draw('intake',()=>topIntake(b))
    draw('radiator',()=>coldIntake(b))
    for(const s of sides){
      draw('feed'+s,()=>airChannel(b,s))
      draw('wing'+s,()=>frontWing(b,s))
      draw('lamp'+s,()=>coldSignal(b,s))
      draw('plug'+s,()=>shorePower(b,s))
    }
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
    for(let i=0;i<g.idx.length;i+=3)if(names[i/3]&&/^(wing|pillar|recess|post|feed|vane|visor|header)/.test(names[i/3])){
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


let blades=0,minVane=Infinity,controls=0
function sight(g,b,names,tag){
  const all=[],emit=[],bladeTargets=new Map()
  const [,h,front]=lamps[b.model]
  for(let i=0;i<g.idx.length;i+=3){
    const tri=face(g,i),[a,c,d]=tri,j=g.idx[i],n=at(g.norm,j)
    const center=a.map((x,k)=>(x+c[k]+d[k])/3)
    const coat=lens(g,j),name=names[i/3]??''
    all.push({a,u:sub(c,a),v:sub(d,a),lo:a.map((x,k)=>Math.min(x,c[k],d[k])),
      hi:a.map((x,k)=>Math.max(x,c[k],d[k])),name})
    if([5,9].includes(coat)&&tri.every(p=>Math.abs(p[2]-front)<.00001&&Math.abs(p[1]-h)<.26))
      emit.push(center,...tri.map(p=>p.map((v,k)=>.83*v+.17*center[k])))
    if(name.startsWith('vane')&&Math.abs(center[0])>1.091&&Math.abs(n[0])>.47){
      if(!bladeTargets.has(name))bladeTargets.set(name,[])
      bladeTargets.get(name).push(center)
    }
    if(/^(vane|post|pillar|recess)/.test(name)&&tri.some(p=>Math.abs(p[2])<.89&&Math.abs(p[0])>1&&p[1]<2.18))
      flags.add(tag+' door envelope '+name+' '+fmt(a))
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
      return name||fmt(a)
    }
    return null
  }
  const frontSide=all.filter(f=>f.hi[2]>front+.000001)
  if(emit.length<4)flags.add(tag+' missing lamps')
  for(const x of [-8,-3.8,0,3.8,8])for(const y of [.61,1.58,2.41])
    for(const t of emit){
      const block=cast([x,y,front+5.67],t,frontSide)
      if(block)flags.add(tag+' blocked front '+fmt(t)+' by '+block)
    }
  if(b.model!==3)return
  for(const s of sides){
    const cluster=all.filter(f=>(s>0?f.hi[0]:-f.lo[0])>1.08&&f.lo[2]<-.9)
    for(let j=0;j<vaneCount(b);j++){
      const name='vane'+s+'/'+j,spots=bladeTargets.get(name)??[]
      if(!spots.length){flags.add(tag+' no target '+name);continue}
      blades++
      // Require the exposed leading lip of every vane in both oblique
      // directions and from normal incidence at passenger eye height.
      for(const shift of [-.93,0,.93]){
        const clear=spots.filter(t=>cast([s*3.6,1.55,t[2]+shift],t,cluster)===null)
        const ratio=clear.length/spots.length
        minVane=Math.min(minVane,ratio)
        if(ratio<.65)flags.add(tag+' buried '+name+' '+shift+' '+clear.length+'/'+spots.length)
      }
    }
  }
}

// Geometry sheet in neutral workshop light. Interpolate the emission,
// finish and actual vertex normals. This intentionally omits the dynamic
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


const cameras=[
  [
    [[0,1.24,0],[.78,.161,.58],6.7],
    [[1,1.524,-1.477],[1,.021,.145],2.973],
    [[0,1.745,2.047],[.566,.412,1],4.31],
    [[0,1.153,0],[-.95,.126,.291],6.62],
    [[0,1.247,0],[-1,.067,-.475],6.702],
  ],[
    [[0,1.427,.207],[.757,.266,.835],6.913],
    [[0,2.329,1.796],[.412,.478,1],3.772],
    [[0,.83,2.718],[.375,.231,1],3.13],
    [[0,1.374,0],[-.896,.093,.578],7.129],
    [[0,1.356,0],[-1,.141,-.212],6.876],
  ],
]
for(const [j,theme] of themes.entries())for(const [m,id] of [3,5].entries())for(const lod of [0,1,2]){
  const w=new Works(),g=w.g,b=vehicle(new Works(),theme,id,lod)
  const tag=[theme,id,lod].join('/')
  fleet(w,theme,id,lod)
  const tri=g.idx.length/3,verts=g.pos.length/3,old=previous[theme][m][lod]
  if(tri>(lod?1.08:1)*old)flags.add(tag+' triangles '+tri+'/'+old)
  const map=lod||id===3?tags(b):new Map(),names=[],left=new Set(map.keys())
  if(map.size)for(let i=0;i<g.idx.length;i+=3){
    const k=key(face(g,i))
    names.push(map.get(k))
    left.delete(k)
  }
  if(left.size)flags.add(tag+' missing production triangles '+left.size)
  sight(g,b,names,tag)
  const swept=lod?arch(w,b,names,tag):null
  const visible=new Map()
  if(map.size)for(const [v,config] of cameras[m].entries()){
    const high=sheet&&lod===2&&v<3
    const view=project(g,names,config,high?1392:380)
    for(const [name,n] of view.visible)visible.set(name,(visible.get(name)??0)+n)
    if(high){
      const input=await sharp(view.data,{raw:{width:view.w,height:view.h,channels:3}}).resize(728,415).png().toBuffer()
      plates.push({input,left:v*736,top:(j*2+m)*423})
    }
  }
  for(const name of new Set(map.values()))if((visible.get(name)??0)<9)flags.add(tag+' obscured '+name)
  for(const name of visible.keys())if(/^(plug|control|lamp)/.test(name))controls++
  console.log(tag,{tri,verts,growth:+((tri/old-1)*100).toFixed(2),registered:map.size,sweptMm:swept===null?null:Math.round(swept*1000),
    minVisible:map.size?Math.min(...visible.values()):null})
  assemblies++
}
if(sheet)await sharp({create:{width:2200,height:846*themes.length-8,channels:3,background:'#151b1d'}})
  .composite(plates).png().toFile('coachfit.png')
for(const f of [...flags].slice(0,48))console.log('FAIL',f)
console.log({assemblies,arcs,gap,rays,blades,minVane,controls,issues:flags.size})
if((flags.size||assemblies!==6*themes.length||arcs!==20*themes.length)&&process.env.STRICT!=='0')process.exitCode=1
