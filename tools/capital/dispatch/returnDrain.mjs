// F92 return hardware. Use PLATES=1 for the paired construction and
// prepared-light closeups. The clearance rays run on every build.
import {registerHooks,createRequire} from 'node:module'
import {Works,root,library} from '../terrace/load.mjs'
const {sub,cross,dot,unit,Y}=await library('../vessel/geometry.ts')
const themes=(process.env.THEMES||'ice,badlands,alpine').split(',')
const flags=new Set(),slices=[]
const sharp=process.env.PLATES==='1'&&createRequire(new URL('station.ts',root))('sharp')
const width=+(process.env.PITCH??902),height=Math.round(width*.5625)
const fmt=p=>p.map(x=>+x.toFixed(4)).join(',')
const at=(p,j)=>p.slice(3*j,3*j+3)
const hook=registerHooks({load(url,c,next){
 const f=next(url,c)
 const sources={returnBank:['ticket','docket','collector'],returnFrost:['steamDoor','dial'],
   returnRange:['potWash','strainer'],returnCopper:['scrapeBank']}
 for(const [key,list] of Object.entries(sources)){
   if(url!==new URL('citykit/fitout/'+key+'.ts',root).href)continue
   let src=typeof f.source==='string'?f.source:new TextDecoder().decode(f.source)
   for(const name of list){
     const exported=src.includes('export function '+name+'(')
     const prefix=exported?'export ':''
     const edit=src.replace(prefix+'function '+name+'(', 'function cast_'+name+'(')
     if(edit===src)throw Error(name+' not captured')
     src=edit+'\n'+prefix+'function '+name+'(r,...a){return globalThis.noteInstalled("'+name+'",cast_'+name+',r,...a)}\n'
   }
   return {...f,source:src}
 }
 return f
}})
globalThis.noteInstalled=(name,fn,r,...args)=>{
 const low=r.t.pos.length/3
 fn(r,...args)
 slices.push([low,r.t.pos.length/3,name,args])
}
const {addressModel}=await library('../urban/models.ts')
const {address:site}=await library('../urban/fronts/site.ts')
const {prepareWorks}=await library('../port/prepared.ts')
const {courtPlan}=await library('fitout/courtWalk.ts')
const {courtLamps}=await library('fitout/courtBay.ts')
const {returnPlan}=await library('fitout/passReturn.ts')
hook.deregister()
async function plate({g,eye,target,fov,key,panel,control}){
  const ss=2,w=width*ss,h=height*ss,k=h*.5/Math.tan(fov*.5)
  const f=unit(sub(target,eye)),r=unit(cross(Y,f)),up=cross(f,r)
  const z=new Float32Array(w*h),rgb=new Float32Array(w*h*3)
  const visible=new Uint8Array(w*h),change=new Float32Array(w*h)
  const center=(h>>1)*w+(w>>1)
  let through
  const vertices=[]
  for(let i=0;i<g.pos.length/3;i++){
    const p=sub(at(g.pos,i),eye)
    vertices.push([-dot(r,p),-dot(up,p),dot(p,f),panel?panel[4*i+1]-control[4*i+1]:0])
  }
  const sun=unit([-.498,.783,.532])
  for(let i=0;i<g.idx.length;i+=3){
    const j=g.idx[i],m=g.idx[i+1],n=g.idx[i+2]
    const part=slices.findIndex(([s,e])=>j>=s&&j<e),fitted=part>=0
    const tip=at(g.pos,j)
    const triangle=[vertices[j],vertices[m],vertices[n]],near=.12
    if(triangle.every(q=>q[2]<near))continue
    const polygon=[]
    for(let u=0;u<3;u++){
      const a=triangle[u],b=triangle[(u+1)%3]
      if(a[2]>=near)polygon.push(a)
      if((a[2]>=near)!==(b[2]>=near)){
        const t=(near-a[2])/(b[2]-a[2])
        polygon.push(a.map((x,k)=>x+t*(b[k]-x)))
      }
    }
    // Long lintels can extend past the eye. Clip them at the camera
    // instead of dropping a complete building-wide triangle.
    const corners=polygon.map(([x,y,d,e])=>[w*.5+k*x/d,h*.5+k*y/d,1/d,e/d])
    for(let ix=2;ix<corners.length;ix++){
    const a=corners[0],b=corners[ix-1],c=corners[ix]
    const p=sub(b,a),q=sub(c,a),d=p[0]*q[1]-p[1]*q[0]
    if(d<.000001)continue
    const l=Math.max(0,Math.floor(Math.min(a[0],b[0],c[0]))),u=Math.min(w,Math.ceil(Math.max(a[0],b[0],c[0])))
    const t=Math.max(0,Math.floor(Math.min(a[1],b[1],c[1]))),v=Math.min(h,Math.ceil(Math.max(a[1],b[1],c[1])))
    if(l>=u||t>=v)continue
    const colour=[j,m,n].map(x=>{
      if(panel){
        // Isolated signed prepared irradiance. No sky, weather,
        // deferred reflections or direct lamp list enter this image.
        const heat=panel[4*x]===-2?panel[4*x+1]:0
        const tone=heat<0?[1,.704,.414]:[.76,.907,1]
        const grade=panel[4*x+2]===70?.75:.003+.76*Math.abs(heat)
        return Array.from(g.tint.slice(x*4,x*4+3),(y,j)=>255*y*Math.pow(grade*tone[j],.4545))
      }
      const normal=at(g.norm,x)
      const level=g.finish[2*x+1]===70?1.26:.617+.57*Math.max(0,dot(normal,sun))-.158*dot(normal,f)
      return g.tint.slice(x*4,x*4+3).map(y=>255*level*y)
    })
    for(let y=t;y<v;y++)for(let x=l;x<u;x++){
      const rx=x+.5-a[0],ry=y+.5-a[1],i=(rx*q[1]-ry*q[0])/d,j=(p[0]*ry-p[1]*rx)/d
      if(i<0||j<0||i+j>1)continue
      const depth=a[2]+p[2]*i+q[2]*j,index=y*w+x
      if(z[index]>=depth)continue
      z[index]=depth
      if(index===center)through=[fitted?'new':'host',fmt(eye.map((p,k)=>p+f[k]/depth)),fmt(tip)]
      visible[index]=part+1
      if(panel)change[index]=Math.abs((a[3]*(1-i-j)+b[3]*i+c[3]*j)/depth)
      for(let k=0;k<3;k++)rgb[3*index+k]=colour[0][k]*(1-i-j)+colour[1][k]*i+colour[2][k]*j
    }
    }
  }
  const pixels=Buffer.alloc(w*h*3,214)
  for(let i=0;i<w*h;i++)if(z[i]){
    let ao=0
    for(const off of [-1,1,-w,w,w+1,w-1,-w+1,-w-1]){
      if(z[i+off]>z[i]+.012*z[i]**2)ao+=.035
      if(z[i+off*8]>z[i]+.079*z[i]**2)ao+=.025
      if(z[i+off*26]>z[i]+.227*z[i]**2)ao+=.022
    }
    for(let k=0;k<3;k++)pixels[i*3+k]=Math.max(0,Math.min(255,Math.round((1-ao)*rgb[3*i+k])))
  }
  const area=visible.reduce((a,b)=>a+(b>0),0)/(ss*ss)
  const counts=slices.map((p,l)=>[p[2],visible.reduce((a,b)=>a+(b===l+1),0)/(ss*ss)])
  const delta=change.reduce((a,b)=>a+(b>.0078),0)/(ss*ss)

  console.log('portions',Object.fromEntries(counts),'changed',delta)
  console.log(key,'unoccluded service pixels',area,'from',fmt(eye),'target',fmt(target),'hit',through)
  if(area<width*height*.001)flags.add(key+' hidden '+area)
  return sharp(pixels,{raw:{width:w,height:h,channels:3}}).resize(width,height).png().toBuffer()
}

function bake(w){
 const prep=prepareWorks(w,false,true)
 let next
 do {next=prep.next()}while(!next.done)
 return next.value
}

for(const theme of themes){
 const check=(ok,...args)=>{if(!ok&&flags.size<60)flags.add([theme,...args].join(' '))}
 slices.length=0
 const w=new Works(),g=w.g
 addressModel(w,theme,92,0,2)
 const b=site(w,theme,2,2),lay=courtPlan(b),plan=returnPlan(b)
 const {drive:a,washer:x}=plan
 const pt=(u,h,d)=>[d-b.side,h,lay.station-u]
 const local=([u,h,d])=>[lay.station-d,h,u+b.side]
 const pos=Float64Array.from(g.pos)
 const nameAt=i=>slices.find(([l,h])=>i>=l&&i<h)?.[2]
 const features=slices.map(q=>q[2])
 check(features.length>=4&&features.includes('collector'),'missing parts',features)
 const machine=b.ice?'steamDoor':b.dry?'scrapeBank':'potWash'
 const receipt=slices.find(([l,h,key])=>key==='ticket')
 const [u,h,z]=receipt[3]
 check(h>=1.18&&h<1.31&&z>.205&&z<.38,'reader reach',u,h,z)
 const hand=b.ice?-1:1
 const pad=u+hand*.087,ticket=u-hand*.061
 const triangles=[],installed=new Set()
 for(let j=0;j<g.idx.length;j+=3){
   const ids=g.idx.slice(j,j+3),key=nameAt(ids[0])
   const [p,q,r]=ids.map(i=>local(at(g.pos,i)))
   if(key)for(const i of ids){
     if(installed.has(i))continue
     installed.add(i)
     const [u,h,d]=local(at(g.pos,i))
     check(h>=1.008&&h<2.19&&d<.425&&Math.abs(u+3.63)<1.501,
       key,'outside machine envelope',fmt([u,h,d]))
     if(h<1.728)check(Math.abs(u-a)>.973,key,'entered roller bed',fmt([u,h,d]))
   }
   if([p,q,r].every(v=>v[1]>2.2)||[p,q,r].every(v=>v[1]<1.01))continue
   if([p,q,r].every(v=>v[0]<-5.3)||[p,q,r].every(v=>v[0]>-1.95))continue
   const m=sub(q,p),n=sub(r,p)
   triangles.push({p,m,n,key,stock:g.finish[ids[0]*2+1],l:Math.min(p[0],q[0],r[0]),r:Math.max(p[0],q[0],r[0]),
     y0:Math.min(p[1],q[1],r[1]),y1:Math.max(p[1],q[1],r[1])})
 }
 let rays=0
 const first=(eye,target)=>{
   const dir=sub(target,eye)
   let best=1.001,part
   rays++
   for(const {p,m,n,key,stock,l,r,y0,y1} of triangles){
     if(l>Math.max(eye[0],target[0])+.001||r<Math.min(eye[0],target[0])-.001||
       y0>Math.max(eye[1],target[1])+.001||y1<Math.min(eye[1],target[1])-.001)continue
     const h=cross(dir,n),det=dot(m,h)
     if(det>=-1e-11)continue
     const d=sub(eye,p),i=dot(d,h)/det
     if(i< -1e-8||i>1.00000001)continue
     const v=cross(d,m),j=dot(dir,v)/det
     if(j< -1e-8||i+j>1.00000001)continue
     const k=dot(n,v)/det
     if(k<0||k>=best)continue
     best=k
     part={key,stock,at:eye.map((q,i)=>q+k*dir[i])}
   }
   return part
 }
 for(const dx of [-.37,0,.37])for(const height of [1.321,1.63]){
   const eye=[x+dx,height,1.485]
   for(const u of [-.024,.0,.024])for(const v of [-.027,.0,.027]){
     const q=first(eye,[pad+u,h+.003+v,z+.025])
     check(q?.key==='ticket'&&q.at[2]>z+.028,'reader',dx,height,u,v,JSON.stringify(q))
   }
   for(const u of [-.019,.0,.019])for(const v of [-.015,-.026]){
     const q=first(eye,[ticket+u,h+v,z+.046])
     check(q?.key==='docket','lost paper',dx,height,u,v,JSON.stringify(q))
   }
 }
 for(let j=-5;j<=5;j++){
   const u=a+j*.124
   const q=first([u,1.611,2.35],[u,1.911,-.482])
   check(q?.key==='collector','collector edge',j,JSON.stringify(q))
 }

 if(b.ice){
   for(const off of [-.137,-.048,.019,.123])for(const y of [1.465,1.526,1.563]){
     const q=first([x+off,1.62,2.146],[x+off,y,-.342])
     check(q?.key===machine&&q.at[2]<-.168,'mug opening',off,y,JSON.stringify(q))
   }
   for(const off of [-.042,-.014,.012,.045]){
     const q=first([x-.24,1.618,1.735],[x-.177+off,1.784,.255])
     check(q?.key==='dial','gauge visibility',off,JSON.stringify(q))
   }
 }else if(b.dry){
   // Follow each sloped tooth and each open gutter with direct vertical
   // sight lines. A level false cap between the nose and drum would
   // bury the middle of the comb, even when all the parts are anchored.
   let gap=Infinity
   for(let j=0;j<8;j++){
     const u=x-.283+j*.079
     for(const d of [-.103,-.045,.015,.069,.149,.228,.308]){
       const y=1.476-.108*(d+.128)/.471
       const q=first([u,y+.021,d],[u,y-.066,d])
       check(q?.key===machine&&[65,66].includes(q.stock)&&Math.abs(q.at[1]-y)<.0001,
         'buried guide',j,d,y,JSON.stringify(q))
       if(j===7)continue
       const groove=first([u+.0395,y+.021,d],[u+.0395,y-.066,d])
       check(groove?.key===machine&&groove.stock===68&&y-groove.at[1]>.024&&y-groove.at[1]<.032,
         'flat drain',j,d,JSON.stringify(groove))
       if(groove)gap=Math.min(gap,y-groove.at[1])
     }
   }
   let shoulder=Infinity
   for(let j=0;j<6;j++){
     const u=x-.27+j*.108+.003
     const p=[u,1.768,.054]
     const top=first(p,[u,1.804,.054]),bottom=first(p,[u,1.73,.054])
     check(top?.key===machine&&bottom?.key===machine&&top.at[1]-bottom.at[1]>.009,
       'wiper clearance',j,JSON.stringify([top,bottom]))
     if(top&&bottom)shoulder=Math.min(shoulder,top.at[1]-bottom.at[1])
   }
   console.log(theme,'minimum comb relief',gap,'clearance at wash hood',shoulder)
   for(const off of [-.22,-.14,-.043,.026,.12,.25])for(const y of [1.747,1.791]){
     const q=first([x+off,1.648,1.871],[x+off,y,.097])
     check(q?.key===machine&&q.at[2]>.326,'unguarded roller',off,y,JSON.stringify(q))
   }
 }else{
   for(let i=-8;i<8;i+=2)for(const y of [.066,.114,.158]){
     const a=(i+.5)*Math.PI/16
     const radial=d=>[x+Math.sin(a)*d,1.507+y,-.261+Math.cos(a)*d]
     const q=first(radial(.266),radial(.192))
     check(!q,'blocked perforation',i,y,JSON.stringify(q))
   }
   for(let i=-7;i<8;i+=2){
     const a=(i+.5)*Math.PI/16
     const radial=d=>[x+Math.sin(a)*d,1.613,-.261+Math.cos(a)*d]
     const q=first(radial(.266),radial(.192))
     check(q?.key==='strainer','missing basket web',i,JSON.stringify(q))
   }
 }
 const views=[
   ['payment',pt(u+hand*.279,1.622,1.23),pt(u,h+.015,z+.023),.329],
   ['washer',pt(x+(b.ice?-.324:.38),1.618,1.622),pt(x,1.523,-.015),.561],
   ['steam',pt(a-.395,1.631,1.384),pt(a,1.827,-.334),.55],
 ]
 if(sharp)for(const [k,eye,target,fov] of views){
   const key='returnSight-'+theme+'-'+k
   const img=await plate({g,eye,target,fov,key})
   await sharp(img).jpeg({quality:96,chromaSubsampling:'4:4:4'}).toFile(key+'.jpg')
 }
 const {data,panel}=bake(w),slot=courtLamps(false)[1],lamp=pt(slot.x,slot.y,slot.z)
 let stock=0,err=0,lit=0
 for(const i of installed){
    const gain=panel[4*i+1],m=panel[4*i+2]
    if(!Number.isFinite(gain)||panel[4*i]!==-2||gain>0||m===70)check(false,'gain',i,m,gain)
    if(gain<-.07)lit++
    if(![64,65,66,69,72].includes(m)||pos[3*i+1]>1.941)continue
    const u=data.uv[2*i],v=data.uv[2*i+1],a=Math.round(u/16),d=Math.round(v/16)
    const hit=[pos[3*i]+u-16*a,(a-8)*.004,pos[3*i+2]+v-d*16]
    const delta=Math.hypot(...sub(hit,lamp))
    const half=((-d-8)%512)*.008
    err=Math.max(err,delta)
    check(delta<.00092&&Math.abs(half-slot.w/2)<.00401&&d<=-520,'source',nameAt(i),i,m,delta,d,half)
    stock++
 }
 check(stock>510&&lit>480,'sparse readings',stock,lit)
 console.log(theme,JSON.stringify({rays,parts:features,vertices:installed.size,stock,lit,err}))
}
console.log('issues',flags.size,[...flags])
if(flags.size)process.exitCode=1
