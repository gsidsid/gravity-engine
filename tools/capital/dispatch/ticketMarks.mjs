// Hosted Node 24. Supply seatplan/live.json seatplan/alternate.json.
// Analyse the real inlay geometry. No renderer, browser or simulation.
import {readFileSync} from 'node:fs'
import {stripTypeScriptTypes} from 'node:module'
import {Works,library,root} from '../terrace/load.mjs'
import {capture} from '../terrace/check.mjs'
import {skins} from '../terrace/skins.mjs'
// A separate in-process witness for the lateral strip behind a real
// drain. Only windrow writes can be excluded from signed floor coverage.
// A second draw with that exact call suppressed is checked vertex for
// vertex, including index order, so any deck or lamp change still fails.
import {registerHooks} from 'node:module'
const trim=[]
let retained=true,folded=0,anchors=0
globalThis.__edgeReceipt=(fn,args)=>{
  if(!retained)return
  const t=args[0],start=t.pos.length/3,lo=t.idx.length
  fn(...args)
  trim.push({start,end:t.pos.length/3,lo,hi:t.idx.length})
}
const installed=registerHooks({load(url,ctx,next){
  const f=next(url,ctx)
  if(!url.endsWith('/kerbs/settling.ts'))return f
  const src=Buffer.from(f.source).toString()
  if(!src.includes('export function windrow('))throw Error('missing draw witness')
  return {...f,source:src.replace('export function windrow(','function foldedEdge(')+
    '\nexport function windrow(...args){return globalThis.__edgeReceipt(foldedEdge,args)}\n'}
}})
const load=name=>library('../urban/pavement/'+name+'.ts')
const {palette,across,way,stop}=await load('surface')
const {intersection,carriage,pocket}=await load('sections')
const {avenues}=await load('avenue')
const {paving}=await load('courts')
const {pivot,lane,wheel,leadIn}=await library('kerbs/approachWear.ts')
const {shoes}=await library('kerbs/median.ts')
const {spec,axles,rolling,family}=await library('../urban/fleet/schedule.ts')
const {streetPlan}=await library('projectors/plan.ts')
installed.deregister()
const themes=(process.env.THEMES??'alpine,ice,badlands').split(',')
const failures=new Set()
function fail(name,item){
  if(!failures.has(name)&&failures.size<30)console.log('FAIL',name,JSON.stringify(item))
  failures.add(name)
}
const keys=['alpine','badlands','ice']
const hands=[-1,1],eps=1e-7
const sig=p=>p.map(x=>+x.toFixed(6)).join(',')
const site=readFileSync(new URL('urban/carriageways/plan.ts',root),'utf8')
if(!site.includes('mid - '+pivot)||!site.includes('lane = '+lane))fail('halt or lane changed')
const input=readFileSync(new URL('urban/terraces.ts',root),'utf8')
const rules=input.slice(input.indexOf('const spot='),input.indexOf('export function parapet')).replaceAll('export ','')
const sills=Function(stripTypeScriptTypes(rules)+';return sills')()
let probes=0,draws=0,cars=0,plans=0

// Projected coverage retains the exact deck datum. Of all elevated pieces
// only the original kerb arc and four measured stud pockets are admitted.
function draw(id,theme,make,area,close=false){
  draws++
  const w=new Works(),g=w.g,done=capture(w)
  trim.length=0
  make(w)
  const parts=done(),{pos,norm,idx,tint,finish}=g
  if(!idx.length||![pos,norm,idx,tint,finish,g.uv].every(x=>x.every(Number.isFinite)))fail(id+' buffers')
  const point=i=>pos.slice(i*3,i*3+3)
  const omitted=new Set(),corners=new Set()
  for(const {start,end,lo,hi} of trim){
    if(!close||theme==='ice'||(hi-lo)>(theme==='alpine'?183:129)||end<=start)fail(id+' windrow scope',{theme,start,end,lo,hi})
    for(let i=start;i<end;i++)omitted.add(i)
    for(let i=lo;i<hi;i++){
      corners.add(i)
      if(idx[i]<start||idx[i]>=end)fail(id+' mixed hardware',i)
    }
  }
  if(omitted.size){
    const original=new Works()
    retained=false
    try {make(original)} finally {retained=true}
    const control=original.g
    for(const [name,size] of [['pos',3],['norm',3],['tint',4],['finish',2],['uv',2]]){
      const src=g[name],ref=control[name]
      let n=0
      for(let i=0;i<src.length;i++){
        if(omitted.has(Math.floor(i/size)))continue
        if(src[i]!==ref[n++]){fail(id+' changed '+name,i);break}
      }
      if(n!==ref.length)fail(id+' control length',name)
    }
    const renumber=new Int32Array(pos.length/3)
    let vertex=0,offset=0
    for(let i=0;i<renumber.length;i++)renumber[i]=omitted.has(i)?-1:vertex++
    for(let i=0;i<idx.length;i++){
      if(!corners.has(i)&&renumber[idx[i]]!==control.idx[offset++]){
        fail(id+' changed deck indices',i);break
      }
    }
    if(offset!==control.idx.length)fail(id+' shifted contact count',[offset,control.idx.length])
    // Read the actual support, including signed, recessed surfaces. An
    // eligible anchor has a flat, non-emissive slab and an unbroken heel
    // of full height at the same x. A level crossing never qualifies.
    const spans=[]
    for(let i=0;i<control.idx.length;i+=3){
      const j=control.idx[i]
      const [a,b,c]=control.idx.slice(i,i+3).map(k=>control.pos.slice(k*3,k*3+3))
      if(Math.max(...[a,b,c].map(p=>Math.abs(p[2])))<way)continue
      const u=b[0]-a[0],v=b[2]-a[2],p=c[0]-a[0],r=c[2]-a[2],D=u*r-v*p
      if(D<=1e-12)continue
      spans.push({a,b,c,u,v,p,r,D,m:control.finish[j*2+1]})
    }
    function query(x,z,ok){
      return spans.some(({a,b,c,u,v,p,r,D,m})=>{
        const dx=x-a[0],dz=z-a[2],s=(dx*r-dz*p)/D,t=(dz*u-dx*v)/D
        return s>=-1e-7&&t>=-1e-7&&s+t<=1.0000001&&ok((1-s-t)*a[1]+s*b[1]+t*c[1],m,a,b,c)
      })
    }
    let contacts=0
    for(const i of omitted){
      const [x,y,z]=point(i)
      if(Math.abs(x)<17||Math.abs(z)<way+.13||Math.abs(z)>way+.284||y<0||y>.032||
          ![72,74].includes(finish[2*i+1]))fail(id+' outside heel',[x,y,z])
      if(!query(x,z,(h,m,a,b,c)=>[a,b,c].every(p=>Math.abs(p[1])<eps)&&
          ![70,71,77].includes(m)))fail(id+' no unmarked footing',[x,y,z])
      if(!query(x,Math.sign(z)*(way+.074),h=>h>=(theme==='alpine'?.098:.100)))
        fail(id+' ramp or no kerb',[x,y,z])
      if(y===0)contacts++
    }
    if(contacts<trim.length*3)fail(id+' unseated edge',contacts)
    folded+=trim.length;anchors+=contacts
  }
  const triangles=[],windows=[],seen=new Set(),rims=new Set()
  let total=0,crest=0
  for(let i=0;i<pos.length/3;i++){
    const [x,y,z]=point(i),a=Math.abs(x),b=Math.abs(z)
    if(omitted.has(i)||y===0)continue
    if(y<0&&close&&a>17&&b>=way+.129-eps&&b<=way+.487+eps&&y>=-.005-eps)continue
    if(y<0)fail(id+' below datum',[x,y,z])
    if(a>across+.035&&b>=way-eps&&b<=way+.155+eps&&y<=.112+eps)continue
    const shoe=shoes.find(q=>Math.abs(q-a)<=.247+eps)
    if(!close||!shoe||b>.144+eps||y>.052+eps||finish[2*i+1]===70)fail(id+' raised hardware',[x,y,z])
    crest=Math.max(crest,y)
    rims.add(shoe*Math.sign(x))
    if([64,69].includes(finish[2*i+1]))windows.push(i)
  }
  for(let i=0;i<idx.length;i+=3){
    const ids=idx.slice(i,i+3),v=ids.map(point),[a,b,c]=v
    const projection=(b[0]-a[0])*(c[2]-a[2])-(b[2]-a[2])*(c[0]-a[0])
    // Count vertical cheeks at zero and the soffit with its signed
    // projection. The triangle must still face its supplied 3-D normal.
    const cast=close&&v.every(([x,y,z])=>Math.abs(x)>17&&Math.abs(z)>=way-eps&&
      Math.abs(z)<=way+.487+eps&&y>=-.005-eps&&y<=.112+eps)
    if(cast){
      const [x,y,z]=a,[u,t,r]=b,[m,n,p]=c
      const X=(t-y)*(p-z)-(r-z)*(n-y),Z=(u-x)*(n-y)-(t-y)*(m-x)
      if(ids.some(j=>X*norm[3*j]-projection*norm[3*j+1]+Z*norm[3*j+2]>=-1e-12))
        fail(id+' gully winding',v)
    }else if(projection<=1e-12||ids.some(j=>norm[j*3+1]<=0))fail(id+' winding',v)
    if(!corners.has(i))total+=projection*.5
    const signature=v.map(sig).sort().join('/')
    if(seen.has(signature))fail(id+' repetition',signature)
    seen.add(signature)
    if(v.every(p=>Math.abs(p[2])>way+.003))continue
    const j=ids[0]
    triangles.push({v,m:finish[j*2+1],r:finish[j*2],tone:tint.slice(4*j,4*j+3).reduce((a,b)=>a+b,0)})
  }
  if(Math.abs(area-total)>.00001)fail(id+' area',{area,total})
  const overlap=skins(g,parts)
  if(overlap.length)fail(id+' overlap',overlap.slice(0,8))
  if(close){
    const expected=theme==='ice'?.032:theme==='badlands'?.05:.042
    if(rims.size!==4||Math.abs(crest-expected)>eps)fail(id+' height',{crest,rims:[...rims]})
    // Two passive eyes in each direction. Topmost points on the
    // centre fin and rails must be above the visible facets.
    for(const centre of rims)for(const s of hands)for(const k of hands){
      if(!windows.some(i=>Math.abs(pos[3*i]-centre)<.19&&norm[3*i]*s>.44&&
        pos[3*i+2]*k>.01&&pos[3*i+1]<crest))fail(id+' passive window',{centre,s,k})
    }
    for(const [model,[length,width]] of spec.entries())for(const side of hands){
      const edge=lane-width*.5
      if(edge<=.144||pivot-length/2<=12.285)fail(id+' car envelope',model)
      for(const axle of axles[model])for(const hand of hands){
        const z=side*(lane+hand*rolling[family[model]][1])
        const p=pick((pivot-axle)*side,-z,false)
        if(!p||p.m!==76||p.r>=.71)fail(id+' axle off wear patch',[model,side,axle,z,p])
        cars++
      }
    }
  }
  // Barycentric material at an arbitrary metric offset. Check both
  // traffic hands independently, including the critical side of a stop.
  function pick(x,z,report=true){
    probes++
    for(const t of triangles){
      if(t.v.every((a,i)=>{
        const b=t.v[(i+1)%3]
        return (b[0]-a[0])*(z-a[2])-(b[2]-a[2])*(x-a[0])>=-1e-10
      }))return t
    }
    if(report)fail(id+' uncovered',[x,z])
  }
  console.log(id,{tri:idx.length/3,crest,windows:windows.length,area:+total.toFixed(4),overlap:overlap.length})
  return pick
}

function marks(id,sample,theme,long,near){
  for(const s of hands){
    const get=(x,z)=>sample(x*s,z*s)
    for(const z of [-5.222,-3.197,-1.501,-.316]){
      if(get(12.09,z)?.m!==77||get(12.09,-z)?.m===77)fail(id+' stop side',z)
      for(const x of [11.874,12.304])if(get(x,z)?.m===77)fail(id+' stop width',[x,z])
    }
    if(get(12.04,-3.209)?.tone>=get(12.04,-4.107)?.tone)fail(id+' unabraded stop')
    for(let i=-5;i<=5;i++){
      const x=1.16,z=i*.94+(theme==='ice'?.267*(1-(x-.238)/(across-.238)):0)
      if(get(x,z)?.m!==77||get(x,z+.316)?.m===77)fail(id+' zebra',[s,x,z])
    }
    if(near)for(const side of hands){
      for(const x of [.92,3.18,4.103,5.127]){
        const mid=get(x,side*lane)
        if(mid?.m===76&&mid.r<.71)fail(id+' polished centre',[s,x,side])
        for(const k of hands){
          const q=get(x,side*lane+k*wheel)
          if(!q||q.m===76&&q.r>=.71)fail(id+' missing polish',[x,side,k,q])
        }
      }
    }
    if(!long)continue
    if(get(22.357,-lane)?.m!==77||get(22.357,lane)?.m===77)fail(id+' stencil side')
    for(const sign of hands){
      if(get(15.163,.457*sign)?.m!==77||get(22.201,.133*sign)?.m!==77||
        get(22.201,0)?.m===77||get(22.201,.335*sign)?.m===77)fail(id+' taper',[s,sign])
    }
  }
}
for(const theme of themes){
  const p=palette(theme)
  for(const long of [false,true]){
    const id=theme+'/far/'+long
    const far=draw(id,theme,g=>intersection(g,p,long),4*(long?leadIn:stop)*way)
    marks(id,far,theme,long,false)
  }
  const laneSurface=draw(theme+'/span',theme,g=>carriage(g,p),200*way)
  for(const s of hands)if(laneSurface(5,s*.133)?.m!==77||laneSurface(5,0)?.m===77)
    fail(theme+' road separator',s)
  const rows=[[128,93,0x12,[]],[158,106,0x51,[{x:39.5,z:32.3,u:21,v:23}]],[94,84,0x08,[{x:21,z:26,u:13,v:19.79}]]]
  for(const [u,v,mask,lots] of rows){
    const id=theme+'/paving/'+mask
    const near=draw(id,theme,g=>paving(g,theme,u,v,mask,false,2,lots,11),4*u*v-2*(u/28)*(v/17),true)
    marks(id,near,theme,true,true)
    for(const s of hands){
      const link=(mask>>(s<0?2:0))&3
      const end=u-pocket(link)
      if(link!==2&&near(s*(end-4.992),s*(lane+.42))?.m!==77)fail(id+' missing queue arrow',s)
    }
  }
}
// Gate-frame suggestions, all positions taken from the current plan.
// Prefer a real covered approach for the street views and a different
// open ward with a lift for the queue stencil.
function cameras(city,masks){
  const [gx,gz,gy,,gc,gs,region]=city.gate
  const tag=['range','copper','frost'][region],out=[]
  const cover=new Map()
  for(const road of city.motorways??[])for(let i=1;i<road.length;i++){
    const a=road[i-1],b=road[i]
    for(const id of new Set([a[3]-1,b[3]-1,road[0][3]-1])){
      if(id<0)continue
      if(!cover.has(id))cover.set(id,[])
      cover.get(id).push([a,b])
    }
  }
  let main,queue,day
  for(const [i,w] of city.wards.entries()){
    const [x,z,u,,y,,c,s,,,use]=w
    if(use<4||use>7||u<80)continue
    for(const side of hands){
      const link=(masks[i]>>(side>0?0:2))&3
      const seat=(a,h,b)=>{
        const east=x+side*(c*a+s*b)-gx,south=z+side*(c*b-s*a)-gz
        return [east*gc-south*gs,y+h-gy,east*gs+south*gc].map(v=>+v.toFixed(5))
      }
      const d=Math.hypot(x-gx,z-gz),reach=Math.abs(d-3280)
      let shadow=false
      for(const [a,b] of cover.get(i)??[]){
        const dx=b[0]-a[0],dz=b[2]-a[2],square=dx*dx+dz*dz
        if(square<1)continue
        const p=x+side*c*13.4-a[0],q=z-side*s*13.4-a[2]
        const t=Math.max(0,Math.min(1,(p*dx+q*dz)/square))
        if(Math.min(a[1],b[1])>y+37&&Math.hypot(p-dx*t,q-dz*t)<12)shadow=true
      }
      const entry=reach+(shadow?0:20000)+(link===2?0:560)
      if(!main||main.rank>entry)main={rank:entry,seat,shadow,id:i}
      if(!shadow&&(!day||day.rank>reach))day={rank:reach,seat,id:i}
      if(link!==2&&(!queue||queue.rank>reach))queue={rank:reach,seat,end:u-pocket(link),id:i}
    }
  }
  if(main){
    const p=main.seat
    out.push([tag+'-stop',p(23.814,1.76,-4.796),p(10.158,.12,-1.2),.877])
    out.push([tag+'-median',p(18.981,.509,-.536),p(17.23,.035,-.033),.843])
    out.push([tag+'-zebra',p(-3.134,1.644,8.869),p(.204,.087,-1.006),1.04])
  }
  if(day){
    const p=day.seat
    out.push([tag+'-intersection',p(28.03,29.52,-4.785),p(8.727,.013,.037),.926])
  }
  if(queue){
    const p=queue.seat,u=queue.end
    out.push([tag+'-platen',p(u-16.589,2.375,.774),p(u+.941,.109,2.019),.851])
  }
  console.log('sillWards',{crossing:main?.id,underHighway:main?.shadow,day:day?.id,lift:queue?.id})
  console.log('sillViews',JSON.stringify(out))
}
function inspect(city,theme,path){
  const masks=sills(city)
  let active=0,short=0,closures=0,smallest=Infinity
  let visits=[]
  const draw=avenues({part:k=>k,stand:(...args)=>visits.push(args)},theme,city)
  for(const [i,w] of city.wards.entries()){
    const [x,z,u,,,,c,s,,,use]=w
    if(use<4||use>7)continue
    visits=[]
    draw(i,masks[i],1200)
    const head=visits.some(([k])=>k==='avenue crossing')?leadIn:stop
    const road=visits.filter(([k])=>k==='avenue causeway')
    if(head===stop)short++
    if(road.length!==2)fail(path+' approaches',i)
    for(const [k,a,,b,d,f,width] of road){
      const side=c*d+s*f>0?1:-1
      const at=side*((a-x)*c-(b-z)*s)
      const link=(masks[i]>>(side>0?0:2))&3
      if(link!==2)closures++
      if(Math.abs(at-head)>eps||width<=0||Math.abs(at+width*100+pocket(link)-u)>eps)
        fail(path+' broken join',[i,k,side,at,head,width,u,link])
      smallest=Math.min(smallest,width*100)
    }
    active++
  }
  if(!active)fail(path+' empty city',theme)
  console.log(theme,path,{active,short,closures,smallest})
  if(path.endsWith('live.json'))cameras(city,masks)
}
for(const path of process.argv.slice(2).filter(p=>p.endsWith('.json'))){
  const data=JSON.parse(readFileSync(path,'utf8')),city=streetPlan(data.capital??data)
  const theme=keys[city.gate[6]]
  if(!themes.includes(theme))continue
  inspect(city,theme,path)
  plans++
}
if(themes.some(t=>t==='alpine'||t==='badlands')&&!folded)fail('no installed edge exercised')
console.log({folded,anchors,draws,plans,probes,cars,issues:[...failures]})
if(failures.size&&process.env.STRICT!=='0')process.exitCode=1
