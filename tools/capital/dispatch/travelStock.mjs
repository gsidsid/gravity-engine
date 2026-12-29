// Node 24. Checked separately from arcadeSight, which includes the full hall.
// SHEET=1 generates matched customer and macro frames for each tenant.
import {createRequire} from 'node:module'
import {readFileSync,writeFileSync} from 'node:fs'
import {Works,library,root} from '../terrace/load.mjs'
import {capture} from '../terrace/check.mjs'
import {islands} from '../infrastructure/contact.mjs'
import {skins} from '../terrace/skins.mjs'
const {block}=await library('../urban/bazaars/section.ts')
const {stall}=await library('merchants/arcadeKit.ts')
const {chartHouse,porters}=await library('merchants/arcadeTravel.ts')
const {landed}=await library('merchants/arcadeCatch.ts')
const {sub,unit,cross,dot}=await library('../vessel/geometry.ts')
const sharp=process.env.SHEET==='1'?createRequire(new URL('station.ts',root))('sharp'):null
const themes=(process.env.THEMES??'alpine,ice,badlands').split(',')
const W=945,H=570,gap=6,issues=new Set()
const pt=(a,i)=>a.slice(3*i,3*i+3)
const round=a=>a.map(x=>+x.toFixed(5))
const ref=q=>q.method+'('+round(q.low.map((x,k)=>(x+q.high[k])*.5))+')'
const specs=[
  {name:'charts',lease:'RIVER MAPS',draw:chartHouse,role:1,s:-1,top:.952,left:.796,right:1.775,
    lamps:2,aim:-.29,macro:[[-1.65,1.604,2.563],[-2.577,1.673,-.341],.774],
    targets:[
      ['estuary',-2.48,1.686,-.447,1.386,.554,.123],
      ['files',-1.57,.52,.91,.717,.26,.113],
      ['compass',2.52,1.254,.31,.205,.123,.23],
      ['editions',3.848,1.295,-.102,.419,.142,.159],
    ]},
  {name:'porter',lease:'TRAVEL',draw:porters,role:2,s:1,top:.916,left:-3.824,right:-2.574,
    lamps:1,aim:-.41,macro:[[-.776,1.371,3.349],[-.182,.912,.023],.827],
    targets:[
      ['roller',-1.36,.528,.258,.169,.182,.073],
      ['scale',-1.292,1.683,-.313,.436,.093,.124],
      ['soft bag',1.062,1.031,.451,.298,.114,.119],
      ['tube',3.61,1.091,.071,.122,.424,.13],
    ]},
  {name:'fish',lease:'FISH MARKET',draw:landed,role:3,s:-1,top:.993,left:2.692,right:3.819,
    lamps:2,aim:.326,macro:[[-.327,1.774,2.385],[-.755,1.118,.075],.731],
    targets:[
      ['drain',-1.992,.972,.913,.148,.067,.087],
      ['whole',-.82,1.129,.382,.155,.059,.142,[0x273b3d,0x728480,0xb3b7a1,0x41675f,
        0xd6d8c3,0x39505e,0xbd6648,0x4b5651]],
      ['fillet',-1.913,1.142,.264,.162,.041,.122,[0xd77b55,0xe6aa7d,0xb3b7a1]],
      ['balance',1.988,1.594,-.014,.174,.174,.113],
    ]},
]
const point=(site,p)=>[site.x+p[0],p[1],site.z+p[2]]
const eye=s=>[-1.23*s.s,1.557,6.696]
const frame=s=>[eye(s),[s.aim,1.363,.116],.888]
let draws=0,hits=0,probes=0,lights=0,handles=0
function scan(g){
  const tris=[]
  for(let j=0;j<g.idx.length;j+=3){
    const ids=g.idx.slice(j,j+3)
    const [a,b,c]=ids.map(k=>pt(g.pos,k))
    const lo=a.map((x,i)=>Math.min(x,b[i],c[i])),hi=a.map((x,i)=>Math.max(x,b[i],c[i]))
    const k=ids[0]*4
    const rgb=g.shades.slice(k,k+3).reduce((n,c)=>(n<<8)|Math.round(c*255),0)
    tris.push({a,rgb,u:sub(b,a),v:sub(c,a),lo,hi,lit:g.finish[ids[0]*2+1]===70})
  }
  return tris
}

function ray(a,d,tris){
  let first=Infinity,front
  for(const q of tris){
    const h=cross(d,q.v),det=dot(q.u,h)
    if(Math.abs(det)<1e-12)continue
    const r=sub(a,q.a),s=dot(r,h)/det
    if(s<0||s>1)continue
    const k=cross(r,q.u),t=dot(k,d)/det
    if(t<0||s+t>1)continue
    const dist=dot(q.v,k)/det
    if(dist>.000001&&dist<first){first=dist;front=q}
  }
  probes++
  return [first,front]
}
function siteCheck(tag,site,tris){
  const here=tris
  const eyePoint=point(site,eye(site))
  // Empty rectangular handoff patch from inside the counter to the
  // public side. No payment glass, cords, canopy or display inside it.
  const {top,left,right}=site
  for(const q of here){
    if(q.hi[1]<top+.0002||q.lo[1]>top+.785||q.hi[0]<site.x+left||
      q.lo[0]>site.x+right||q.hi[2]<site.z+.318)continue
    issues.add(tag+' obstacle '+round(q.lo)+' .. '+round(q.hi))
  }
  for(let i=0;i<=8;i++)for(let j=0;j<=4;j++){
    const a=point(site,[left+i*(right-left)/8,top+.73,.318+j*.115])
    const [h]=ray(a,[0,-1,0],here)
    if(Math.abs(h-.73)>.0001)issues.add(tag+' bad handoff '+round(a)+' hit='+h)
    handles++
  }
  const report=[]
  // Check visibility on the actual first hit in the target box. Neither
  // a void nor a hand-painted background can stand in for the equipment.
  for(const [name,x,y,z,u,v,w,colours] of site.targets){
    const c=point(site,[x,y,z]),limit=[u,v,w]
    const candidates=here.filter(q=>q.hi[0]>=Math.min(c[0]-u,eyePoint[0])&&
      q.lo[0]<=Math.max(c[0]+u,eyePoint[0])&&q.hi[1]>=Math.min(c[1]-v,eyePoint[1])&&
      q.lo[1]<=Math.max(c[1]+v,eyePoint[1])&&q.hi[2]>=c[2]-w)
    let n=0
    for(let i=-4;i<=4;i++)for(let j=-4;j<=4;j++){
      const d=sub([c[0]+i*u*.22,c[1]+j*v*.22,c[2]],eyePoint)
      const [t,front]=ray(eyePoint,d,candidates)
      if((!colours||colours.includes(front?.rgb))&&c.every((coord,k)=>Math.abs(eyePoint[k]+d[k]*t-coord)<limit[k]))n++
    }
    if(n<4)issues.add(tag+' '+name+' hidden '+n+'/81')
    report.push(name+'='+n)
    hits+=n
  }
  console.log(tag,here.length,'triangles',round([right-left,.46]),'handoff',report.join(' '))
}
function inspect(theme,site,fine){
  const w=new Works(),finish=capture(w),g=w.g,tag=theme+'/'+site.name+'/'+(+fine)
  for(const detail of fine?[false,true]:[false]){
    const b=block(w,theme,site.role,detail)
    site.draw(stall(b,site.x,site.z,site.lease))
  }
  const parts=finish()
  for(const m of skins(g,parts))issues.add(tag+' overlap '+m)
  islands(g,parts)
  const groups=new Map()
  for(const q of parts){
    let r=q
    while(parts[r.root]!==r)r=parts[r.root]
    if(!groups.has(r))groups.set(r,[])
    groups.get(r).push(q)
  }
  for(const q of groups.values())if(!q.some(a=>a.low[1]<.0001))
    issues.add(tag+' detached '+q.length+' '+q.slice(0,6).map(ref).join(' '))
  let k=0
  for(let j=0;j<g.idx.length;j+=3){
    const ids=g.idx.slice(j,j+3),[a,b,c]=ids.map(i=>pt(g.pos,i))
    while(k<parts.length-1&&parts[k].end<=ids[0])k++
    const n=cross(sub(b,a),sub(c,a)),l=Math.hypot(...n)
    if(!(l>1e-12)||ids.some(i=>!(dot(n,pt(g.norm,i))<-.42*l)))
      issues.add(tag+' winding '+ref(parts[k])+' '+round(a))
    for(const [x,y,z] of [a,b,c])if(!Number.isFinite(x+y+z)||y<-.00001||y>2.64||
      Math.abs(z-site.z)>1.22||Math.abs(site.x-x)>4.636)
      issues.add(tag+' outside '+round([x,y,z]))
  }
  const tris=scan(g)
  siteCheck(tag,site,tris)
  if(w.lamps.length!==(fine?site.lamps:0))issues.add(tag+' task lights '+w.lamps.length)
  for(const lamp of w.lamps){
    const d=tris.filter(q=>q.lit).reduce((d,q)=>Math.min(d,Math.hypot(...lamp.at.map((x,i)=>
      Math.max(0,q.lo[i]-x,x-q.hi[i])))),Infinity)
    if(d>.046)issues.add(tag+' lamp missing housing '+round(lamp.at)+' '+d)
    lights++
  }
  draws++
  console.log(tag,g.idx.length/3,'triangles',parts.length,'parts',groups.size,'components')
  return g
}

for(const theme of themes){
  const front=theme==='ice'?21.917:theme==='badlands'?20.021:19.237
  const sites=specs.map(s=>({...s,x:36.39*s.s,z:front+3.556}))
  const tiles=[]
  for(const [i,s] of sites.entries()){
    inspect(theme,s,false)
    const g=inspect(theme,s,true)
    if(sharp)for(const [j,[from,target,fov]] of [frame(s),s.macro].entries()){
      const {pixels,width,height}=picture([{g}],point(s,from),point(s,target),fov)
      const input=await sharp(pixels,{raw:{width,height,channels:3}}).resize(W,H).png().toBuffer()
      tiles.push({input,left:j*(W+gap),top:i*(H+gap)})
    }
  }
  if(sharp){
    const create={width:2*W+gap,height:3*H+2*gap,channels:3,background:'#282624'}
    await sharp({create}).composite(tiles).jpeg({quality:95,chromaSubsampling:'4:4:4'}).toFile('travel-'+theme+'.jpg')
  }
  for(const file of process.argv.slice(2).filter(x=>x.endsWith('.json'))){
    const data=JSON.parse(readFileSync(file,'utf8')),site=data.site??data
    const city=site.capital??data.capital??site,gate=city.gate??[0,0]
    if(gate[6]!==undefined&&['alpine','badlands','ice'][gate[6]]!==theme)continue
    const range=h=>Math.hypot(h[0]-gate[0],h[1]-gate[1])
    const cameras=[]
    for(const s of sites){
      const halls=(site.halls??data.halls??city.halls??[]).filter(h=>h[6]===s.role)
      if(!halls.length)continue
      const [e,n,y,,a,b]=halls.sort((a,b)=>range(a)-range(b))[0]
      for(const [j,[from,target,fov]] of [frame(s),s.macro].entries()){
        const toWorld=p=>{
          const [u,h,v]=point(s,p)
          return round([e+u*a+v*b,y+h,n+v*a-u*b])
        }
        const prefix={alpine:'range',ice:'frost',badlands:'copper'}[theme]
        cameras.push({name:prefix+'-travel-'+s.name+(j?'-counter':'-aisle'),metric:true,
          from:toWorld(from),at:toWorld(target),wait:165,fov})
      }
    }
    if(cameras.length<6)continue
    writeFileSync('travel-'+theme+'.json',JSON.stringify(cameras,null,2))
    break
  }
}
console.log({draws,probes,hits,handles,lights,issues:issues.size})
for(const issue of [...issues].slice(0,90))console.log(issue)
if((!draws||!probes||!hits||!lights||!handles||issues.size)&&process.env.STRICT!=='0')process.exitCode=1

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
