// Hosted geometry proof in the real F92 issue, with the full set of
// co-tenant boxes and services present. Use PLATES=1 for diagnostic views.
import {registerHooks,createRequire} from 'node:module'
import assert from 'node:assert/strict'
import {Works,root,library} from '../terrace/load.mjs'
const {sub,cross,dot,unit,Y}=await library('../vessel/geometry.ts')
const themes=(process.env.THEMES||'ice,badlands,alpine').split(',')
const sharp=process.env.PLATES==='1'&&createRequire(new URL('station.ts',root))('sharp')
const width=+(process.env.PITCH??1040),height=Math.round(width*.5625)
const fmt=p=>p.map(x=>+x.toFixed(4)).join(',')
const at=(p,j)=>p.slice(j*3,j*3+3)
const flags=new Set()
const issue=(...v)=>{if(flags.size<100)flags.add(v.join(' '))}
const slices=[],folds=[]
const watch={
  passReturn:['drums'],
  trolley:['servingTray'],
  dinnerware:['form','grip','spoon','folded','sticks'],
  filmCurtain:['strips'],
}
globalThis.foldMatrix=data=>folds.push(data)
globalThis.measure=(name,fn,args)=>{
 const r=args[0],t=r.t,l=t.pos.length/3,start=t.idx.length
 const key=name==='form'?['vessel','insert'][slices.filter(s=>s[2]==='vessel').length]:name
 const value=fn(...args)
 slices.push([l,t.pos.length/3,key,start,t.idx.length,name==='form'?args[4]:0])
 return value
}
const hook=registerHooks({load(url,ctx,next){
 const f=next(url,ctx)
 for(const [filename,names] of Object.entries(watch)){
   if(url!==new URL('citykit/fitout/'+filename+'.ts',root).href)continue
   let src=typeof f.source==='string'?f.source:new TextDecoder().decode(f.source)
   if(filename==='filmCurtain'){
     const change=src.replace('const heel=grid.at(-1)!','globalThis.foldMatrix(grid)\n    const heel=grid.at(-1)!')
     assert.notEqual(change,src)
     src=change
   }
   for(const name of names){
     const exported=src.includes('export function '+name+'(')
     const change=src.replace((exported?'export ':'')+'function '+name+'(', 'function made_'+name+'(')
     assert.notEqual(change,src)
     src=change+'\n'+(exported?'export ':'')+'function '+name+'(...a){return globalThis.measure("'+name+'",made_'+name+',a)}\n'
   }
   return {...f,source:src}
 }
 return f
}})
const {addressModel}=await library('../urban/models.ts')
const {address:site}=await library('../urban/fronts/site.ts')
const {prepareWorks}=await library('../port/prepared.ts')
const {courtPlan}=await library('fitout/courtWalk.ts')
const {courtLamps}=await library('fitout/courtBay.ts')
const {returnPlan}=await library('fitout/passReturn.ts')
hook.deregister()
const {contact,tri}=await import('../infrastructure/contact.mjs')
const near=(p,q)=>p.low.every((v,i)=>q.high[i]+1e-6>=v&&p.high[i]+1e-6>=q.low[i])
function touch(a,b){
 for(const p of a)for(const q of b)if(near(p,q)&&contact(p,q))return true
 return false
}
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
  
  console.log('portions',counts)
  if(key.endsWith('-bench')){
    for(const [label,area] of counts)
      if((label==='vessel'||label==='spoon'||label==='grip'||label==='folded'||label==='sticks'||label==='insert')&&area<width*height*.0006)
        issue(key,'obscured',label,area)
  }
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
  slices.length=folds.length=0
  const w=new Works(),g=w.g
  addressModel(w,theme,92,0,2)
  const b=site(w,theme,2,2),lay=courtPlan(b),plan=returnPlan(b)
  const frame=([x,h,d])=>[lay.station-d-plan.a,h,x+b.side-plan.z]
  const pos=Float64Array.from(g.pos)
  const slot=courtLamps(false)[1]
  const lamp=[slot.z-b.side,slot.y,lay.station-slot.x]
  const pt=(x,y,d)=>[d-b.side,y,lay.station-x]
  const items=slices.map(([l,h,name,start,end,n])=>{
    const verts=[]
    for(let i=l;i<h;i++)verts.push(frame(at(pos,i)))
    const tris=[]
    for(let j=start;j<end;j+=3)tris.push(tri(...g.idx.slice(j,j+3).map(i=>frame(at(pos,i)))))
    return {name,l,h,n,tris,verts}
  })
  const named=name=>items.find(q=>q.name===name)
  const tray=named('servingTray'),strips=named('strips'),drums=named('drums')
  assert(tray&&strips&&drums&&named('spoon'))
  const flat=tray.tris.filter(t=>[t.a,t.b,t.c].every(p=>Math.abs(p[1]-1.188)<.000001))
  let area=0
  for(const t of flat)area+=Math.abs(t.n[1])*.5
  if(Math.abs(area-(.74*.442-(4-8*Math.sin(Math.PI/8))*.034**2))>.00002)issue(theme,'deck area',area)
  const low=Math.min(...tray.verts.map(v=>v[1]))
  if(low<1.1527||low>1.153||!touch(tray.tris,drums.tris))issue(theme,'not riding',low)
  const handle=named('grip'),primary=named('vessel'),second=named('insert')
  for(const u of items){
    if([tray,strips,drums].includes(u))continue
    const support=u===handle?second:(b.ice&&u===second?primary:tray)
    if(!touch(u.tris,support.tris))issue(theme,'loose',u.name,support.name)
    const base=Math.min(...u.verts.map(q=>q[1]))
    const seat=(b.ice&&u===second?1.197:1.188)
    if(u!==handle&&Math.abs(base-seat)>.00035)issue(theme,'datum',u.name,base,seat)
    if(u.verts.some(([x,y,z])=>Math.abs(x)>.362||Math.abs(z)>.215||y>1.3261))
      issue(theme,'outside working pocket',u.name)
    if(u.n){
      const [x,z]=b.dry&&u===second?[.092,.128]:[-.129,-.018]
      const rad=Math.max(...u.verts.map(p=>Math.hypot(p[0]-x,p[2]-z)))
      const path=new Set(),MM=rad*(1-Math.cos(Math.PI/u.n))*1000
      for(const [a,,c] of u.verts)if(Math.abs(Math.hypot(a-x,c-z)-rad)<.00001)
        path.add(Math.round(1e4*Math.atan2(a-x,c-z)))
      // The seam can be either +pi or -pi after the building rotation.
      if(path.size<u.n||MM>.8)issue(theme,'rim',u.name,rad,path.size,u.n,MM)
      console.log(theme,u.name,'radius',rad,'segments',u.n,'chord loss mm',MM)
    }
    if(u.name==='spoon'){
      for(const end of [0,.207]){
        const bearing=u.tris.filter(f=>[f.a,f.b,f.c].some(p=>Math.abs((p[0]-.104)*.6+(p[2]+.123)*.8-end)<.005))
        if(!touch(bearing,flat))issue(theme,'unsupported spoon',end)
      }
    }
  }
  for(let i=0;i<items.length;i++)for(const b0 of items.slice(0,i)){
    const a=items[i]
    if([tray,drums].includes(a)||[tray,drums].includes(b0)||a===handle||b0===handle||
       b.ice&&[primary,second].includes(a)&&[primary,second].includes(b0))continue
    if(touch(a.tris,b0.tris))issue(theme,'interfering shapes',a.name,b0.name)
  }
  assert.equal(folds.length,7)
  let air=Infinity
  for(const [j,grid] of folds.entries()){
    const first=grid[0],last=grid.at(-1)
    const depth=grid.flat().map(p=>p[2])
    if(first.some(p=>p[1]<1.77||p[2]>-.52||p[2]<-.91))issue(theme,'strip off header',j)
    if(Math.max(...depth)-Math.min(...depth)<.016)issue(theme,'flat vinyl',j)
    const min=Math.min(...last.map(p=>p[1]))
    if(min<1.169||min>1.451||(j>=2&&j<=4&&min<1.351))issue(theme,'curtain datum',j,min)
    air=Math.min(air,plan.z-.267-Math.max(...depth))
    if(!j)continue
    const a=folds[j-1].map(row=>row.at(-1)[2]),c=grid.map(row=>row[0][2])
    const d=j%2?Math.min(...a)-Math.max(...c):Math.min(...c)-Math.max(...a)
    if(d<.005)issue(theme,'stuck folds',j,d)
  }
  if(air<.012)issue(theme,'tray-to-curtain clearance',air)
  if(sharp){
    const views=[
      ['bench',pt(plan.a+.095,1.718,plan.z+.692),pt(plan.a,1.212,plan.z),.724],
      ['rim',pt(plan.a-.401,1.484,plan.z+.714),pt(plan.a-.11,1.253,plan.z),.47],
      ['drape',pt(plan.drive+.441,1.395,.875),pt(plan.drive,1.501,-.691),.561],
    ]
    for(const [name,eye,target,fov] of views){
      const key='wares-'+theme+'-'+name
      const img=await plate({g,eye,target,fov,key})
      await sharp(img).jpeg({quality:96,chromaSubsampling:'4:4:4'}).toFile(key+'.jpg')
    }
  }
  const {panel,data}=bake(w)
  let count=0,err=0,positive=0
  for(const {name,l,h} of items)for(let i=l;i<h;i++){
    const k=4*i,stock=panel[k+2],uv=data.uv
    const gain=panel[k+1]
    if(panel[k]!==-2||!Number.isFinite(gain)||gain>0||stock===70)issue(theme,'stock',name,i,stock,gain)
    if(gain<-.075)positive++
    if(![64,65,66,69,72].includes(stock))continue
    const u=uv[2*i],v=uv[2*i+1],a=Math.round(u/16),d=Math.round(v/16)
    const xyz=[pos[3*i]+u-16*a,(a-8)*.004,pos[3*i+2]+v-d*16]
    const delta=Math.hypot(...sub(xyz,lamp))
    err=Math.max(err,delta)
    const half=((-d-8)%512)*.008
    if(delta>.00092||Math.abs(half-slot.w/2)>.00401||d>-520)issue(theme,'lamp source',name,i,delta,half,d)
    count++
  }
  if(count<1250||positive<850)issue(theme,'profile too sparse',count,positive)
  console.log(theme,'working area',area,'tray clearance',air,'highlight vertices',count,'lit',positive,'max lens error',err)
}
console.log('flags',flags.size,[...flags])
if(flags.size)process.exitCode=1
