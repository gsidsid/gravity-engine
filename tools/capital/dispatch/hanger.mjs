// Node 24. Build the actual market return and the detachable bracket,
// including all commissioned estate names. SHEET=1 adds studio stills.
import {createRequire} from 'node:module'
import {Works,library,root} from '../terrace/load.mjs'
import {capture} from '../terrace/check.mjs'
import {islands} from '../infrastructure/contact.mjs'
import {skins} from '../terrace/skins.mjs'
const {buildingWorks}=await library('fabric/surfaces.ts')
const {district,room}=await library('../urban/estates/returns.ts')
const {tenants}=await library('../urban/estates/tenants.ts')
const {fascia}=await library('../urban/estates/directory.ts')
const {merchant}=await library('merchants/shops.ts')
const {trade}=await library('merchants/diningTrades.ts')
const {flag}=await library('merchants/suspension.ts')
const {sight}=await library('merchants/hangerKit.ts')
const {sub,unit,cross,dot}=await library('../vessel/geometry.ts')
const sharp=process.env.SHEET==='1'?createRequire(new URL('station.ts',root))('sharp'):null
const themes=(process.env.THEMES??'alpine,ice,badlands').split(',')
const W=428,H=318,gap=6,issues=new Set()
const pt=(a,i)=>a.slice(3*i,3*i+3)
const fmt=a=>a.map(x=>+x.toFixed(5)).join(',')
const ref=q=>q.method+'('+fmt(q.low.map((x,k)=>(x+q.high[k])*.5))+')'
const y=2.822
const leased=new Set(Object.values(tenants).flat().filter(([role,word])=>role==='market'&&word).map(([,w])=>w))
const extra=['DAY BREAD','GRAIN','BROTH','DINING','COFFEE','TEA','BATHS','STEAM PRESS','CLOTH',
  'TOOL HIRE','TIMBER','PARTS','FLEET WASH','CHARGE','FIRST AID','PHARMACY','FRUIT','SEEDS',
  'BOOKS','PRINT SHOP','OPTICS','RADIO','STUDIO','KEYS','SUPPLY','PARCELS','BANK']
let units=0,addresses=0,triangles=0,peak=0,faces=0,rays=0,sampleCount=0
function scan(g,tag) {
  const tris=[]
  for(let j=0;j<g.idx.length;j+=3){
    const ids=g.idx.slice(j,j+3),[a,b,c]=ids.map(k=>pt(g.pos,k))
    const n=pt(g.norm,ids[0]),u=sub(b,a),v=sub(c,a),normal=cross(u,v),area=Math.hypot(...normal)
    if(tag&&(!(area>1e-12)||ids.some(k=>dot(normal,pt(g.norm,k))>-.42*area)))issues.add(tag+' winding '+fmt(a))
    tris.push({a,b,c,n,u,v})
  }
  return tris
}
function block(eye,target,q){
  const ray=sub(target,eye),h=cross(ray,q.v),det=dot(q.u,h)
  if(Math.abs(det)<1e-12)return false
  const offset=sub(eye,q.a),s=dot(offset,h)/det
  if(s<0||s>1)return false
  const k=cross(offset,q.u),t=dot(k,ray)/det
  if(t<0||s+t>1)return false
  const dist=dot(q.v,k)/det
  return dist>.000001&&dist<.999999
}
// The printed caps are the only surfaces on the declared reveal planes.
// Check triangle interiors and points inset from every extreme vertex.
// Include jambs, soffit braces and all the main fascia geometry as blockers.
function points(tris,m,x,side){
  const {at,n,die}=sight(m,x,y,side),c=at(0,0,die.raise)
  const caps=tris.filter(q=>dot(q.n,n)>.999999&&[q.a,q.b,q.c].every(a=>Math.abs(dot(sub(a,c),n))<1e-6))
  const out=[]
  for(const q of caps){
    const centre=q.a.map((v,i)=>(v+q.b[i]+q.c[i])/3)
    out.push(centre)
    for(const v of [q.a,q.b,q.c])out.push(v.map((w,i)=>w*.968+centre[i]*.032))
  }
  return {out,n,c}
}
function visibility(tag,installed,free,m,x,side) {
  const {out,n,c}=points(installed,m,x,side)
  const expected=points(free,m,0,side).out.length
  if(!expected||out.length!==expected)issues.add(tag+' cap count '+out.length+'/'+expected+' side '+side)
  const ahead=installed.filter(q=>[q.a,q.b,q.c].some(p=>dot(sub(p,c),n)>1e-6))
  let reported=false
  for(const [reach,h,z] of [[2.58,1.46,.833],[5.09,1.67,1.138],[2.107,1.87,2.37]]){
    const eye=[x+reach*side,h,z]
    for(const p of out){
      rays++
      const q=ahead.find(q=>block(eye,p,q))
      if(q&&!reported){
        issues.add(tag+' blocked from '+fmt(eye)+' to '+fmt(p)+' by '+fmt(q.a))
        reported=true
      }
    }
  }
  sampleCount+=out.length
  faces++
}
function detached(m,top,tag){
  const w=new Works(),finish=capture(w),g=w.g
  flag(w,m,0,y,top)
  const parts=finish()
  for(const hit of skins(g,parts))issues.add(tag+' overlap '+hit)
  for(const group of islands(g,parts))issues.add(tag+' loose '+group.length+' '+group.slice(0,4).map(ref).join(' '))
  if(!g.idx.length||![g.pos,g.norm,g.shades,g.finish,g.uv].every(v=>v.every(Number.isFinite)))issues.add(tag+' buffers')
  const low=[-.597,2.397,-1.026],high=[.597,top,-.088]
  for(const [i,p] of parts.entries()){
    if(p.low.some((v,k)=>v<low[k]-1e-6||p.high[k]>high[k]+1e-6)||i>3&&p.high[1]>3.247001){
      issues.add(tag+' envelope '+ref(p)+' '+fmt(p.low)+' to '+fmt(p.high))
    }
  }
  const shank=parts[0]
  if(fmt(shank.low)!==fmt([-.0765,y+.039,-1.0045])||fmt(shank.high)!==fmt([.0765,top,-.8315]))issues.add(tag+' shank displaced')
  const tris=scan(g,tag)
  units++;triangles+=tris.length;peak=Math.max(peak,tris.length)
  return {g,tris}
}

for(const theme of themes){
  const section=new Map(),plan=new Map(),costs=new Map(),tiles=[]
  const occupied=new Set()
  for(const word of new Set([...leased,...extra])){
    for(const side of [-1,1]){
      const street=new Works(),w=buildingWorks(street,theme)
      const d=district(w,theme,2,side<0?6:8,side)
      const width=side<0?8.27:12.917,b=room(d,-width*.5,width*.5,'market',word,side)
      const lease=trade(b),m=merchant(theme,lease.name,lease.stock)
      const tag=theme+'/'+word+'/'+side
      const free=detached(m,b.cap+.031,tag)
      const {kind}=sight(m,0,y,1)
      const x=b.x+((side>0?b.l+.85:b.r-.85)-b.x)*.589
      fascia(b)
      const installed=scan(street.g)
      for(const approach of [-1,1])visibility(tag,installed,free.tris,m,x,approach)
      if(leased.has(word)){
        addresses++
        occupied.add(kind)
        if(side>0)plan.set(word,kind)
      }
      const samples=costs.get(kind)??[]
      samples.push(free.tris.length);costs.set(kind,samples)
      if(side>0&&!section.has(kind))section.set(kind,{word,x,g:free.g,street:street.g})
    }
  }
  console.log(theme,'raised market leases',Object.fromEntries(plan))
  console.log(theme,'cases',Object.fromEntries([...costs].map(([kind,r])=>[kind,[r.length,Math.min(...r),Math.max(...r)]])))
  if(section.size!==7||occupied.size!==7)issues.add(theme+' missing installed profile '+[...occupied].join(' '))
  if(sharp){
    for(const [row,[kind,{word,g,street,x}]] of [...section].entries()){
      console.log(theme,'plate',row,kind,word)
      const frames=[
        [g,[.068,2.692,2.638],[0,2.883,-.476],.36],
        [g,[-2.718,2.243,.408],[0,2.876,-.486],.389],
        [g,[2.243,2.283,1.452],[0,2.866,-.486],.382],
        [street,[x+3.237,1.65,2.182],[x,2.906,-.63],.569],
      ]
      for(const [col,[object,eye,at,fov]] of frames.entries()){
        const {pixels,width,height}=picture([{g:object}],eye,at,fov)
        const input=await sharp(pixels,{raw:{width,height,channels:3}}).resize(W,H).png().toBuffer()
        tiles.push({input,left:col*(W+gap),top:row*(H+gap)})
      }
    }
    const create={width:4*(W+gap)-gap,height:section.size*(H+gap)-gap,channels:3,background:'#272829'}
    await sharp({create}).composite(tiles).jpeg({quality:95,chromaSubsampling:'4:4:4'}).toFile('hanger-'+theme+'.jpg')
  }
}
console.log({units,addresses,triangles,peak,faces,rays,sampleCount,issues:issues.size})
for(const issue of [...issues].slice(0,105))console.log(issue)
if((!units||!addresses||!faces||!rays||issues.size)&&process.env.STRICT!=='0')process.exitCode=1

function picture(subjects,eye,target,angle){
  const width=2*W,height=2*H,focal=height/(2*Math.tan(angle*.5))
  const ahead=unit(sub(target,eye)),right=unit(cross(ahead,[0,1,0])),up=unit(cross(right,ahead))
  const depth=new Float32Array(width*height).fill(Infinity)
  const pixels=Buffer.alloc(3*depth.length,178)
  const near=.074,half=width*.5,centre=height*.5
  function draw(a,b,c){
    const A=1/a[2],B=1/b[2],C=1/c[2]
    const x=half+focal*a[0]*A,y=centre-focal*a[1]*A
    const u=half+focal*b[0]*B-x,t=centre-focal*b[1]*B-y
    const v=half+focal*c[0]*C-x,w=centre-focal*c[1]*C-y
    const det=u*w-t*v
    if(det<1e-8)return
    const l=Math.max(0,Math.floor(x+Math.min(0,u,v))),r=Math.min(width,Math.ceil(x+Math.max(0,u,v)))
    const low=Math.max(0,Math.floor(y+Math.min(0,t,w))),high=Math.min(height,Math.ceil(y+Math.max(0,t,w)))
    for(let j=low;j<high;j++)for(let i=l;i<r;i++){
      const dx=i+.5-x,dy=j+.5-y,f=(dx*w-dy*v)/det,h=(dy*u-dx*t)/det
      if(f<0||h<0||f+h>1)continue
      const aa=A*(1-f-h),bb=B*f,cc=C*h,d=1/(aa+bb+cc),k=j*width+i
      if(d>=depth[k])continue
      depth[k]=d
      for(let q=0;q<3;q++)pixels[k*3+q]=Math.min(255,Math.round(d*(aa*a[q+3]+bb*b[q+3]+cc*c[q+3])))
    }
  }
  for(const {g,x=0,y=0,z=0,c=1,s=0} of subjects){
    const buffer=[]
    const orient=(a,b,d)=>[a*c+d*s,b,d*c-a*s]
    for(let i=0;i<g.pos.length;i+=3){
      const p=orient(g.pos[i],g.pos[i+1],g.pos[i+2])
      const u=sub([x+p[0],y+p[1],z+p[2]],eye)
      const n=orient(g.norm[i],g.norm[i+1],g.norm[i+2]),k=i/3
      const emissive=g.finish[k*2+1]===70
      const soft=Math.max(0,.41*n[0]+.744*n[1]+.527*n[2])
      const facing=Math.max(0,-dot(u,n)/Math.max(.001,Math.hypot(...u)))
      const gain=255*(emissive?1.46:.526+.535*soft+.247*facing)
      buffer.push([dot(u,right),dot(u,up),dot(u,ahead),
        g.tint[k*4]*gain,g.tint[k*4+1]*gain,g.tint[k*4+2]*gain])
    }
    for(let i=0;i<g.idx.length;i+=3){
      const a=buffer[g.idx[i]],b=buffer[g.idx[i+1]],h=buffer[g.idx[i+2]]
      if(Math.min(a[2],b[2],h[2])>=near){draw(a,b,h);continue}
      if(Math.max(a[2],b[2],h[2])<near)continue
      const poly=[]
      let prev=h
      for(const v of [a,b,h]){
        if((prev[2]<near)!==(v[2]<near)){
          const t=(near-prev[2])/(v[2]-prev[2])
          poly.push(prev.map((x,k)=>x+t*(v[k]-x)))
        }
        if(v[2]>=near)poly.push(v)
        prev=v
      }
      for(let j=2;j<poly.length;j++)draw(poly[0],poly[j-1],poly[j])
    }
  }
  const taps=[-1,1,-width,width,-width-1,-width+1,width-1,width+1]
  for(let i=0;i<depth.length;i++){
    if(!Number.isFinite(depth[i]))continue
    let gain=1
    for(const k of taps){
      if(depth[i+k]+.012<depth[i])gain-=.035
      if(depth[i+k*5]+.071<depth[i])gain-=.022
      if(depth[i+k*18]+.233<depth[i])gain-=.018
    }
    for(let j=0;j<3;j++)pixels[3*i+j]=Math.round(pixels[3*i+j]*gain)
  }
  return {pixels,width,height}
}
