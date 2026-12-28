// Hosted geometry and line-of-sight proof, no application or scene bootstrap.
import assert from 'node:assert/strict'
import { Works, library, root } from '../terrace/load.mjs'
import { capture } from '../terrace/check.mjs'
import { skins } from '../terrace/skins.mjs'
import { islands } from '../infrastructure/contact.mjs'
const { sub,dot,cross,unit }=await library('../vessel/geometry.ts')
const point=(arr,k)=>arr.slice(3*k,3*k+3)
const who=p=>p.method+'('+p.low.map((x,j)=>((x+p.high[j])/2).toFixed(3)).join(',')+')'
function clip(p,box){
  for(let j=0;j<6;j++){
    const side=j>>1,dist=v=>(v[side]-box[j])*(j%2?-1:1),out=[]
    for(let k=0;k<p.length;k++){
      const u=p[k],v=p[(k+1)%p.length],f=dist(u),g=dist(v)
      if(f>=0)out.push(u)
      if((f<0)!==(g<0))out.push(u.map((a,i)=>a+(v[i]-a)*f/(f-g)))
    }
    if(!out.length)return false
    p=out
  }
  return true
}

// Clip triangles which cross the near plane. The survey cameras are
// often indoors. Dropping a whole triangle when one corner is behind
// the camera can delete a ceiling, wall or entire pavement cell.
function cropped(mesh,eye,forward){
  const n=mesh.pos.length/3,depth=new Float64Array(n)
  for(let i=0;i<n;i++)depth[i]=dot(sub(point(mesh.pos,i),eye),forward)-.047
  const t={pos:Array.from(mesh.pos),norm:Array.from(mesh.norm),tint:Array.from(mesh.tint),
    finish:Array.from(mesh.finish),idx:[]}
  const add=(i,j)=>{
    const d=depth[i]/(depth[i]-depth[j])
    const key=t.pos.length/3
    for(const [name,size] of [['pos',3],['norm',3],['tint',4],['finish',2]]){
      const data=t[name]
      for(let k=0;k<size;k++)data.push(data[i*size+k]*(1-d)+data[j*size+k]*d)
    }
    return key
  }
  for(let k=0;k<mesh.idx.length;k+=3){
    const a=mesh.idx[k],b=mesh.idx[k+1],c=mesh.idx[k+2]
    if(depth[a]>=0&&depth[b]>=0&&depth[c]>=0){t.idx.push(a,b,c);continue}
    if(depth[a]<0&&depth[b]<0&&depth[c]<0)continue
    const p=[a,b,c],ring=[]
    for(let j=0;j<3;j++){
      const l=p[j],r=p[(j+1)%3]
      if(depth[l]>=0)ring.push(l)
      if((depth[l]<0)!==(depth[r]<0))ring.push(add(l,r))
    }
    for(let j=2;j<ring.length;j++)t.idx.push(ring[0],ring[j-1],ring[j])
  }
  return t
}
function image(source,from,target,focal,width,height){
  const f=unit(sub(target,from)),right=unit(cross(f,[0,1,0])),up=unit(cross(right,f))
  const g=cropped(source,from,f)
  const depth=new Float32Array(width*height).fill(Infinity),data=Buffer.alloc(3*depth.length,197)
  const projected=[]
  for(let i=0;i<g.pos.length/3;i++){
    const q=sub(point(g.pos,i),from),z=dot(q,f)
    projected.push([width*(.5+dot(q,right)*focal/z),height*.5-width*dot(q,up)*focal/z,1/z])
  }
  for(let j=0;j<g.idx.length;j+=3){
    const ids=g.idx.slice(j,j+3),[a,b,c]=ids.map(i=>projected[i])
    const u=sub(b,a),v=sub(c,a),D=u[0]*v[1]-u[1]*v[0]
    if(D<.00001||a[2]<=0||b[2]<=0||c[2]<=0)continue
    const left=Math.max(0,Math.floor(Math.min(a[0],b[0],c[0]))),rightmost=Math.min(width,Math.ceil(Math.max(a[0],b[0],c[0])))
    const top=Math.max(0,Math.floor(Math.min(a[1],b[1],c[1]))),base=Math.min(height,Math.ceil(Math.max(a[1],b[1],c[1])))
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
      for(let c=0;c<3;c++)data[3*j+c]=Math.min(255,Math.round(rgb[0][c]*(1-i-k)+rgb[1][c]*i+rgb[2][c]*k))
    }
  }
  for(let k=0;k<depth.length;k++)if(Number.isFinite(depth[k])){
    let ao=0
    for(const j of [1,-1,width,-width,width+1,width-1,-width+1,-width-1]){
      if(depth[k+j]+.13<depth[k])ao+=.037
      if(depth[k+j*6]+.81<depth[k])ao+=.022
      if(depth[k+j*23]+2.8<depth[k])ao+=.019
    }
    for(let c=0;c<3;c++)data[k*3+c]*=1-ao
  }
  return {data,depth}
}

const {createRequire}=await import('node:module')
const sharp=createRequire(new URL('station.ts',root))('sharp')



const themes=['alpine','ice','badlands']

const {equipment}=await library('courtyards/goods.ts')
const {goodsDraw}=await library('courtyards/goodsDraw.ts')
const {goodsSeats}=await library('courtyards/goodsPlan.ts')
const {courtDrive,courtParking,driveTop,runoff}=await library('courtyards/parcels.ts')
const {district}=await library('../urban/commons/district.ts')
const {drive}=await library('courtyards/drive.ts')
const {station}=await library('fabric/local.ts')
const kinds=['wheel-stop','charging','pump','cage','porter','stillage']
const motor=kind=>kind==='wheel-stop'||kind==='charging'
const W=488,H=302,gap=5,tiles=[]
const flags=new Set(),costs=[[],[],[]]
let tag,draws=0
const fault=s=>flags.add(tag+' '+s)
const fmt=p=>p.map(x=>+x.toFixed(3)).join(',')
async function shot(tiles,row,col,t,eye,aim,focal){
  const {data}=image(t,eye,aim,focal,W*2,H*2)
  const input=await sharp(data,{raw:{width:W*2,height:H*2,channels:3}}).resize(W,H).png().toBuffer()
  tiles.push({input,left:(W+gap)*col,top:(H+gap)*row})
}
async function tile(tiles,count,name){
  const create={width:5*W+4*gap,height:count*H+(count-1)*gap,channels:3,background:'#20272d'}
  await sharp({create}).composite(tiles).jpeg({quality:93,chromaSubsampling:'4:4:4'}).toFile(name)
}


let seats=0,poses=0,checked=0
const limits=new Map()
for(const [row,theme] of themes.entries())for(const level of [1,2]){
  for(const kind of kinds){
    const w=new Works(),log=capture(w),t=w.g
    tag=theme+'/'+kind+'/'+level
    equipment(w,theme,level,kind)
    const parts=log(),lo=[Infinity,Infinity,Infinity],hi=lo.map(x=>-x)
    for(let i=0;i<t.pos.length;i++){
      const v=i%3
      lo[v]=Math.min(lo[v],t.pos[i]); hi[v]=Math.max(hi[v],t.pos[i])
    }
    if(!t.idx.length||Math.abs(lo[1])>.0006||hi[1]>2.09)fault('bearing '+fmt(lo)+' '+fmt(hi))
    for(const p of parts){
      p.low.fill(Infinity);p.high.fill(-Infinity)
      for(let n=3*p.start;n<3*p.end;n++){
        p.low[n%3]=Math.min(p.low[n%3],t.pos[n])
        p.high[n%3]=Math.max(p.high[n%3],t.pos[n])
      }
    }
    for(const hit of skins(t,parts))fault('overlap '+hit)
    for(const group of islands(t,parts)){
      if(group.some(p=>p.low[1]<=.0006))continue
      fault('joint '+group.length+' '+group.slice(0,2).map(who).join(' '))
    }
    for(let k=0;k<t.idx.length;k+=3){
      const ids=t.idx.slice(k,k+3),[a,b,c]=ids.map(i=>point(t.pos,i))
      const n=cross(sub(b,a),sub(c,a)),size=Math.hypot(...n)
      if(size<1e-11||ids.some(i=>dot(n,point(t.norm,i))>-.38*size))fault('winding '+fmt(a))
    }
    const touch=[]
    for(let j=0;j<t.pos.length;j+=3)if(t.pos[j+1]<.00008){
      const x=t.pos[j],z=t.pos[j+2]
      if(!touch.some(([a,b])=>Math.hypot(x-a,z-b)<.112))touch.push([x,z])
    }
    const span=Math.max(...touch.map(q=>q[0]))-Math.min(...touch.map(q=>q[0]))
    if(touch.length<2||span<.08)fault('feet '+JSON.stringify(touch.slice(0,5)))
    if(kind==='pump'&&touch.length<6||kind==='cage'&&touch.length<4)
      fault('missed wheel '+JSON.stringify(touch))
    limits.set(kind,{lo,hi})
    costs[level].push(t.idx.length/3)
    draws++
  }
  for(let family=82;family<=89;family++)for(let edition=0;edition<4;edition++){
    const templates=[4*family+edition],c=Math.SQRT1_2,s=-c
    const matrix=new Float32Array([c,0,-s,0,0,1,0,0,s,0,c,0,20917.375,464.375,-18618.25,1])
    const active=[]
    let pending=false
    const streets={
      part(key,make){return {key,make}},
      stand(p,x,y,z,c,s){active.push([p.key,x,y,z,c,s])},
      request(p){return !pending||p.key.endsWith('/1')},
    }
    const perform=goodsDraw(streets,theme,templates)
    const slot=courtDrive(family,edition)
    for(const access of [true,false]){
      tag=theme+'/'+family+'-'+edition+'/'+level+'/'+(access?'road':'foot')
      const planned=goodsSeats(theme,family,edition,access)
      for(const slow of [false,true]){
        pending=slow;active.length=0
        const allow=perform(0,matrix,22,level,access)
        assert.equal(allow,!slot||access)
        assert.equal(active.length,planned.length)
        for(const [j,q] of planned.entries()){
          const [k,x,y,z,co,si]=active[j]
          assert.equal(k,'commons handling '+q.kind+'/'+(slow?1:level))
          assert(Math.hypot(x-matrix[12]-c*q.x-s*q.z,y-matrix[13]-q.y,z-matrix[14]+s*q.x-c*q.z)<.00001)
          assert(Math.hypot(c-co,s-si)<.00001)
          assert.equal(motor(q.kind),access)
          poses++
        }
      }
      if(!slot){if(planned.length)fault('undesignated lot');continue}
      assert(planned.length&&courtParking(family,edition).length)
      const bounds=[]
      for(const q of planned){
        const {lo,hi}=limits.get(q.kind),a=q.x+lo[0],b=q.x+hi[0],l=q.z+lo[2],h=q.z+hi[2]
        if(a<slot.x-slot.half+.014||b>slot.x+slot.half-.014||
          l<slot.rear-.0001||h>slot.end-runoff-.002||Math.abs(q.y-driveTop)>.0001)
          fault('outside bay '+q.kind+' '+fmt([a,b,l,h]))
        if(!access&&a<slot.x+.95&&b>slot.x-.95)fault('cart aisle <1.90 m')
        if(bounds.some(([x,y,z,w])=>x<b&&y>a&&z<h&&w>l))fault('overlapping equipment')
        bounds.push([a,b,l,h]);seats++
      }
      checked++
    }
  }
  if(level===2){
    for(const [col,[family,edition,kind,side]] of [[82,1,'porter',1],[84,2,'cage',1],[85,2,'pump',1],[87,1,'charging',-1],[83,2,'stillage',1]].entries()){
      const powered=motor(kind),seats=goodsSeats(theme,family,edition,powered)
      const focus=seats.find(q=>q.kind===kind)
      assert(focus,theme+' '+kind)
      const w=new Works()
      drive(district(w,theme,family-82,level,edition))
      for(const q of seats)station(w,q.x,q.y,q.z,0,()=>equipment(w,theme,level,q.kind))
      const {x,z}=focus,dx=kind==='charging'?-1.1:0
      const h=kind==='cage'?.921:.647
      await shot(tiles,row,col,w.g,[x+dx+side*1.965,h+.914,z+2.639],[x+dx,h,z],kind==='cage'?.847:kind==='charging'?.775:1.102)
    }
  }
}
console.log({draws,seats,poses,checked,kinds,costs,flags:flags.size})
for(const msg of [...flags].slice(0,115))console.log(msg)
await tile(tiles,3,process.argv[2]??'goods.jpg')
assert.equal(flags.size,0)
assert.equal(checked,216)
