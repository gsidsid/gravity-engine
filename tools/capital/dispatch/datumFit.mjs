// Hosted Node 24 only. Retain #298's original receiving shot, checking
// the installed pressure dial, transport clamp, advance crank and tear bar.
// THEMES=ice PLATES=1 node tools/capital/dispatch/datumFit.mjs seatplan/live.json
import {registerHooks,createRequire} from 'node:module'
import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {Works,root,library} from '../terrace/load.mjs'
const {sub,cross,dot,unit,Y}=await library('../vessel/geometry.ts')
const themes=(process.env.THEMES||'ice,badlands').split(',').filter(t=>t==='ice'||t==='badlands')
const flags=new Set()
const slices=[]
const sharp=process.env.PLATES==='1'&&createRequire(new URL('station.ts',root))('sharp')
const width=+(process.env.PITCH??949),height=Math.round(width*.5625)
const fmt=p=>p.map(x=>+x.toFixed(4)).join(',')
const hook=registerHooks({load(url,c,next){
 const file=next(url,c)
 const names=url===new URL('citykit/fitout/kilnBarrel.ts',root).href?['manometer','head','carrier']:
     url===new URL('citykit/fitout/kilnDorsa.ts',root).href?['wheel','gate','platen','docket']:null
 if(!names)return file
 const src=typeof file.source==='string'?file.source:new TextDecoder().decode(file.source)
 let edited=src
 for(const name of names){
   const replacement=edited.replace('function '+name+'(', 'function build_'+name+'(')
   assert.notEqual(edited,replacement)
   edited=replacement+'\nfunction '+name+'(k,...a){return globalThis.observe("'+name+'",build_'+name+',k,...a)}\n'
 }
 return {...file,source:edited}
}})
globalThis.observe=(name,task,k,...args)=>{
 const t=k.t,lo=t.pos.length/3,f=t.idx.length/3
 task(k,...args)
 slices.push([lo,t.pos.length/3,name,t.idx.length/3-f])
}
const {addressModel}=await library('../urban/models.ts')
const {prepareWorks}=await library('../port/prepared.ts')
hook.deregister()
const {streetPlan}=await library('projectors/plan.ts')
const {address,building}=await library('../urban/chart.ts')
const {garagePlot}=await library('garages/plan.ts')
const {tri}=await import('../infrastructure/contact.mjs')
const {galleryWalls,shopWindow}=await library('glazing/passageCase.ts')
const {side,front,back}=galleryWalls(9)
const {wide,store}=shopWindow(front-back,1)
const station=(front+back+store+wide*.5+(front-back)*.2845-1.781)*.5
const p=(x,y,z)=>[side+.85-z,y,station+x]
function inspection(theme){
 const frost=theme==='ice'
 return [
   ['receiving',[1.108,1.637,5.709],[4.575,1.745,3.816],.713],
   ['section',p(2.512,1.653,2.827),p(2.332,1.809,.494),.799],
   frost?['meter',p(2.545,1.633,2.114),p(2.665,1.957,.586),.649]:
      ['tally',p(2.757,1.624,2.15),p(2.527,1.411,.564),.588],
 ]
}
function cameraPlan(views,theme){
 if(!process.argv[2])return
 const source=JSON.parse(readFileSync(process.argv[2],'utf8'))
 const raw=source.capital??source.site?.capital??source
 const city=streetPlan(raw)
 if(['alpine','badlands','ice'][city.gate[6]]!==theme)return
 const name=['range','copper','frost'][city.gate[6]],available=[]
 for(const w of city.wards)for(let i=w[8];i<w[8]+w[9];i++){
   const a=address(city,i)
   if(a[5]!==99||a[6]!==0||!a[4]||garagePlot(raw,w)?.i===i)continue
   const [x,z,,length,y,,c,s]=building(w,a)
   const place=([u,h,d])=>[x+c*u+s*d,y+h,z+c*d-s*u]
   const score=name==='copper'&&i===15444?-1:Math.hypot(x-city.gate[0],z-city.gate[1])
   available.push({i,length,place,score})
 }
 if(!available.length){console.log(name,'no court retained');return}
 const {i,length,place}=available.sort((a,b)=>a.score-b.score)[0]
 const plan=views.map(([shot,eye,target,fov])=>{
   assert(Math.abs(eye[0])<3.2&&Math.abs(eye[2])<length-2.9&&eye[1]>=1.6)
   return {name:name+'-datum-'+shot,from:place(eye),at:place(target),metric:true,fov,wait:166}
 })
 console.log('cameras',name,i,plan.map(q=>q.name))
 writeFileSync('datum-'+name+'.json',JSON.stringify(plan,null,2))
}
const at=(p,j)=>p.slice(j*3,j*3+3)
async function plate({g,eye,target,fov,key,panel}){
  const ss=2,w=width*ss,h=height*ss,k=h*.5/Math.tan(fov*.5)
  const f=unit(sub(target,eye)),r=unit(cross(Y,f)),up=cross(f,r)
  const z=new Float32Array(w*h),rgb=new Float32Array(w*h*3)
  const visible=new Uint8Array(w*h)
  const center=(h>>1)*w+(w>>1)
  let through
  const vertices=[]
  for(let i=0;i<g.pos.length/3;i++){
    const p=sub(at(g.pos,i),eye)
    vertices.push([-dot(r,p),-dot(up,p),dot(p,f)])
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
    const corners=polygon.map(([x,y,d])=>[w*.5+k*x/d,h*.5+k*y/d,1/d])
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
  const count=Object.fromEntries(counts)
  console.log('portions',count)
  const heat=key.includes('-ice-')
  for(const [type,limit] of key.endsWith('-receiving')?
    heat?[['manometer',.0018],['head',.009],['carrier',.003]]:[['wheel',.001],['gate',.014],['docket',.00045]]:
    key.endsWith('-section')?heat?[['carrier',.022],['manometer',.006]]:[['platen',.017],['docket',.001],['wheel',.0016]]:
    heat?[['manometer',.013]]:[['docket',.005],['wheel',.006]]){
     if(!(count[type]>=width*height*limit))flags.add(key+' '+type+' projection '+count[type])
  }
  console.log(key,'unoccluded service pixels',area,'from',fmt(eye),'target',fmt(target),'hit',through)
  if(area<width*height*.001)flags.add(key+' hidden '+area)
  return sharp(pixels,{raw:{width:w,height:h,channels:3}}).resize(width,height).png().toBuffer()
}


function survey(g,theme,views){
 const faces=[],map={}
 for(const [, ,name] of slices)map[name]=[]
 for(let i=0;i<g.idx.length;i+=3){
   const ids=g.idx.slice(i,i+3),[x,y,z]=ids.map(j=>at(g.pos,j))
   if(Math.max(x[0],y[0],z[0])<side-.21||Math.min(x[1],y[1],z[1])>2.976||Math.max(x[1],y[1],z[1])<.903)continue
   const f=tri(x,y,z)
   f.group=slices.find(([a,e])=>ids[0]>=a&&ids[0]<e)?.[2]
   f.normal=at(g.norm,ids[0])
   if(f.group)map[f.group].push(f)
   faces.push(f)
 }
 const hits=(a,d,omit)=>{
   const ray=sub(d,a)
   for(const f of faces){
     if(omit&&omit===f.group)continue
     if(f.low.some((v,k)=>v>Math.max(a[k],d[k])||f.high[k]<Math.min(a[k],d[k])))continue
     const u=sub(f.b,f.a),v=sub(f.c,f.a),h=cross(ray,v),det=dot(u,h)
     if(Math.abs(det)<1e-10)continue
     const w=sub(a,f.a),i=dot(w,h)/det
     if(i<0||i>1)continue
     const q=cross(w,u),j=dot(ray,q)/det
     if(j<0||i+j>1)continue
     const hit=dot(v,q)/det
     if(hit>1e-6&&hit<.99995)return f
   }
 }

 let rays=0
 for(let j=-18;j<=18;j++)for(const z of [-.058,-.019,.014,.056]){
   const a=p(2.323+1.697*j/37,2.647,.538+z)
   for(const x of [0,.034]){
     const f=hits(a,[a[0]-x,2.564,a[2]])
     if(f)flags.add('lamp '+fmt(a)+' blocked by '+(f.group??'host')+' at '+fmt(f.a))
     rays++
   }
 }
 console.log('lamp rays',rays)
 // The gauge, pointer and receipt are visible through the housing.
 // Omit self-intersections and check the rest of the installed passage.
 for(const [name,shot,limit] of theme==='ice'?[['manometer',0,.75],['manometer',2,.81],['carrier',1,.76]]:
      [['docket',0,.42],['docket',2,.46],['wheel',1,.5],['gate',0,.61]]){
   const eye=views[shot][1]
   let area=0,visible=0,issued=0,hit
   for(const f of map[name]){
     const target=f.a.map((u,j)=>(u+f.b[j]+f.c[j])/3)
     const d=unit(sub(eye,target)),project=dot(f.normal,d)
     if(project<.14)continue
     const q=.5*Math.hypot(...f.n)*project
     area+=q
     const blocker=hits(eye,target,name)
     issued++
     if(!blocker)visible+=q
     else if(!hit)hit=[fmt(target),fmt(blocker.a)]
   }
   const share=visible/area
   console.log(views[shot][0],name,'centroids',issued,'visible',share,'first obstruction',hit)
   if(!(share>=limit))flags.add(name+' '+shot+' coverage '+share)
 }
}
function bake(w){
 const prep=prepareWorks(w,false,true)
 let next
 do {next=prep.next()}while(!next.done)
 return next.value
}
for(const theme of themes){
 slices.length=0
 const w=new Works(),g=w.g
 addressModel(w,theme,99,0,2)
 const views=inspection(theme)
 cameraPlan(views,theme)
 assert.equal(slices.length,theme==='ice'?3:4)
 survey(g,theme,views)
 if(sharp)for(const [shot,eye,target,fov] of views){
   const key='datum-'+theme+'-'+shot
   const img=await plate({g,eye,target,fov,key})
   await sharp(img).jpeg({quality:95}).toFile(key+'.jpg')
 }
 const pos=Float32Array.from(g.pos)
 const {panel,data}=bake(w)
 for(const [a,h,name,n] of slices){
   let peak=0,lit=0,total=0
   for(let i=a;i<h;i++){
     assert(panel[i*4]===-2&&panel[i*4+2]!==70)
     const energy=panel[i*4+1]
     if(energy>0){lit++;total+=energy}
     peak=Math.max(energy,peak)
   }
   console.log(name,'triangles',n,'cool stock',lit,'of',h-a,'peak',peak,'mean',total/(h-a))
   if(lit<(h-a)*.62||total/(h-a)<.05)flags.add(name+' insufficient source return')
 }
 if(sharp)for(const [shot,eye,target,fov] of views.slice(1,2)){
   const key='return-datum-'+theme+'-'+shot
   const img=await plate({g:{pos,idx:data.indices,tint:data.color},panel,eye,target,fov,key})
   await sharp(img).jpeg({quality:95}).toFile(key+'.jpg')
 }
}
console.log('issues',flags.size,[...flags])
if(flags.size)process.exitCode=1
