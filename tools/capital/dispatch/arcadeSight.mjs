// Node 24. Run against the actual production role drawings and Hall addresses.
// The promenade top is at Y=0. Detail is always added to the base model.
import {readFileSync,writeFileSync} from 'node:fs'
import {createRequire} from 'node:module'
import {Works,library,root} from '../terrace/load.mjs'
import {capture} from '../terrace/check.mjs'
import {islands} from '../infrastructure/contact.mjs'
import {skins} from '../terrace/skins.mjs'
const {bazaar}=await library('../urban/bazaars.ts')
const {block}=await library('../urban/bazaars/section.ts')
const {terrace}=await library('../urban/arcades/terrace.ts')
const {web}=await library('../headhouses/section.ts')
const {arcadeMarker,arcadeCounter}=await library('merchants/arcadeMarket.ts')
const {arcadeTables}=await library('merchants/arcadeTables.ts')
const {sub,unit,cross,dot}=await library('../vessel/geometry.ts')
const sharp=process.env.SHEET==='1'?createRequire(new URL('station.ts',root))('sharp'):null
const themes=(process.env.THEMES??'alpine,ice,badlands').split(',')
const W=735,H=457,gap=6,issues=new Set()
const pt=(a,i)=>a.slice(3*i,3*i+3)
const round=a=>a.map(x=>+x.toFixed(5))
const ref=q=>q.method+'('+round(q.low.map((x,k)=>(x+q.high[k])*.5))+')'
const front=theme=>theme==='ice'?21.917:theme==='badlands'?20.021:19.237
const step=(r,s)=>r===1&&s>0||r===2&&s<0
const pair=[-1,1]
let draws=0,panels=0,rays=0,blocked=0,seats=0

// Isolate just the new mountings, include their production beam and
// the real wedge of the canopy, and certify every connected component.
function mounts(theme,role,near){
  const z=front(theme),w=new Works(),finish=capture(w),g=w.g
  const tag=[theme,role,+near].join('/')
  const own=[]
  function draw(b,s,what){
    const a=g.pos.length/3
    if(what==='blade')arcadeMarker(b,s,z,step(role,s))
    if(what==='shop')arcadeCounter(b,s,z)
    if(what==='stall')arcadeTables(b,s)
    for(let j=a;j<g.pos.length/3;j++){
      const [u,y,v]=pt(g.pos,j),x=s*u
      let ok=y>=-1e-6&&Number.isFinite(u+y+v)
      if(what==='blade')ok&&=Math.abs(x-(step(role,s)?role===2?12.396:11.812:14.87))<1.02&&y>=3.3&&y<6.192&&v>=z&&v<=z+2.39
      if(what==='shop')ok&&=Math.abs(x-36.39)<=4.636&&y<=4.093&&(
        y>2.64?v>=z+2.336&&v<=z+6.13:Math.abs(v-z-3.556)<=1.22)
      if(what==='stall')ok&&=Math.min(Math.abs(x-14.449),Math.abs(x-31.117))<=2.074&&
        Math.abs(v-27.876)<=.721&&y<=2.36
      if(!ok&&issues.size<190)issues.add(tag+' '+what+' clearance '+round([u,y,v]))
    }
    own.push([what,s,a,g.pos.length/3])
  }
  for(const fine of near?[false,true]:[false]){
    const b=block(w,theme,role,fine)
    for(const s of pair){
      draw(b,s,'blade')
      if(!step(role,s))draw(b,s,'shop')
      if(role===3)draw(b,s,'stall')
    }
  }
  const added=g.idx.length/3,cut=g.pos.length/3
  const b=block(w,theme,role,false)
  for(const s of pair){
    g.box(b.beam,[s*25.323,5.656,z+.329],[28.379,.981,1.217])
    if(!step(role,s))web(w,b.wall,s*36.39,12.273,[
      [3.96,z+.8],[3.99,z+6.13],[4.451,z+6.13],[5.241,z-.436],[4.144,z-.514]])
  }
  const p=finish()
  for(const msg of skins(g,p))issues.add(tag+' overlap '+msg)
  islands(g,p)
  const groups=new Map()
  for(const q of p){
    let r=q
    while(p[r.root]!==r)r=p[r.root]
    if(!groups.has(r))groups.set(r,[])
    groups.get(r).push(q)
  }
  for(const set of groups.values()){
    if(!set.some(q=>q.start<cut))continue
    if(set.some(q=>q.start>=cut||q.low[1]<=.0001)){seats++;continue}
    issues.add(tag+' detached '+set.length+' '+set.slice(0,4).map(ref).join(' '))
  }
  let k=0
  for(let j=0;j<3*added;j+=3){
    const ids=g.idx.slice(j,j+3),[a,u,v]=ids.map(i=>pt(g.pos,i))
    while(k<p.length-1&&p[k].end<=ids[0])k++
    const n=cross(sub(u,a),sub(v,a)),l=Math.hypot(...n)
    if(!(l>1e-12)||ids.some(i=>!(dot(n,pt(g.norm,i))<-.42*l)))
      issues.add(tag+' winding '+ref(p[k])+' '+round(a))
  }
  draws++
  console.log(tag,added,'added triangles',own.length,'assemblies',groups.size,'components')
}

// All mark and letter caps are physically cast at these measured datums.
// Test every cap triangle in the complete hall through columns, light
// fittings, the approach stairs and both ranks of independent counters.
function signs(g,theme,role){
  const z=front(theme),list=[]
  for(const s of pair){
    const stair=step(role,s)
    const porch=stair&&role===2
    list.push([stair?'stair':'emblem',s*(porch?12.396:stair?11.812:14.87),z+(porch?2.337:stair?2.079:2.043),1,3.6,5.503,33.551])
    if(!stair)list.push(['shop',s*36.39,z+5.926,4.6,2.651,3.999,z+11.2])
    if(role===3)for(const x of [14.449,31.117])list.push(['table',s*x,28.58,2.073,.115,.921,31.807])
  }
  const tri=[]
  for(let i=0;i<g.idx.length;i+=3){
    const [a,b,c]=g.idx.slice(i,i+3).map(v=>pt(g.pos,v))
    if(Math.min(a[1],b[1],c[1])>5.56||Math.max(a[2],b[2],c[2])<z+1.99)continue
    const lo=a.map((v,k)=>Math.min(v,b[k],c[k])),hi=a.map((v,k)=>Math.max(v,b[k],c[k]))
    tri.push({a,u:sub(b,a),v:sub(c,a),lo,hi,center:a.map((v,k)=>(v+b[k]+c[k])/3)})
  }
  for(const [label,x,d,w,y0,y1,street] of list){
    const tag=theme+'/'+role+'/'+label+'/'+x
    const targets=tri.filter(q=>Math.abs(q.hi[2]-d)<1e-5&&Math.abs(q.lo[2]-d)<1e-5&&
      Math.abs(q.center[0]-x)<w&&q.center[1]>=y0&&q.center[1]<=y1).map(q=>q.center)
    if(targets.length<2){issues.add(tag+' missing face '+d);continue}
    panels++
    const spread=label==='stair'?4:w
    const blockers=tri.filter(q=>q.hi[2]>d+.00001&&q.lo[2]<street&&q.hi[0]>x-spread&&
      q.lo[0]<x+spread&&q.hi[1]>Math.min(y0,1.374)&&q.lo[1]<Math.max(y1,1.755))
    const before=blocked
    // Include the old approach positions as well as the stair foot.
    const centers=label==='stair'?role===2?[x,-11.812,-14.87]:[x,14.87]:[x]
    for(const u0 of centers)for(const off of [-.786,0,.786])for(const h of [1.374,1.755]){
      const eye=[u0+off,h,street]
      for(const cap of targets){
        const dir=sub(cap,eye)
        rays++
        for(const q of blockers){
          const k=cross(dir,q.v),det=dot(k,q.u)
          if(Math.abs(det)<1e-12)continue
          const f=sub(eye,q.a),u=dot(f,k)/det
          if(u<0||u>1)continue
          const l=cross(f,q.u),v=dot(dir,l)/det
          if(v<0||u+v>1)continue
          const dist=dot(q.v,l)/det
          if(dist<=.000001||dist>.999999)continue
          if(blocked-before<5)issues.add(tag+' hidden '+round(eye)+' to '+round(cap)+' by '+round(q.lo)+'..'+round(q.hi))
          blocked++
          break
        }
      }
    }
    console.log(tag,'caps',targets.length,'blocked',blocked-before)
  }
}

function views(theme){
  const z=front(theme)+3.556
  const out=[]
  for(const [role,s,name,x] of [[0,-1,'nursery',-1.08],[0,1,'press',.38],[1,-1,'charts',-.29],
    [2,1,'porter',-.41],[3,-1,'fish',.326],[3,1,'wheel',-.443]]){
    const u=s*36.39
    out.push([role,name,[u-1.23*s,1.557,z+6.696],[u+x,1.891,z+.116],.906])
  }
  for(const [u,name] of [[-14.449,'bread'],[14.449,'coffee'],[-31.117,'optics'],[31.117,'cloth']])
    out.push([3,name,[u+.831*Math.sign(u),1.511,31.311],[u,1.197,27.879],.836])
  out.push([3,'walk',[-21.96,1.642,35.923],[-28.799,2.495,26.715],.948],
    [3,'souks',[34.598,1.661,34.613],[29.381,1.967,26.471],1.007])
  return out
}

const paths=process.argv.slice(2).filter(x=>x.endsWith('.json'))
for(const theme of themes){
  const tiles=[],poses=views(theme)
  for(let role=0;role<4;role++){
    mounts(theme,role,false)
    mounts(theme,role,true)
    const w=new Works()
    bazaar(w,theme,role,false);bazaar(w,theme,role,true)
    terrace(w,theme,true)
    signs(w.g,theme,role)
    if(sharp)for(const [i,[r,,from,at,angle]] of poses.entries()){
      if(r!==role)continue
      const {pixels,width,height}=picture([{g:w.g}],from,at,angle)
      const input=await sharp(pixels,{raw:{width,height,channels:3}}).resize(W,H).png().toBuffer()
      tiles.push({input,left:(i%3)*(W+gap),top:Math.floor(i/3)*(H+gap)})
    }
  }
  if(sharp){
    const create={width:3*W+2*gap,height:4*H+3*gap,channels:3,background:'#282624'}
    await sharp({create}).composite(tiles).jpeg({quality:94,chromaSubsampling:'4:4:4'}).toFile('arcade-'+theme+'.jpg')
  }
  let saved=false
  for(const file of paths){
    const data=JSON.parse(readFileSync(file,'utf8')),site=data.site??data
    const c=site.capital??data.capital??site,gate=c.gate??[0,0]
    if(gate[6]!==undefined&&['alpine','badlands','ice'][gate[6]]!==theme)continue
    const halls=site.halls??data.halls??c.halls??[]
    const range=h=>Math.hypot(h[0]-gate[0],h[1]-gate[1])
    const choices=[0,1,2,3].map(role=>halls.filter(h=>h[6]===role).sort((a,b)=>range(a)-range(b)))
    console.log(file,theme,'installed hall counts by role',choices.map(q=>q.length),'nearest',choices.map(q=>q[0]?.slice(0,7)))
    if(!halls.length){
      console.log('Camera export requires survey sites.halls. Supply a full sites JSON as an additional argument.')
      continue
    }
    if(saved)continue
    const cameras=[]
    for(const [role,title,from,at,fov] of poses){
      if(!choices[role].length)continue
      const [e,n,y,,a,b]=choices[role][0]
      const place=([u,h,v])=>round([e+u*a+v*b,y+h,n+v*a-u*b])
      const prefix={alpine:'range',ice:'frost',badlands:'copper'}[theme]
      cameras.push({name:prefix+'-arcade-'+title,metric:true,from:place(from),at:place(at),wait:165,fov})
    }
    console.log('cameras',JSON.stringify(cameras))
    writeFileSync('arcade-'+theme+'.json',JSON.stringify(cameras,null,2))
    saved=true
  }
}
console.log({draws,panels,seats,rays,blocked,issues:issues.size})
for(const issue of issues)console.log(issue)
if((!draws||!panels||!rays||blocked||issues.size)&&process.env.STRICT!=='0')process.exitCode=1

// Exterior and interior use one perspective projection. Clip at the eye
// before division, including the floor and ceiling the viewer stands between.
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
