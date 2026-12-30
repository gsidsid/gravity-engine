// Hosted inspection of production models around real driver cameras.
// Inputs are ASL, not the gate or planet frame. Visibility covers buildings
// only, deliberately looking through the vehicle itself and street furniture.
import {readFileSync,writeFileSync} from 'node:fs'
import {Works,library} from '../terrace/load.mjs'
import {capture} from '../terrace/check.mjs'
import {skins} from '../terrace/skins.mjs'
import {islands} from '../infrastructure/contact.mjs'
const {galleryFit}=await library('fitout/gallery.ts')
const {inscription}=await library('../urban/estates/front.ts')
const {clients}=await library('../urban/estates/ledger.ts')
const {stock}=await library('../urban/terminal/profiles.ts')
const {address,building}=await library('../urban/chart.ts')
const {addressModel}=await library('../urban/models.ts')
const {facesOf,roomLights}=await library('../light/rooms.ts')
const {streetPlan}=await library('projectors/plan.ts')
const {sub,add,mul,unit,dot,cross,Y}=await library('../vessel/geometry.ts')
const cameras={
  alpine:[
    ['reefer',[-5057.45403665,362.509376,-955.483957155],[-5063.57857793,361.38386,-959.4182463],1.0172689],
    ['sweeper',[-5192.116378866,337.810784,-1437.349206989],[-5196.778095164,337.14212,-1439.5822564],1.0748612]],
  ice:[
    ['reefer',[-4870.97239865,338.509376,3379.56139124],[-4873.93394508,337.38386,3372.91173864],1.0172689],
    ['sweeper',[-4407.86821213,313.810784,-4983.31262639],[-4403.03879812,313.14212,-4985.15514337],1.0748612]]
}
const themes=(process.env.THEMES??'alpine,ice,badlands').split(',')
const paths=process.argv.slice(2).filter(x=>x.endsWith('.json'))
if(!paths.length)paths.push('seatplan/live.json','seatplan/alternate.json')
const fmt=p=>p.map(t=>+t.toFixed(3))
const point=(p,i)=>p.slice(3*i,3*i+3)
function material(g,i){
  const [u,v]=g.uv.slice(i*2,i*2+2)
  const finish=g.finish[i*2+1]
  if(u>=0&&u<1&&v>=0&&v<1)return 'atlas'+(Math.floor(u*4)+4*Math.floor(v*8))
  if(finish===71&&v>7&&u<-.5)return 'display'+Math.floor(v)
  return 'stock'+finish
}
const counts=object=>Object.fromEntries([...object].sort((a,b)=>b[1]-a[1]).map(([key,n])=>[key,+n.toFixed(2)]))
const plus=(map,key,n)=>map.set(key,(map.get(key)??0)+n)
const inside=(p,a,b)=>Math.max(a,Math.min(p,b))
function survey(theme,id,lot,w){
  const g=w.g, areas=new Map(), upper=new Map()
  let errors=0
  const tags=Float32Array.from(g.uv)
  const {edges,rises,faces}=facesOf(Float32Array.from(g.pos),tags)
  let display=0,shops=0,lamps=0,frameArea=0
  for(let i=0;i<g.pos.length/3;i++){
    if(!material(g,i).startsWith('display'))continue
    const across=edges?.slice(i*4,i*4+3),up=rises?.slice(i*3,i*3+3)
    if(!across||!up||edges[i*4+3]<1){errors++;continue}
    const normal=unit(cross(across,up))
    if(dot(normal,point(g.norm,i))<.99999||Math.abs(up[1]-Math.hypot(...up))>.002||
       Math.abs(across[1])>.002||Math.abs(dot(across,up))>.008)errors++
    frameArea+=Math.hypot(...across)*Math.hypot(...up)/4
    display++
  }
  for(const f of faces){
    if(f.shop)shops++
    for(const l of roomLights(f,11)){
      if(![...l.at,...l.color,...l.normal,l.area].every(Number.isFinite))errors++
      lamps++
    }
  }
  for(let j=0;j<g.idx.length;j+=3){
    const i=g.idx[j]
    if(Math.abs(g.norm[i*3+1])>.09)continue
    const key=material(g,i)
    if(!/^(stock(71|75)|display|atlas(3|11|18|19|27)$)/.test(key))continue
    const a=point(g.pos,i),b=point(g.pos,g.idx[j+1]),c=point(g.pos,g.idx[j+2])
    const area=.5*Math.hypot(...cross(sub(b,a),sub(c,a)))
    plus((a[1]+b[1]+c[1])/3<=10?areas:upper,key,area)
    if(!Number.isFinite(area)||key.startsWith('display')&&
        (material(g,g.idx[j+1])!==key||material(g,g.idx[j+2])!==key))errors++
  }
  let glassArea=0
  for(const a of [areas,upper])for(const [key,area] of a)if(key.startsWith('display'))glassArea+=area
  if(Math.abs(frameArea-glassArea)>.02+.0001*glassArea||display%4)errors++
  console.log(theme,'model',id,'tris',g.idx.length/3,'surveyed',w.faces.length,'shops',shops,'charts',display/4,'lamps',lamps,
    'vertical m² below 10m',JSON.stringify(counts(areas)),'above',JSON.stringify(counts(upper)),
    'lot',JSON.stringify(fmt(lot.slice(0,8))),'flags',errors)
  return errors
}
// Work in the real Rocket School lease with the bare sheet and sill of
// each LOD. Everything above the old sill must trace back to that stock.
// Isolating the insert avoids a false attachment through a neighbouring
// drain, shutter or sign and leaves unrelated geometry out of the proof.
function displays(theme){
  let faults=0
  const lease=clients[29],face=lease.size[1]-2.85
  const start=4.07+.272+13.972+.166,end=lease.size[0]-.6-3.035
  const width=end-start,n=Math.max(2,Math.round(width/4.129))
  const label=p=>p.method+' '+fmt(p.low.map((x,j)=>(x+p.high[j])/2))
  for(const near of [false,true])for(const side of [-1,1]){
    const works=new Works(),g=works.g,record=capture(works),paint=stock[theme]
    const member=(m,x,y,z,w,h,d)=>g.box(m,[x,y,face+z],[w,h,d])
    const x=side*(start+end)/2
    const drawing={...paint,member,lease,face,g:works,works:true,lining:paint.shell,lamp:paint.light,
      hot:theme==='badlands',cold:theme==='ice'}
    if(near){
      member(paint.frame,x,.364,.421,width,.709,.937)
      member(paint.rib,x,.659,.585,width-.048,.236,1.106)
      member(paint.glass,x,2.488,.102,width-.029,3.701,.233)
    }else{
      const pane=(m,y,z,h)=>{
        const a=x-width/2,b=x+width/2
        g.face([[a,y-h/2,z],[a,y+h/2,z],[b,y+h/2,z],[b,y-h/2,z]],m,[0,0,1])
      }
      pane(paint.glass,2.384,face+.162,3.901)
      pane(paint.rib,.445,face+.674,.865)
    }
    const first=record().length,idx=g.idx.length
    galleryFit(drawing,side,start,width,n,near,inscription)
    const all=record(),kit=all.slice(first)
    const bad=new Set()
    if(!kit.length)bad.add('no exhibit')
    for(const p of kit){
      p.method='exhibit '+p.method
      if(p.low[1]<.09||p.high[1]>3.9||p.low[2]<face||p.high[2]>face+1.56||
         Math.abs(p.low[0])<start||Math.abs(p.high[0])>end||Math.abs(p.low[0])>end||Math.abs(p.high[0])<start)
        bad.add('outside '+label(p))
    }
    for(let i=idx;i<g.idx.length;i+=3){
      const ids=g.idx.slice(i,i+3),[a,b,c]=ids.map(j=>point(g.pos,j)),norm=cross(sub(b,a),sub(c,a))
      if(Math.hypot(...norm)<1e-10||ids.some(j=>!(dot(norm,point(g.norm,j))<0)))bad.add('winding '+fmt(a))
    }
    const over=skins(g,all).filter(s=>s.includes('exhibit '))
    const loose=islands(g,all).filter(group=>group.some(p=>p.method.startsWith('exhibit ')))
    faults+=bad.size+over.length+loose.length
    console.log('gallery',theme,near?'close':'middle',side,(g.idx.length-idx)/3,'tri',bad.size,'fit',over.length,'overlaps',loose.length,'loose')
    for(const issue of [...bad,...over].slice(0,20))console.log(issue)
    for(const group of loose.slice(0,16))console.log('joint',group.length,group.slice(0,3).map(label))
  }
  return faults
}
function handover(theme){
  // A room is allowed to acquire the cap thickness on approach; it
  // may not change which light circuit or tenant owns that window.
  const [street,near]=[1,2].map(lod=>{
    const w=new Works()
    addressModel(w,theme,45,0,lod)
    const {faces}=facesOf(Float32Array.from(w.g.pos),Float32Array.from(w.g.uv))
    return faces.filter(f=>f.shop&&f.across[0]>24&&Math.abs(f.corner[2]-26.34)<.14)
      .sort((a,b)=>a.corner[0]-b.corner[0])
  })
  if(street.length!==2||near.length!==2){
    console.log('missing gallery pairs',street.length,near.length)
    return 1
  }
  let faults=0
  for(let i=0;i<2;i++){
    const a=street[i],b=near[i]
    if(a.seed!==b.seed)faults++
    for(const offset of [0,11,73,177,236,344,397]){
      const A=roomLights(a,offset),B=roomLights(b,offset)
      if(A.length!==B.length){faults++;continue}
      for(let j=0;j<A.length;++j){
        if(Math.hypot(...sub(A[j].color,B[j].color))>1e-7||Math.hypot(...sub(A[j].at,B[j].at))>.221)faults++
      }
    }
  }
  console.log('street and close gallery seeds',street.map(f=>f.seed),near.map(f=>f.seed),'mismatches',faults)
  return faults
}
// Clip the camera fan against each signed address before touching its mesh.
function visible(city,[name,from,at,fov]){
  const f=unit(sub(at,from)),r=unit(cross(Y,f)),u=unit(cross(f,r)),scale=Math.tan(fov/2)
  const near=[]
  for(const ward of city.wards){
    if(Math.hypot(ward[0]-from[0],ward[1]-from[2])>Math.hypot(ward[2],ward[3])+180)continue
    for(let i=ward[8];i<ward[8]+ward[9];i++){
      const lot=building(ward,address(city,i))
      const [x,z,a,b,y,h,c,s,model,k]=lot
      if(!h)continue
      const local=([a,b,d])=>[a*c-d*s,b,a*s+d*c]
      const o=local(sub(from,[x,y,z]))
      const d=Math.hypot(o[0]-inside(o[0],-a,a),o[2]-inside(o[2],-b,b))
      if(d>145||Math.abs(o[1]-inside(o[1],-22,h))>100)continue
      const rays=[]
      for(let col=-7;col<=7;col++)for(let row=-3;row<=4;row++){
        const dir=local(add(f,add(mul(r,col*.246*scale),mul(u,row*.237*scale))))
        let lo=0,hi=155
        for(let axis=0;axis<3;axis++){
          const a0=([-a-.2,-22,-b-.2][axis]-o[axis])/(dir[axis]||1e-12)
          const b0=([a+.2,h+.2,b+.2][axis]-o[axis])/(dir[axis]||1e-12)
          lo=Math.max(lo,Math.min(a0,b0));hi=Math.min(hi,Math.max(a0,b0))
        }
        if(lo<hi)rays.push({dir,col,row,key:col+'/'+row})
      }
      if(rays.length)near.push({lot,model,k,o,rays,d,i})
    }
  }
  console.log('shot',name,'candidates',near.length)
  return near.sort((a,b)=>a.d-b.d)
}
function trace(g,item,hits){
  const {o,rays,lot,i:address}=item
  const p=g.pos
  for(let j=0;j<g.idx.length;j+=3){
    const i=g.idx[j]
    const a=point(p,i),h=sub(o,a)
    if(h[0]*g.norm[i*3]+h[1]*g.norm[i*3+1]+h[2]*g.norm[i*3+2]<=0)continue
    const e=sub(point(p,g.idx[j+1]),a),b=sub(point(p,g.idx[j+2]),a)
    const t=cross(h,e),c=dot(b,t)
    for(const {dir,key} of rays){
      const s=cross(dir,b),den=dot(e,s)
      if(Math.abs(den)<1e-8)continue
      const q=c/den
      if(q<.2||q>=(hits.get(key)?.q??155))continue
      const u=dot(h,s)/den,v=dot(dir,t)/den
      if(u<0||v<0||u+v>1)continue
      const rgb=g.tint.slice(4*i,4*i+3).map(x=>Math.round(x*255).toString(16).padStart(2,'0')).join('')
      const id=lot[8]+'.'+lot[9],stock=material(g,i),tag=id+'/'+stock+'/'+rgb
      hits.set(key,{q,tag,address,id,stock,origin:fmt(o),local:fmt(add(o,mul(dir,q))),normal:fmt(point(g.norm,i)),
        a:fmt(a),b:fmt(add(a,e)),c:fmt(add(a,b)),uv:fmt(g.uv.slice(i*2,i*2+2))})
    }
  }
}
function samples(city){
  const c=[]
  for(const ward of city.wards){
    for(let i=ward[8];i<ward[8]+ward[9];i++){
      const [x,z,,b,y,h,u,v,k]=building(ward,address(city,i))
      if(h<13||k<16||c.some(item=>item[0]==='entry'+k))continue
      const world=(a,b,d)=>[x+a*u+d*v,y+b,z-a*v+d*u]
      c.push(['entry'+k,world(-4,2.6,b+11),world(0,4.2,b-1),1.05])
      if(c.length===2)return c
    }
  }
  return c
}

// Offer grade-aware detail shots on every fixture, including the
// alternate terrain where an old camera altitude can be underground.
function closeups(city){
  const shots=[]
  let shop=false,office=false
  for(const ward of city.wards){
    for(let i=ward[8];i<ward[8]+ward[9];i++){
      const [x,z,,b,y,h,u,v,k]=building(ward,address(city,i))
      if(!h)continue
      const world=(a,b,d)=>[x+a*u+d*v,y+b,z-a*v+d*u]
      if(k===45&&!shop){
        shots.push(['glass-market',world(-40.1,1.697,b+4.22),world(-35.1,1.911,b-2.67),.948])
        shots.push(['glass-display',world(-34.8,1.64,b+.63),world(-32.8,1.57,b-2.956),.958])
        shots.push(['glass-arcade',world(-26.95,1.811,b+2.61),world(-33.689,3.26,b-2.88),1.034])
        shots.push(['glass-well',world(-34.14,19.3,b+6.89),world(-29.57,22.97,b-9.12),.873])
        shop=true
      }
      if(k===100&&!office){
        shots.push(['glass-office',world(-2.86,16.36,b+9.325),world(3.26,15.671,b-1.28),.947])
        office=true
      }
      if(shop&&office)return shots
    }
  }
  return shots
}
let flags=0,plans=0
const checked=new Set()
for(const path of paths){
  const data=JSON.parse(readFileSync(path,'utf8'))
  const city=streetPlan(data.capital??data)
  const theme=['alpine','badlands','ice'][city.gate[6]]
  if(!themes.includes(theme))continue
  if(!checked.has(theme)){checked.add(theme);flags+=displays(theme)+handover(theme)}
  const [x,z,y,,c,s]=city.gate
  const gate=([a,b,d])=>fmt([(a-x)*c-(d-z)*s,b-y,(a-x)*s+(d-z)*c])
  const spots=path.includes('alternate')?samples(city):cameras[theme]??samples(city),saved=[]
  for(const [name,from,at,fov] of closeups(city))saved.push([name,gate(from),gate(at),fov])
  console.log('detail cameras',JSON.stringify(saved))
  console.log(path,theme)
  const seen=new Set()
  for(const shot of spots){
    const [name,from,at,fov]=shot
    const near=visible(city,shot)
    saved.push([name,gate(from),gate(at),fov])
    for(const lod of [...(process.env.DETAIL??'210')].map(Number)){
      const hits=new Map()
      for(const item of near){
        const {model,k,lot,d,rays}=item
        if(rays.every(r=>d>Math.hypot(...r.dir)*(hits.get(r.key)?.q??155)+.5))continue
        const w=new Works()
        addressModel(w,theme,model,k,lod)
        const id=[model,k,lod].join('.')
        if(!seen.has(id)){seen.add(id);flags+=survey(theme,id,lot,w)}
        trace(w.g,item,hits)
      }
      const countsByTag=new Map()
      for(const {tag} of hits.values())plus(countsByTag,tag,1)
      console.log(name,'level',lod,'hits',hits.size,JSON.stringify(counts(countsByTag)))
      if(lod!==2)continue
      if(theme==='alpine'&&name==='reefer'&&![...hits.values()].some(h=>h.id==='45.0'&&h.stock==='display7')){
        console.log('Missing commercial glass on live Range reefer')
        flags++
      }
      for(let row=4;row>=-3;--row)console.log(Array.from({length:15},(_,i)=>{
        const h=hits.get((i-7)+'/'+row)
        return h?h.id+':'+h.stock.replace('stock','s').replace('atlas','a').replace('display','d'):'-'
      }).join(' '))
      const examples=new Map()
      for(const h of hits.values())if(h.q<(examples.get(h.tag)?.q??Infinity))examples.set(h.tag,h)
      for(const [tag,h] of examples)if(countsByTag.get(tag)>2||/stock7[15]|atlas|display/.test(tag))console.log(JSON.stringify(h))
    }
  }
  writeFileSync('fitout-'+theme+'-'+plans+'.json',JSON.stringify(saved))
  plans++
}
console.log({plans,flags})
if(!plans||flags&&process.env.STRICT!=='0')process.exitCode=1
