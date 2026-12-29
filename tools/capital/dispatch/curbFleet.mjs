// Hosted Node 24. Pair this with fleetcheck.mjs 3 5 (manifold seats,
// winding, coplanar returns and the service register). Optional SHEET=1
// saves a plate of the actual production geometry in a neutral light.
import {createRequire} from 'node:module'
import {Works,library,root} from '../terrace/load.mjs'
const {vehicle,lamps}=await library('../urban/fleet/schedule.ts')
const {fleet}=await library('../urban/fleet.ts')
const {cross,dot,sub}=await library('../vessel/geometry.ts')
const {docking,shuttleSkid}=await library('mobility/motor/curbTram.ts')
const {doorShoe,request,access}=await library('mobility/motor/curbDoor.ts')
const {freightBeam,coldSignal,coldIntake,topIntake}=await library('mobility/heavy/curbFreight.ts')
const {shorePower}=await library('mobility/heavy/curbPower.ts')
const themes=(process.env.THEMES??'alpine,ice,badlands').split(',')
const sheet=process.env.SHEET==='1'
const sharp=sheet?createRequire(new URL('station.ts',root))('sharp'):null
// Full vehicle costs of the preceding indexed axle builds. Each stamped
// item and swept face still counts, whether or not it survives occlusion.
const earlier={
  alpine:{3:[5428,22157,52371],5:[8654,31486,66498]},
  ice:{3:[5428,21941,51687],5:[8506,31572,66584]},
  badlands:{3:[5428,22316,52128],5:[8590,31281,66421]},
}
const at=(p,i)=>p.slice(3*i,3*i+3),sides=[-1,1]
const fmt=p=>p.map(v=>+v.toFixed(5)).join(',')
const flags=new Set(),masks=new Map()
let checks=0,rays=0,receiver=Infinity,minArch=Infinity
const plates=[]
function partKey(p,i){
  const a=p[i[0]*3]+p[i[1]*3]+p[i[2]*3]
  const b=p[i[0]*3+1]+p[i[1]*3+1]+p[i[2]*3+1]
  const c=p[i[0]*3+2]+p[i[1]*3+2]+p[i[2]*3+2]
  return Math.round(a*1e6)+','+Math.round(b*1e6)+','+Math.round(c*1e6)
}
function componentGeometry(b,tag){
  const t=b.t,names=new Map(),components=new Set()
  const draw=(name,fn)=>{
    const start=t.idx.length
    fn()
    if(t.idx.length===start)return
    components.add(name)
    for(let i=start;i<t.idx.length;i+=3){
      const indices=t.idx.slice(i,i+3)
      names.set(partKey(t.pos,indices),name)
      const verts=indices.map(k=>at(t.pos,k))
      const low=Math.min(...verts.map(p=>p[2])),high=Math.max(...verts.map(p=>p[2]))
      for(const [x,y,z] of verts){
        if(Math.abs(x)>b.half+.000001||y<(b.model===3?.28:.275)||y>1.1||z>b.nose-.004)
          flags.add(tag+' '+name+' outside '+fmt([x,y,z]))
      }
      // The enclosing sphere includes the outer bead and hub. Any
      // orientation about either pivot fits within this longitudinal gap.
      for(const z of b.axles){
        const gap=Math.max(low-z,z-high)-Math.hypot(b.r,b.halfTyre*1.2)
        minArch=Math.min(minArch,gap)
        if(gap<.026)flags.add(tag+' '+name+' steering '+fmt([z,gap]))
      }
    }
  }
  if(b.model===3){
    draw('receiver',()=>docking(b))
    for(const s of sides){
      draw('end'+s,()=>shuttleSkid(b,s))
      for(const q of sides){
        draw('shoe'+s+'/'+q,()=>doorShoe(b,s,q))
        if(b.mid){
          draw('call'+s+'/'+q,()=>request(b,s,q))
          draw('panel'+s+'/'+q,()=>access(b,s,q))
        }
      }
    }
  }else{
    draw('beam',()=>freightBeam(b))
    draw('intake',()=>coldIntake(b))
    draw('condenser',()=>topIntake(b))
    for(const s of sides){
      draw('power'+s,()=>shorePower(b,s))
      draw('optics'+s,()=>coldSignal(b,s))
    }
  }
  return {components,names}
}

function signals(g,id,tag){
  const [,y,front]=lamps[id]
  const sources=[],screens=[]
  for(let i=0;i<g.idx.length;i+=3){
    const ids=g.idx.slice(i,i+3)
    if(!ids.some(j=>g.pos[3*j+2]>=front-.00001))continue
    const [a,b,c]=ids.map(k=>at(g.pos,k))
    const k=Math.floor((-4-g.uv[ids[0]*2+1])*.5)
    if((k===5||k===9)&&[a,b,c].every(p=>Math.abs(p[2]-front)<.00001&&Math.abs(p[1]-y)<.188)){
      const t=a.map((v,j)=>(v+b[j]+c[j])/3)
      sources.push(t,...[a,b,c].map(p=>p.map((v,j)=>.82*v+.18*t[j])))
    }else if(Math.max(a[2],b[2],c[2])>front+.000001)screens.push([a,sub(b,a),sub(c,a)])
  }
  if(!sources.length)flags.add(tag+' no lights')
  for(const x of [-8,-2.8,0,2.8,8])for(const h of [.78,1.61,2.47]){
    const eye=[x,h,front+6.6]
    for(const t of sources){
      const d=sub(t,eye)
      rays++
      for(const [a,u,v] of screens){
        const p=cross(d,v),det=dot(p,u)
        if(Math.abs(det)<1e-14)continue
        const s=sub(eye,a),q=cross(s,u)
        const e=dot(s,p)/det,f=dot(d,q)/det,k=dot(v,q)/det
        if(e<0||f<0||e+f>1||k<0||k>=.9999998)continue
        flags.add(tag+' light hidden near '+fmt(a))
        break
      }
    }
  }
  return sources.length
}

// Render production triangles into the three coverage buffers, then
// count only the *nearest visible* surface of each individual drawing.
function project(g,names,side,id,w){
  const h=w*.5,nose=id===3?2.9:3.22
  const depth=new Float32Array(w*h).fill(-Infinity)
  const ownership=new Array(w*h),data=Buffer.alloc(w*h*3,222)
  const pitch=w/(side&&id===5?2.035:side?2.966:2.541)
  const points=[]
  for(let i=0;i<g.pos.length/3;i++){
    const [x,y,z]=at(g.pos,i)
    points.push([w*.5+(side?-side*(z-(id===5?.622:0)):x)*pitch,
      h*.5+((side&&id===3?.616:.659)-y)*pitch,side?side*x:z])
  }
  for(let i=0;i<g.idx.length;i+=3){
    const ids=g.idx.slice(i,i+3),[a,b,c]=ids.map(j=>points[j])
    if(Math.max(a[2],b[2],c[2])<(side?.89:nose-.57))continue
    const x0=Math.max(0,Math.floor(Math.min(a[0],b[0],c[0]))),x1=Math.min(w,Math.ceil(Math.max(a[0],b[0],c[0])))
    const y0=Math.max(0,Math.floor(Math.min(a[1],b[1],c[1]))),y1=Math.min(h,Math.ceil(Math.max(a[1],b[1],c[1])))
    if(x0>=x1||y0>=y1)continue
    const u=sub(b,a),v=sub(c,a),d=u[0]*v[1]-u[1]*v[0]
    if(d<1e-7)continue
    const owner=names.get(partKey(g.pos,ids))
    const colours=sheet?ids.map(j=>{
      const [x,y,z]=at(g.norm,j),cast=side?side*x:z,left=side?-side*z:x
      const channel=Math.floor((-4-g.uv[2*j+1])*.5)
      const l=[5,9].includes(channel)?1.39:.429+.55*Math.max(0,.837*y-.337*left+.456*cast)+.234*Math.max(0,cast)
      return g.tint.slice(4*j,4*j+3).map(v=>v*l*255)
    }):null
    for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){
      const dx=x+.5-a[0],dy=y+.5-a[1]
      const j=(dx*v[1]-dy*v[0])/d,k=(dy*u[0]-dx*u[1])/d
      if(j<0||k<0||j+k>1)continue
      const z=a[2]+j*u[2]+k*v[2],p=y*w+x
      if(z<=depth[p])continue
      depth[p]=z;ownership[p]=owner
      if(sheet)for(let i=0;i<3;i++)data[p*3+i]=Math.min(255,Math.max(0,Math.round(
          colours[0][i]*(1-j-k)+colours[1][i]*j+colours[2][i]*k)))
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
  return {w,h,visible,depth,data,ownership}
}

for(const [j,theme] of themes.entries())for(const [m,id] of [3,5].entries())for(const lod of [0,1,2]){
  const w=new Works(),g=w.g
  const tag=[theme,id,lod].join('/')
  const b=vehicle(new Works(),theme,id,lod)
  const {components,names}=componentGeometry(b,tag)
  fleet(w,theme,id,lod)
  const previous=earlier[theme][id][lod],count=g.idx.length/3
  if(count>1.08*previous)flags.add(tag+' triangle budget '+count+'/'+previous)
  const targets=signals(g,id,tag),found=new Map()
  for(const side of [0,1,-1]){
    const view=project(g,names,side,id,sheet&&lod===2?1280:352)
    for(const [name,n] of view.visible)found.set(name,n+(found.get(name)??0))
    if(lod!==2)continue
    if(side>=0&&sheet){
      const input=await sharp(view.data,{raw:{width:view.w,height:view.h,channels:3}})
        .resize(796,398).png().toBuffer()
      plates.push({input,left:side*806,top:(j*2+m)*408})
    }
    if(!side){
      const set=masks.get(id)??[]
      for(const p of set){
        let both=0,diff=0
        for(let i=0;i<view.depth.length;i++)if(view.ownership[i]&&p.ownership[i]){
          both++;if(Math.abs(p.depth[i]-view.depth[i])>.011)diff++
        }
        console.log('different nose depths',id,theme,p.theme,diff,both)
        if(!both||diff/both<.064)flags.add(tag+' repeated nose '+p.theme)
      }
      set.push({theme,depth:view.depth,ownership:view.ownership})
      masks.set(id,set)
    }
  }
  for(const name of components){
    const pixels=found.get(name)??0
    receiver=Math.min(receiver,pixels)
    if(pixels<10)flags.add(tag+' invisible '+name+' '+pixels)
  }
  console.log(tag,'tri',count,'growth',+((count/previous-1)*100).toFixed(2),'%',targets,'lens points',Object.fromEntries(found))
  checks++
}
if(sheet)await sharp({create:{width:1602,height:816*themes.length-10,channels:3,background:'#151b1d'}})
  .composite(plates).png().toFile('curbFleet.png')
console.log({checks,rays,minVisiblePx:receiver,minArch,issues:flags.size})
for(const f of [...flags].slice(0,80))console.log(f)
if((flags.size||checks!==6*themes.length)&&process.env.STRICT!=='0')process.exitCode=1
