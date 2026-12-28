// Hosted Node 24, both utility jobs. See fleetcheck.mjs 1 2 5 for
// full connected component and overlap proof, roadpress.mjs 1 2 for steer.
// SHEET=1 writes same-scale neutral skin details and street approaches.
import {createRequire} from 'node:module'
import {Works,library,root} from '../terrace/load.mjs'
const {vehicle,lamps}=await library('../urban/fleet/schedule.ts')
const {fleet}=await library('../urban/fleet.ts')
const {cross,dot,sub,unit}=await library('../vessel/geometry.ts')
const {bell,hopper,strap}=await library('mobility/heavy/drawbarTank.ts')
const {chargeCover,plant}=await library('mobility/heavy/drawbarTow.ts')
const {bolster,splash,foot,head}=await library('mobility/heavy/drawbarShield.ts')
const {impact}=await library('mobility/heavy/impact.ts')
const themes=(process.env.THEMES??'alpine,ice,badlands').split(',')
const sheet=process.env.SHEET==='1'
const sharp=sheet?createRequire(new URL('station.ts',root))('sharp'):null

// kerbscoops fleetcheck totals. Previous pressings skipped these two.
const previous={
  alpine:[[6302,27198,53910],[8146,29642,63154]],
  ice:[[6370,27090,53682],[8150,29738,63250]],
  badlands:[[6382,27264,53856],[8250,29810,63322]],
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

  draw('head',()=>head(b))
  for(const s of sides){
    draw('beam'+s,()=>impact(b,s))
    draw('shoe'+s,()=>foot(b,s))
    draw('guard'+s,()=>(b.model===1?splash:bolster)(b,s))
  }
  if(b.model===1){
    draw('tank',()=>hopper(b))
    for(const s of sides){
      for(const z of [-1.437,-.653])draw('band'+s+'/'+z,()=>strap(b,s,z))
      draw('bell'+s,()=>bell(b,s))
    }
  }else{
    draw('plant',()=>plant(b))
    for(const s of sides)draw('cover'+s,()=>chargeCover(b,s))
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
    for(let i=0;i<g.idx.length;i+=3)if(names[i/3]){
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


let lands=0,thin=Infinity,thick=0
function sight(g,b,names,tag){
  const all=[],emit=[[],[]]
  const [,h,front,rear]=lamps[b.model]
  for(let i=0;i<g.idx.length;i+=3){
    const tri=face(g,i),[a,c,d]=tri,j=g.idx[i]
    const center=a.map((x,k)=>(x+c[k]+d[k])/3)
    const coat=lens(g,j),name=names[i/3]??''
    all.push({a,u:sub(c,a),v:sub(d,a),lo:a.map((x,k)=>Math.min(x,c[k],d[k])),
      hi:a.map((x,k)=>Math.max(x,c[k],d[k])),name})
    for(const [q,z] of [front,rear].entries())if([5+q,9].includes(coat)&&
      tri.every(p=>Math.abs(p[2]-z)<.00001&&Math.abs(p[1]-h)<.23))
      emit[q].push(center,...tri.map(p=>p.map((v,k)=>.83*v+.17*center[k])))
  }
  const cast=(eye,t,group,sample=false)=>{
    let nearest=Infinity
    const ray=sub(t,eye)
    rays++
    for(const {a,u,v,name} of group){
      const p=cross(ray,v),det=dot(p,u)
      if(Math.abs(det)<1e-14)continue
      const s=sub(eye,a),q=cross(s,u)
      const e=dot(s,p)/det,f=dot(ray,q)/det,k=dot(v,q)/det
      if(e<0||f<0||e+f>1||k<=0||k>=.9999998)continue
      if(sample)nearest=Math.min(nearest,k)
      else return name||fmt(a)
    }
    return sample?nearest*Math.hypot(...ray):null
  }
  for(const [q,z] of [front,rear].entries()){
    const end=all.filter(f=>q?f.lo[2]<z-.000001:f.hi[2]>z+.000001)
    if(emit[q].length<4)flags.add(tag+' missing lamps '+z)
    for(const x of [-8,-3.8,0,3.8,8])for(const y of [.61,1.58,2.41])
      for(const t of emit[q]){
        const block=cast([x,y,z+Math.sign(z)*5.67],t,end)
        if(block)flags.add(tag+' blocked '+fmt(t)+' by '+block)
      }
  }
  if(!b.mid||b.model!==1)return
  // Probe the as-built curved shoulder, away from the two square clamps.
  // Measure through the full bend to the first point on the shell itself.
  const tank=all.filter(f=>f.name==='tank')
  for(const s of sides)for(const z of [-1.437,-.653]){
    const strap=all.filter(f=>f.name==='band'+s+'/'+z)
    for(let j=1;j<=29;j++){
      const a=Math.PI*.5*j/30,at=r=>[s*(.57+r*Math.cos(a)),1.818+r*Math.sin(a),z]
      const eye=at(.56),target=at(.1)
      const d=cast(eye,target,tank,true)-cast(eye,target,strap,true)
      if(!(d>.019&&d<.023))flags.add(tag+' band '+fmt([s,z,j,d]))
      thin=Math.min(thin,d);thick=Math.max(thick,d); lands++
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
    [[0,1.131,0],[.761,.174,.67],4.95],
    [[.387,1.473,-1.052],[1,.38,.337],2.781],
    [[0,.625,1.743],[-.418,.21,1],2.628],
    [[0,1.131,0],[-1,.136,.17],4.947],
    [[0,1.141,-.179],[-.46,.221,-1],4.911],
  ],[
    [[0,1.06,.039],[.795,.219,-.672],7.021],
    [[.745,1.121,1.313],[1,.217,.36],3.872],
    [[0,.87,2.832],[-.537,.246,1],3.461],
    [[0,1.201,0],[-1,.191,.333],7.124],
    [[0,.98,1.42],[.72,.31,1],5],
  ],
]
for(const [j,theme] of themes.entries())for(const [m,id] of [1,2].entries())for(const lod of [0,1,2]){
  const w=new Works(),g=w.g,b=vehicle(new Works(),theme,id,lod)
  const tag=[theme,id,lod].join('/')
  fleet(w,theme,id,lod)
  const tri=g.idx.length/3,verts=g.pos.length/3,old=previous[theme][m][lod]
  if(tri>(lod?1.08:1)*old)flags.add(tag+' triangles '+tri+'/'+old)
  const map=lod?tags(b):new Map(),names=[],left=new Set(map.keys())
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
  console.log(tag,{tri,verts,growth:+((tri/old-1)*100).toFixed(2),registered:map.size,sweptMm:swept===null?null:Math.round(swept*1000),
    minVisible:map.size?Math.min(...visible.values()):null})
  assemblies++
}
if(sheet)await sharp({create:{width:2200,height:846*themes.length-8,channels:3,background:'#151b1d'}})
  .composite(plates).png().toFile('drawbar.png')
for(const f of [...flags].slice(0,48))console.log('FAIL',f)
console.log({assemblies,arcs,gap,rays,lands,thin,thick,issues:flags.size})
if((flags.size||assemblies!==6*themes.length||arcs!==20*themes.length||lands!==232*themes.length)&&process.env.STRICT!=='0')process.exitCode=1
