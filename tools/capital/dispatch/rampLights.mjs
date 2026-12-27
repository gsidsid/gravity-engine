// Hosted proof of the live A1 indications, powered lens seats and timing.
import { readFileSync } from 'node:fs'
import { Works,library } from '../terrace/load.mjs'
import { capture } from '../terrace/check.mjs'
import { skins } from '../terrace/skins.mjs'
import { islands } from '../infrastructure/contact.mjs'
const {orbits}=await library('orbits/survey.ts')
const {sections,circulate}=await library('orbits/traffic.ts')
const {route,registration}=await library('../urban/motorways/timetable.ts')
const {interchange}=await library('orbits/interchange.ts')
const {ramps}=await library('../urban/fleet/ramp.ts')
const {controls,animated,pitch,line,stop,caution,clear}=await library('mobility/rampAspects.ts')
const {EMBER}=await library('../light/embers.ts')
const {insert,glow}=await library('mobility/rampLens.ts')
const {wearing}=await library('orbits/steel.ts')
const {apron}=await library('mobility/interlockArt.ts')
const {cross,sub,dot}=await library('../vessel/geometry.ts')
const themes=(process.env.THEMES??'alpine,badlands,ice').split(',')
const detail=process.env.DETAIL??'012'
const point=(a,i)=>a.slice(i*3,i*3+3)
const fmt=a=>a.map(v=>+v.toFixed(4)).join(',')
const near={visible:()=>true}
function fit(theme,gate,route,lamps,level,errors){
  const w=new Works(),g=w.g,done=capture(w)
  animated.add(gate)
  apron(w,theme,level,gate)
  // The belt connects the two separate arms at an inner crossing.
  const belt=route.spans.filter(({a})=>{
    const delta=Math.abs(a.station-gate.station)
    return Math.min(delta,route.length-delta)<a.length+44
  })
  function mount(name,draw,u,v,x,y,z){
    const before=done().length
    draw()
    for(const p of done().slice(before)){
      p.low=[Infinity,Infinity,Infinity];p.high=p.low.map(x=>-x)
      p.method=name+' '+p.method
      for(let i=p.start*3;i<p.end*3;i+=3){
        for(const a of [g.pos,g.norm]){
          const h=a[i],k=a[i+2]
          a[i]=h*v+k*u;a[i+2]=k*v-h*u
        }
        g.pos[i]+=x;g.pos[i+1]+=y;g.pos[i+2]+=z
        for(let k=0;k<3;k++){
          p.low[k]=Math.min(p.low[k],g.pos[i+k])
          p.high[k]=Math.max(p.high[k],g.pos[i+k])
        }
      }
    }
  }
  mount('belt',()=>wearing(w,theme,belt,[gate.x,gate.y,gate.z],level),gate.dz,gate.dx,0,0,0)
  const start=done().length,tri=g.idx.length
  for(const {heads} of lamps)for(const {base,u,v,arrow} of heads){
    for(let color=0;color<3;color++){
      mount('lens',()=>insert(w,color,color===clear?arrow:0),
        u,v,base[0],base[1]+line+(1-color)*pitch,base[2])
    }
  }
  animated.delete(gate)
  const parts=done(),bad=skins(g,parts).filter(p=>p.includes('lens'))
  for(const b of bad)errors.add('overlap '+b)
  const raise=(v,i)=>i%3===1?v+16:v
  const groups=islands({pos:g.pos.map(raise),idx:g.idx},parts.map((p,i)=>({
    ...p,i,low:p.low.map(raise),high:p.high.map(raise)
  })))
  for(const set of groups)if(set.some(p=>p.i>=start))errors.add('loose '+fmt(set[0].low))
  for(let i=tri;i<g.idx.length;i+=3){
    const ids=g.idx.slice(i,i+3),[a,b,c]=ids.map(k=>point(g.pos,k))
    const n=cross(sub(b,a),sub(c,a))
    if(ids.some(j=>dot(n,point(g.norm,j))>=0))errors.add('winding '+fmt(a))
  }
  return (g.idx.length-tri)/3
}

let draws=0,failures=0
for(const file of process.argv.slice(2).filter(s=>s.endsWith('.json'))){
  const data=JSON.parse(readFileSync(file,'utf8')),city=data.capital??data
  const theme=['alpine','badlands','ice'][city.gate[6]]
  if(!themes.includes(theme))continue
  const loops=orbits(city).loops,chunks=sections(loops)
  const links=interchange(city.motorways.map(r=>route(city,r)),chunks,registration)
  const service=ramps(city,chunks,links)
  if(!service)throw Error('no gate plan '+file)
  const errors=new Set(),units=controls(service),seen=[new Set(),new Set()]
  let phases=0,tri=0,nodes=0,minimum=Infinity
  if(units.length!==3)errors.add('missing mast')
  for(const {belt:{gate}} of service.belts)for(const d of detail)
    tri+=fit(theme,gate,loops[gate.loop],units.filter(u=>u.gate===gate),+d,errors)
  for(const u of units){
    const {gate,arm}=u
    for(const h of u.heads){
      if(Math.abs(Math.hypot(h.dx,h.dz)-1)>1e-6)errors.add('unscaled axis')
      if(h.arrow!==0&&h.arrow!==-Math.sign(gate.tz)*arm.s)errors.add('wrong arrow')
      for(let color=0;color<3;color++){
        const data=new Float32Array(2*EMBER)
        glow(data,EMBER,h,color)
        const [x,y,z,p,r,g,b,size,u,v,w,beat]=data.slice(EMBER)
        const side=(x-h.x)*h.dz-(z-h.z)*h.dx,depth=(x-h.x)*h.dx+(z-h.z)*h.dz
        if(Math.abs(side)>.01||depth<.797||depth>.89||
          Math.abs(y-h.y-(1-color)*pitch)>.001)errors.add('lamp seat')
        if(!(p>250&&p<540&&size>.23&&size<.31&&u*h.dx+w*h.dz>.99&&v<0&&beat===0)||
          Math.abs(.2126*r+.7152*g+.0722*b-1)>1e-5||
          !(color===clear?g>b&&b>r:color===stop?r>g*10:r>g&&g>b*10))errors.add('night optics')
      }
    }
    const key=[gate.loop,arm.s].join('/')
    for(let j=-18;j<=18;j++)for(const a of u.approaches){
      const change=a.shifts(j),slip=a.path.enter?change.start:change.finish
      const crossing=a.crossing+service.period*j+slip
      const [front,belt]=u.at(crossing)
      if(a.path.enter&&front!==clear)errors.add('red crossing '+key)
      if(belt!==stop||u.at(crossing-2.73)[1]!==caution)errors.add('missing flank protection '+key)
      if(a.path.enter){
        const first=a.phase+a.path.joint+service.period*j
        for(let time=first;time<crossing;time+=.089){
          const p=a.path.sample(time-first,slip,0)
          const x=(p.x-gate.x)*gate.dx+(p.z-gate.z)*gate.dz
          if(Math.abs(x-a.bar)<2.97&&u.at(time)[0]!==clear)errors.add('stop line violation '+key)
        }
      }
      const spot=a.path.pose(a.path.transfer.at,0,0)
      for(let i=-4;i<=4;i++){
        const time=crossing+.4*i,cars=[]
        circulate(service.through,near,time,spot,cars,links)
        for(const {p} of cars){
          const d=Math.hypot(p.x-spot.x,p.z-spot.z,p.y-spot.y)
          minimum=Math.min(minimum,d)
          if(d<4.3)errors.add('occupied lane '+key+' '+d)
        }
        nodes++
      }
      for(let i=-23;i<=23;i++){
        const time=crossing+.413*i
        const aspect=u.at(time)
        for(let k=0;k<2;k++)seen[k].add(aspect[k])
        phases++
      }
    }
  }
  if(seen.some(c=>c.size!==3))errors.add('missing indication')
  console.log(file,theme,'heads',units.length*2,'tri',tri,'phases',phases,'checks',nodes,'closest',minimum,'issues',errors.size)
  for(const item of [...errors].slice(0,20))console.log(file,item)
  draws++
  if(errors.size)failures++
}
console.log({draws,failures})
if(!draws||failures&&process.env.STRICT!=='0')process.exitCode=1
