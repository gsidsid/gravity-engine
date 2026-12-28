// Hosted Node 24. Build full R2 stations from their production emitters,
// including the stretched and mirrored chord sections. Compare against
// the public routing graph and the two real train dwell poses.
import { readFileSync } from 'node:fs'
import { Works, library } from '../terrace/load.mjs'
import { capture } from '../terrace/check.mjs'
import { skins } from '../terrace/skins.mjs'
const { lines, pointOn }=await library('mobility/lines.ts')
const { r2Ride, coachCentres, doorway, platform }=await library('mobility/r2.ts')
const { r2Platform,galleryCentre }=await library('mobility/r2Art.ts')
const { regionalBoxes,sections }=await library('mobility/survey.ts')
const { capitalBoxes }=await library('../urban/chart.ts')
const { bay }=await library('interline/bay.ts')
const { interline }=await library('interline/index.ts')
const { stationFrame }=await library('harbours/expressway.ts')
const { timetable,cab,saloon }=await library('../urban/fleet/servicePath.ts')
const { railStock }=await library('../urban/fleet/serviceStock.ts')
const { doorDemand }=await library('rail/expressDoors.ts')
const { sub,cross,dot }=await library('../vessel/geometry.ts')
const eps=1e-6,labels=['alpine','badlands','ice']
const themes=process.env.THEMES?.split(',')??labels
const fmt=p=>p.map(t=>+t.toFixed(5)).join(',')
const vertex=(p,i)=>p.slice(3*i,3*i+3)
const dist=(a,b)=>Math.hypot(...sub(a,b))
const totals={plans:0,links:0,observed:0,rides:0,coaches:0,doors:0,locks:0,walks:0,seats:0,draws:0}
const problems=new Set()
let context='fixture',step=0,drift=0,plank=0
function fail(...detail){
  const issue=context+' '+detail.join(' ')
  if(problems.size<65&&!problems.has(issue))console.log(issue)
  problems.add(issue)
}

function stock(theme,lod){
  context=theme+'/body/'+lod
  for(const model of [cab,saloon]){
    const w=new Works()
    railStock(w,theme,lod,model)
    for(const s of [-1,1])for(const k of [-1,1]){
      let lip=0,y=0,lo=Infinity,hi=-Infinity
      for(let i=0;i<w.g.pos.length;i+=3){
        const x=w.g.pos[i+2]-k*doorway,b=w.g.pos[i+1],z=-s*w.g.pos[i]
        if(Math.abs(x)>1.115||b>1.35+eps||b<1.25||z<2.603)continue
        lip=Math.max(lip,z);y=Math.max(y,b)
        lo=Math.min(lo,x);hi=Math.max(hi,x)
      }
      if(Math.abs(lip-2.7225)>eps||Math.abs(y-1.35)>eps||lo>-.98||hi<.98)
        fail('sill',model,s,k,fmt([lip,y,lo,hi]))
      totals.seats++
    }
  }
}

function route(city,line,i){
  const plan=timetable(line,i),L=line.length
  if(plan.trains.length!==2)fail('trains',plan.trains.length)
  // The piers and structural box survey must leave a continuous
  // passage along the inside of each coach, even away from the station.
  const walls=Array.from(regionalBoxes(city),row=>row.box).filter(([x,z,u,v])=>
    Math.abs((z-line.z)*line.dx-(x-line.x)*line.dz)<u+v+16)
  for(const back of [false,true]){
    const legs=r2Ride(line,back),r=legs.findIndex(q=>q.mode==='regional')
    if(legs.length!==13||r!==6){fail('legs',legs.length,r);continue}
    for(const [j,leg] of legs.entries()){
      if(leg.line||leg.stops||!(leg.seconds>0&&leg.metres>0&&Number.isFinite(leg.seconds)))fail('time',j)
      if(j&&dist(leg.path[0],legs[j-1].path.at(-1))>eps)fail('broken join',j)
      const [a,b]=leg.path
      if(leg.mode==='lift'&&Math.hypot(a[0]-b[0],a[2]-b[2])>eps)fail('not plumb',j)
    }
    const s=back?-1:1,train=plan.trains.find(q=>q.s===s)
    if(!train){fail('lane',s);continue}
    const {path,seconds}=legs[r]
    if(Math.abs(train.duration-train.wait-seconds)>eps)fail('running time',seconds,train.duration-train.wait)
    for(let j=1;j<path.length;j++){
      const a=path[j-1],b=path[j]
      for(const [x,z,u,v,base,h,c,t] of walls){
        if(base+h<=Math.min(a[1],b[1])+eps||base>=Math.max(a[1],b[1])+3.8)continue
        let enter=0,exit=1
        const clip=(lo,hi,p,q)=>{
          if(Math.abs(p-q)<eps)return p>lo&&p<hi
          const m=(lo-p)/(q-p),n=(hi-p)/(q-p)
          enter=Math.max(enter,Math.min(m,n));exit=Math.min(exit,Math.max(m,n))
          return exit>enter+eps
        }
        const along=p=>(p[0]-x)*c-(p[2]-z)*t
        const across=p=>(p[0]-x)*t+(p[2]-z)*c
        if(clip(-u-.68,u+.68,along(a),along(b))&&clip(-v-.68,v+.68,across(a),across(b))&&
           clip(base-3.8,base+h,a[1],b[1]))fail('rider contact',s,j,fmt([x,z,u,v,base,h]))
      }
    }
    for(const arrival of [false,true]){
      const end=Number(arrival!==back),t=train.offset+train.duration*end
      if(doorDemand(train,t,false)!==s)fail('wrong door flank',s,end)
      const cars=[]
      train.sample(t,-40,L+40,p=>cars.push(p))
      if(cars.length!==4){fail('split train');continue}
      for(const p of cars){
        const a=end?L-p.x:p.x,seat=coachCentres[end?3-p.number:p.number]
        const error=Math.max(Math.abs(p.slope),Math.abs(a-seat),Math.abs(p.y-pointOn(line,L*end)[1]+14))
        if(error>eps)fail('seat',s,end,p.number,error)
        step=Math.max(step,error)
        totals.coaches++
      }
      const car=cars[back?3:0],q=pointOn(line,car.x+s*doorway,car.z)
      q[1]=car.y+1.39
      const door=path[arrival?path.length-1:0]
      if(dist(q,door)>eps)fail('changed carriage',s,end,fmt(q),fmt(door))
      drift=Math.max(drift,dist(q,door))
      const climb=legs[arrival?r+1:r-1].path
      const a=climb[arrival?3:1],b=climb[arrival?4:0]
      if(Math.abs(dist(a,b)-.0875)>eps)fail('foot gap',s,end,fmt(a),fmt(b))
      const edge=climb[arrival?4:0]
      for(const [j,z] of [10.81,10.7225,10.685,10.301,8].entries()){
        const p=climb[arrival?4-j:j]
        const sill=pointOn(line,car.x+s*doorway,s*z)
        sill[1]=car.y+(j<3?1.35:1.39)
        if(dist(p,sill)>eps)fail('vestibule',s,end,j,fmt(edge),fmt(p),fmt(sill))
      }
      const lobby=pointOn(line,end?L-20.95:20.95,s*21.17)
      lobby[1]=line.level[end]+.034
      if(dist(lobby,arrival?legs.at(-1).path.at(-1):legs[0].path[0])>eps)fail('grade',s,end)
    }
    totals.rides++
  }
}

function clip(poly,k,plane,sign){
  if(!poly.length)return []
  const out=[]
  let a=poly.at(-1),prev=(a[k]-plane)*sign
  for(const b of poly){
    const d=(b[k]-plane)*sign
    if(d*prev<0)out.push(a.map((v,i)=>v+(b[i]-v)*prev/(prev-d)))
    if(d>=0)out.push(b)
    a=b;prev=d
  }
  return out
}
function rectangle(p,q){
  for(const k of [0,2]){
    p=clip(p,k,q.a[k],1)
    p=clip(p,k,q.b[k],-1)
  }
  return p
}
function area(p){
  let n=0
  for(let j=2;j<p.length;j++)
    n+=Math.abs((p[j-1][0]-p[0][0])*(p[j][2]-p[0][2])-(p[j-1][2]-p[0][2])*(p[j][0]-p[0][0]))
  return n*.5
}

function corridor(s,name,l,r,u,v,h,ceiling,track=false){
  return {name:s+' '+name,a:[l,h,s>0?u:-v],b:[r,ceiling,s>0?v:-u],
    track,deck:0,patch:0,crown:h+(track?.0001:.054)}
}
function station(city,line,end,live){
  const s=end?-1:1,[x,y,z]=pointOn(line,line.length*end),dx=s*line.dx,dz=s*line.dz
  const depth=y-line.level[end],grade=-depth+platform.rise
  const q=[],doors=[]
  for(const hand of [-1,1]){
    const add=(...p)=>q.push(corridor(hand,...p))
    const level=-12.65
    add('run',-5.68,85,5.25,10.75,-14,-7.9,true)
    add('aisle',-1.15,84.41,11.531,12.891,level,level+3.8)
    add('vestibule',2.138,20.95,20.49,21.85,grade,grade+3.41)
    for(const a of platform.lifts){
      add('lift '+a,a-.68,a+.68,12.21,16.35,level,level+3.42)
      add('lower '+a,a-.68,a+.68,20.398,21.17,grade,grade+3.21)
    }
    for(const c of coachCentres)for(const k of [-1,1]){
      const a=c+doorway*k
      add('door '+a,a-1.02,a+1.02,10.81,12.211,level,level+3.13)
      doors.push([a,hand])
    }
  }
  const window={x:x+34*dx,z:z+34*dz,radius:78,exact:true}
  const world=live?capitalBoxes(city,false,window):regionalBoxes(city,window)
  for(const {box:[a,b,u,v,h,r,c,t]} of world){
    const mx=dx*(a-x)+dz*(b-z),mz=dx*(b-z)-dz*(a-x)
    const axis=dx*c-dz*t,side=-dz*c-dx*t
    const w=Math.abs(axis)*u+Math.abs(side)*v,d=Math.abs(side)*u+Math.abs(axis)*v
    for(const o of q){
      const {a:l,b:f}=o
      if(mx+w<=l[0]+eps||mx-w>=f[0]-eps||mz+d<=l[2]+eps||mz-d>=f[2]-eps)continue
      const foot=h+r-y
      if(foot>=l[1]-eps&&foot<=o.crown+eps&&Math.abs(side)<eps&&!o.track){
        const breadth=Math.min(mx+w,f[0])-Math.max(mx-w,l[0])
        const length=Math.min(mz+d,f[2])-Math.max(mz-d,l[2])
        o.patch+=breadth*length
      }
      if(foot<=o.crown+eps||h-y>=f[1]-eps)continue
      const ow=(f[0]-l[0])*.5,od=(f[2]-l[2])*.5
      const p=mx-l[0]-ow,j=mz-l[2]-od
      if(Math.abs(p*axis+j*side)<u+ow*Math.abs(axis)+od*Math.abs(side)-eps&&
        Math.abs(-p*side+j*axis)<v+ow*Math.abs(side)+od*Math.abs(axis)-eps)
        fail('survey contact',o.name,fmt([mx,mz,u,v,h-y,foot]))
    }
  }
  for(const o of q)if(!o.track&&Math.abs(o.patch-areaOf(o))>eps)fail('survey floor',o.name,o.patch-areaOf(o))
  const chords=[]
  for(const p of sections(line)){
    const x0=dx*(p.x-x)+dz*(p.z-z)
    if(x0-p.length/2>=85-eps)continue
    if(Math.abs(p.y-y)>eps||Math.abs(p.rise)>eps)fail('grade into gallery',p.y-y,p.rise)
    chords.push({x:x0,length:p.length})
  }
  return {q,doors,depth,chords,grade}
}
function areaOf(o){
  return (o.b[0]-o.a[0])*(o.b[2]-o.a[2])
}

function draw({q,doors,depth,chords,grade},theme,lod,inspect){
  const w=new Works(),g=w.g,finish=capture(w)
  function append(name,fn){
    const i=finish().length
    fn()
    const parts=finish().slice(i)
    for(const p of parts)p.method=name+' '+p.method
    return parts
  }
  append('bay',()=>bay(w,theme,lod,2,depth))
  const ext=append('platform',()=>r2Platform(stationFrame(w,galleryCentre,0,0),theme,lod))
  for(const p of ext){
    if(p.low[0]<21-eps||p.high[0]>85+eps||p.low[1]<-14.56||p.high[1]>-6.39||
      Math.min(Math.abs(p.low[2]),Math.abs(p.high[2]))<10.81-eps||
      Math.max(Math.abs(p.low[2]),Math.abs(p.high[2]))>13.612+eps)
      fail('extension bounds',p.method,fmt(p.low),fmt(p.high))
  }
  for(const chord of chords){
    const start=g.pos.length
    const parts=append('gallery',()=>interline(w,theme,lod,2))
    const place=a=>chord.x+a*chord.length/64
    for(let i=start;i<g.pos.length;i+=3){
      g.pos[i]=place(g.pos[i])
      const x=g.norm[i]*64/chord.length,y=g.norm[i+1],z=g.norm[i+2]
      const scale=1/Math.hypot(x,y,z)
      g.norm[i]=x*scale;g.norm[i+1]=y*scale;g.norm[i+2]=z*scale
    }
    for(const p of parts){
      p.low[0]=place(p.low[0]);p.high[0]=place(p.high[0])
    }
  }
  const parts=finish(),{pos,idx,norm}=g
  if(inspect)for(const issue of skins(g,parts))fail('overlap',issue)
  for(const p of parts)p.routes=q.filter(o=>o.a.every((v,i)=>p.high[i]>=v-eps&&p.low[i]<=o.b[i]+eps))
  for(const o of q)o.deck=0
  for(let i=0,k=0;i<idx.length;i+=3){
    while(k+1<parts.length&&idx[i]>=parts[k].end)k++
    const p=parts[k],ids=idx.slice(i,i+3)
    const verts=ids.map(j=>vertex(pos,j)),[a,b,c]=verts
    const n=cross(sub(b,a),sub(c,a))
    if(!(dot(n,n)>1e-21)||ids.some(j=>!(dot(n,vertex(norm,j))<0)))fail('winding',p.method,fmt(a))
    for(const o of p.routes){
      const flat=!o.track&&n[1]<-eps&&verts.every(v=>Math.abs(v[1]-o.a[1])<eps)
      if(flat){
        o.deck+=area(rectangle(verts,o))
        continue
      }
      if(verts.every(v=>v[1]<=o.crown+eps)||verts.every(v=>v[1]>=o.b[1]-eps))continue
      const shape=rectangle(clip(clip(verts,1,o.crown+eps,1),1,o.b[1]-eps,-1),o)
      if(shape.length)fail('mesh contact',o.name,p.method,fmt(p.low),fmt(shape[0]))
    }
  }
  for(const o of q)if(!o.track){
    const missing=Math.abs(o.deck-areaOf(o))
    if(missing>eps)fail('deck area',o.name,o.deck,areaOf(o))
    plank=Math.max(plank,missing)
    totals.walks++
  }
  const hit=(x,y,z)=>parts.some(p=>p.low[0]<=x&&p.high[0]>=x&&p.low[1]<=y&&
    p.high[1]>=y&&p.low[2]<=z&&p.high[2]>=z)
  for(const [x,s] of doors){
    if(!hit(x,-12.625,s*11.511))fail('missing boarding pad',x,s)
    totals.doors++
  }
  for(const s of [-1,1])for(const x of platform.lifts){
    if(!hit(x+.7,grade+1.37,s*20.083)||!hit(x+.7,-11.24,s*17.363))fail('lift jamb',x,s)
    totals.locks+=2
  }
  totals.draws++
}

function test(city,file,theme,live){
  totals.plans++
  let links=0
  for(const [i,line] of lines(city).entries())if(line.mode===2){
    const label=theme+'/'+file+'/'+i
    context=label
    route(city,line,i)
    for(const end of [0,1]){
      context=label+'/'+end
      const seat=station(city,line,end,live)
      for(let lod=0;lod<3;lod++){
        context=label+'/'+end+'/'+lod
        draw(seat,theme,lod,!live||lod===2)
      }
    }
    totals.links++
    if(live)totals.observed++
    links++
  }
  console.log(theme,file,links,'R2 links')
}
for(const theme of themes){
  for(let lod=0;lod<3;lod++)stock(theme,lod)
  // Frost does not currently lease any dual road/rail links. Keep one
  // rotated, asymmetric pair to exercise its own gallery on every run.
  const wards=[[0,0,200,200,19,0,1,0],[1320,1760,200,200,41,0,1,0]]
  const profile=Array.from({length:21},(_,i)=>[166+3*Math.max(0,Math.min(16,i-2)),11,i===9?1:0])
  test({wards,trunks:[[0,1,2,4,profile]]},'fixture',theme,false)
}
for(const file of process.argv.slice(2)){
  const data=JSON.parse(readFileSync(file,'utf8'))
  const city=data.capital??data.site?.capital??data
  const theme=labels[city.gate[6]]
  if(themes.includes(theme))test(city,file,theme,true)
}
console.log('counts',JSON.stringify(totals))
console.log('max car, door, floor area error',fmt([step,drift,plank]),'faults',problems.size)
if(!totals.draws||problems.size&&process.env.STRICT!=='0')process.exitCode=1
