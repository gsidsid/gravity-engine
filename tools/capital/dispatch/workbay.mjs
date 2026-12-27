import { Works, library } from '../terrace/load.mjs'
import { capture } from '../terrace/check.mjs'
import { skins } from '../terrace/skins.mjs'
import { islands } from '../infrastructure/contact.mjs'
import { createHash } from 'node:crypto'
const { sub, cross, dot }=await library('../vessel/geometry.ts')
const { drawing }=await library('../urban/precincts/drawing.ts')
const { elevation }=await library('../urban/precincts/elevation.ts')
const { serviceBay, site }=await library('../urban/valley/frame.ts')
const { setting }=await library('../urban/galleries/winter/setting.ts')
const { shops }=await library('../urban/galleries/winter/shops.ts')
const { foundation }=await library('../urban/podium.ts')
const fmt=p=>p.method+' '+p.low.map((x,j)=>+((x+p.high[j])*.5).toFixed(4)).join(',')
const cut=(p,j)=>p.slice(3*j,3*j+3)
const designs=new Map()
let checks=0,errors=0,budget=[0,0,0]
function inspect(key,draw,box,strict=true){
  const w=new Works(),stop=capture(w)
  draw(w)
  const {pos:p,norm:n,idx}=w.g,parts=stop()
  const overlaps=skins(w.g,parts)
  const loose=strict?islands(w.g,parts):[]
  let edge=0,tilt=0,bad=0
  if(!idx.length||!p.every(Number.isFinite)||!n.every(Number.isFinite))bad++
  if(box)for(let j=0;j<p.length;j++)if(p[j]<box[j%3]-.00001||p[j]>box[j%3+3]+.00001)edge++
  for(const f of w.faces) if(Math.abs(f.normal[1])>.001||Math.abs(f.p[0][1]-f.p[1][1])>.001)tilt++
  for(let i=0;i<idx.length;i+=3){
    const [a,b,c]=idx.slice(i,i+3).map(j=>cut(p,j))
    const t=cross(sub(b,a),sub(c,a)),mag=Math.hypot(...t)
    if(!(mag>1e-9)||idx.slice(i,i+3).some(j=>dot(cut(n,j),t)>-mag*.73)){
      bad++
      if(bad<14)console.log(key,'bad face',fmt(parts.find(p=>p.start<=idx[i]&&p.end>idx[i])),mag,...idx.slice(i,i+3).map(j=>+(dot(cut(n,j),t)/mag).toFixed(4)))
    }
  }
  if(edge+tilt+bad+overlaps.length+loose.length){
    console.log(key,'bad,edge,tilt,overlap,loose',bad,edge,tilt,overlaps.length,loose.length)
    if(overlaps.length)console.log(overlaps.slice(0,26))
    if(loose.length)console.log(loose.slice(0,3).map(a=>a.slice(0,2).map(fmt)))
    if(strict)errors++
  }
  const [theme,name,level]=key.split('/')
  if(strict){
    const id=createHash('sha256').update(Buffer.from(Float32Array.from(p).buffer)).digest('hex').slice(0,14)
    const entry=key.slice(theme.length+1),seen=designs.get(entry)??new Set()
    seen.add(id);designs.set(entry,seen)
    if(name==='atelier')budget[+level]=Math.max(budget[+level],idx.length/3)
    checks++
  }
}
for(const theme of ['alpine','ice','badlands'])for(const lod of [0,1,2]){
  for(const [id,W,H,Y]of [[1,40,49,0],[4,72.17,21.69,36],[5,26.04,39.8,0],[7,144.17,33,0],[8,28.168,27.37,118],[10,84.17,49,0]])for(const sign of [-1,1]){
    const a=[0,Y,0],b=[W,Y,0],c=[W,H+Y,0],e=[0,H+Y,0]
    inspect([theme,'atelier',lod,id,sign].join('/'),w=>elevation(drawing(w,theme,id,lod),'atelier',a,b,c,e,[W/2,Y,-sign],sign===1?0:2),
      [0,Y,sign<0?0:-1.76,W,H+Y,sign>0?0:1.76])
  }
  if(lod){
    for(const [job,L,H,D] of [['rigging',8.782,5.17,1.25],['filter',11,5.27,1.38],['relay',8.362,5.17,1.25],['signal',10.68,7,.9],['assay',13,5.31,1.46]])for(const axis of [0,1,-1]){
      inspect([theme,job,lod,axis].join('/'),w=>serviceBay(site(w,theme,lod),job,[0,0,0],axis?[0,0,L*axis]:[L,0,0],H,D),
      axis===0?[0,0,0,L,H,D]:axis===1?[-D,0,0,0,H,L]:[0,0,-L,D,H,0])
    }
    inspect(theme+'/transfer/'+lod,w=>{foundation(w,1,theme,false);if(lod===2)foundation(w,1,theme,true)},undefined,false)
    inspect(theme+'/scales/'+lod,w=>shops(setting(w,theme,2,lod)),undefined,false)
  }
}
const shared=[...designs.entries()].filter(([k,s])=>s.size<3).map(([k])=>k)
console.log(JSON.stringify({checks,errors,maxWallTriangles:budget,sharedProfiles:shared.length,unique:designs.size-shared.length,shared:shared.slice(0,5)}))
if(errors)process.exitCode=1
