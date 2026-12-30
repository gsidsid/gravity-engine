// Hosted. THEMES=alpine SHEET=1 node tools/capital/dispatch/backstopFit.mjs
import {createRequire} from 'node:module'
import {Works,library,root} from '../terrace/load.mjs'
const {fleet,lamps,spec}=await library('../urban/fleet.ts')
const {unit,cross,sub,dot}=await library('../vessel/geometry.ts')
const sharp=process.env.SHEET==='1'&&createRequire(new URL('station.ts',root))('sharp')
const point=(v,n)=>v.slice(3*n,3*n+3)
const W=834,H=483,gap=6
const flags=new Set()
const check=(ok,...message)=>{if(!ok&&flags.size<42)flags.add(message.join(' '))}
const {min,max,abs,cos,sin}=Math
function image(g,from,target,focal,width,height){
  const f=unit(sub(target,from)),right=unit(cross(f,[0,1,0])),up=unit(cross(right,f))
  const depth=new Float32Array(width*height).fill(Infinity),data=Buffer.alloc(3*depth.length,222)
  const projected=[]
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
    const rgb=ids.map(i=>{
      const n=point(g.norm,i),view=-dot(n,f)
      const amount=g.finish[2*i+1]===70?1.49:.58+.59*Math.max(0,.83*n[1]-.44*n[0]-.32*n[2])+.28*Math.max(0,view)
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
      if(depth[k+j]+.013<depth[k])ao+=.037
      if(depth[k+j*6]+.081<depth[k])ao+=.022
      if(depth[k+j*23]+.28<depth[k])ao+=.019
    }
    for(let c=0;c<3;c++)data[k*3+c]*=1-ao
  }
  return {data,depth}
}




// Measure the first exposed triangle through a nominated exterior point.
// Report actual coat and optical channel, not just the emitter count.
function hit(g,axis,hand,h,v){
  const {pos,idx,finish,uv,norm}=g
  let d=-Infinity,mat=-1,band=-1
  for(let j=0;j<idx.length;j+=3){
    const i=idx[j],k=3*i,r=3*idx[j+1],l=3*idx[j+2],x=2-axis
    if(norm[k+axis]*hand<.01)continue
    const u=pos[r+x]-pos[k+x],w=pos[l+x]-pos[k+x],X=h-pos[k+x]
    const a=pos[r+1]-pos[k+1],b=pos[l+1]-pos[k+1],Y=v-pos[k+1]
    const f=u*b-w*a
    if(abs(f)<1e-13)continue
    const c=(X*b-Y*w)/f,e=(u*Y-a*X)/f
    if(c<0||e<0||c+e>1)continue
    const newD=hand*((1-c-e)*pos[k+axis]+c*pos[r+axis]+e*pos[l+axis])
    if(newD<=d)continue
    d=newD
    mat=finish[2*i+1]
    band=Math.floor((-4-uv[2*i+1])*.5)
  }
  return {d:+d.toFixed(6),mat,band}
}

let rays=0,samples=0
const mm=v=>+(v*1000).toFixed(3)
const angles=[-.628,-.244,0,.244,.628]
function sight(g){
  const t=[]
  for(let i=0;i<g.idx.length;i+=3){
    const [a,b,c]=g.idx.slice(i,i+3).map(j=>point(g.pos,j))
    if(min(a[2],b[2],c[2])> -3.12)continue
    t.push([a,sub(b,a),sub(c,a)])
  }
  return (p,a,h)=>{
    const d=[sin(a),h,-cos(a)]
    rays++
    for(const [root,u,v] of t){
      const w=cross(d,v),det=dot(w,u)
      if(abs(det)<1e-14)continue
      const r=sub(p,root),q=cross(r,u)
      const x=dot(w,r)/det,y=dot(q,d)/det,z=dot(q,v)/det
      if(x>=0&&y>=0&&x+y<=1&&z>1e-5)return root.map(mm).join(',')
    }
    return null
  }
}
const {property,serviceBed,landing}=await library('garages/parcel.ts')
const {forecourt}=await library('garages/parking.ts')
const {coachSlot,chassis,expressPlates}=await library('mobility/workshop/identity.ts')
const road={2:0,7:0}
for(const through of [false,true])for(let n=0;n<expressPlates;n++){
  const slot=coachSlot(2,n,through)
  check(chassis(slot)===2&&slot in road,'unexpected chassis',slot,n)
  road[slot]++
}
check(road[2]&&road[7],'no moving heavy',JSON.stringify(road))
const parked=[]
const lot=forecourt()
const F=101,{u,v}=property(F)
const matrix=new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1])
for(let k=1;k<=3;k++){
  lot.begin()
  lot.offer(matrix,6,F,k,0)
  const places=lot.visible({x:9.2,y:1.65,z:v})
  const tugs=places.filter(q=>chassis(q.id)===2)
  check(tugs.length===(k===1?3:2),'bad vehicle coverage',k,tugs.length)
  for(const q of tugs){
    const key='garages/101/'+k+'/'+q.id+'/'+q.y
    const [length,breadth]=spec[2]
    check(!q.showroom&&q.s===0&&abs(q.c)===1,key,'parked orientation')
    check(abs(q.x)+.5*breadth<u&&abs(q.z)+.5*length<v,key,'outer limit')
    check(q.y===landing||q.y===serviceBed,key,'wrong height')
    const clearance=v-(q.z-q.c*3.219)
    check(clearance>1.52,key,'outer buffer gap',mm(clearance))
    if(q.y===landing){
      for(const other of places)if(q!==other&&other.y===q.y){
        const width=spec[chassis(other.id)][1]
        check(abs(other.x-q.x)-(width+breadth)*.5>1.59,key,'pinch',other.id)
      }
    }
    parked.push({key,clearance:mm(clearance),towards:q.c<0?'street':'aisle'})
  }
}
console.log(JSON.stringify({road,parked}))
function rear(g,d,key){
  const [x,y,,z]=lamps[2],cast=sight(g)
  const read=(u,v)=>{
    samples++
    return hit(g,2,-1,u,v)
  }
  let returnGap=Infinity,visible=0
  const close=(u,v,depth)=>{
    const field=read(u,v)
    check(abs(depth-field.d)<.00008,key,'seat',u,v,mm(field.d),mm(depth))
    return field
  }
  for(const s of [-1,1]){
    const beam=(u,v,band)=>{
      const p=[s*(x+u),y+v,z]
      const field=close(p[0],p[1],-z)
      check(field.band===band,key,'circuit',u,v,field.band,band)
      for(const a of angles)for(const h of [-.18,.014,.28]){
        const obstacle=cast(p,a,h)
        check(!obstacle,key,'occluded',u,v,a,h,obstacle)
      }
      visible++
    }
    for(const u of [-.21,-.145,-.08,-.005,0,.074,.137])for(const v of [-.015,0,.018])beam(u,v,6)
    for(const u of [-.063,-.033,.012,.061,.131])beam(u,-.082,6)
    for(const v of [-.067,-.04,0,.036,.049])beam(.191,v,9)
    // An unlit band must remain deep between the two stop guides.
    for(const u of [-.056,-.014,.05,.104])for(const h of [.622,.64]){
      const q=close(s*(x+u),h,3.159)
      returnGap=min(returnGap,-z-q.d)
      check(q.band<0&&q.mat!==70,key,'lit centre',u,h,q.band,q.mat)
    }
    if(d){
      const p=close(s*(x-.012),.732,3.2105)
      check(p.band<0&&p.mat!==70,key,'powered top')
      close(s*.444,.909,3.206)
      close(s*.542,.419,3.182)
    }
    for(const u of [-.092,0,.092])for(const h of [.371,.409,.451])
      close(s*(.856+u),h,3.219)
    for(const u of [.014,.069,.083])for(const h of [.46,.498,.554])
      close(s*u,h,3.21)
  }
  check(returnGap>.055,key,'weak release',mm(returnGap))
  let limit=Infinity
  for(let i=2;i<g.pos.length;i+=3)limit=min(limit,g.pos[i])
  check(abs(limit+3.219)<.0002,key,'strike face depth',mm(limit))
  return {visible,stopStep:mm(returnGap),buffer:mm(z-limit)}
}
const poses=[
 [[-.16,1.04,-5.85],[0,.867,-3.02],1.06],
 [[2.714,1.40,-5.354],[.15,.877,-2.74],1.05],
 [[1.117,.779,-4.14],[.722,.661,-3.13],1.092],
 [[-.19,.513,-4.506],[.073,.601,-3.15],1.064],
]
for(const theme of (process.env.THEMES??'alpine').split(',')){
  const tiles=[]
  for(const [m,id] of [2,7].entries())for(const d of [0,1,2]){
    const w=new Works(),g=w.g
    fleet(w,theme,id,d)
    const key=[theme,id,d].join('/'),tri=g.idx.length/3
    const result=rear(g,d,key)
    console.log(key,JSON.stringify({tri,...result}))
    if(!sharp||d!==2)continue
    for(const [i,pose] of poses.slice(0,id===2?4:2).entries()){
      const p=4*m+i,{data}=image(g,...pose,W*2,H*2)
      const input=await sharp(data,{raw:{width:W*2,height:H*2,channels:3}}).resize(W,H).png().toBuffer()
      tiles.push({input,left:(p%2)*(W+gap),top:Math.floor(p/2)*(H+gap)})
    }
  }
  if(sharp)await sharp({create:{width:(W+gap)*2-gap,height:(H+gap)*3-gap,channels:3,background:'#1c232a'}})
    .composite(tiles).jpeg({quality:96,chromaSubsampling:'4:4:4'}).toFile('backstopFit-'+theme+'.jpg')
}
console.log({rays,samples,issues:flags.size})
for(const entry of flags)console.log('FAIL',entry)
if(flags.size)process.exitCode=1
