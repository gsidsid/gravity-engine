// Hosted Node 24. Use alongside fleetcheck.mjs (mesh/contact/overlap).
// Measure the emitted wing edges, full spin and steering sweep, and the
// visible depth of both impact structures on all six active road bodies.
import { Works, library } from '../terrace/load.mjs'

const { fleet, spec } = await library('../urban/fleet.ts')
const { vehicle } = await library('../urban/fleet/schedule.ts')
const { steerLock } = await library('../motorpool/chassis.ts')
const { gauge, frame } = await library('mobility/heavy/chassis.ts')
const { monocoque } = await library('mobility/motor/monocoque.ts')
const { chariotFrame } = await library('mobility/motor/chariot.ts')
const { tramFrame } = await library('mobility/motor/tram.ts')
const { estateFrame } = await library('mobility/motor/estate.ts')
const drawings = {0:chariotFrame,3:tramFrame,4:estateFrame}
const themes = (process.env.THEMES || 'alpine,ice,badlands').split(',')
const ids = process.argv.length > 2 ? process.argv.slice(2).map(Number) : spec.map((_, i) => i)
const mm = n => Math.round(1000*n)
const near = (a,b) => Math.abs(a-b)<1e-6
let count = 0, flagged = 0

// Orthographic sight lines from each end. A complex instrument module
// entirely behind a flat end cap must not count towards visible relief.
function sight(g, s, b) {
  const shell=drawings[b.model], seat=shell?.ribs.at(s<0?0:-1)
  const y0=seat?.[1]??b.sill+(b.model===1?.081:.083)
  const crown=seat?.[6]??b.belt-.032
  const extent=seat ? b.nose-Math.abs(seat[0])+.003 : .346
  // Sample exactly the projected transverse contour. A polygonal end
  // narrows above the lamps and below the wear rail. The inboard limit
  // is the actual cap station, not the old body's 163 mm lamp tray.
  function width(height) {
    if(!seat)return (b.model===1?.936:1.033)-.004
    const [,heel,x,ridge,h,rail,top,carve]=seat
    const bevel=b.model===3?.037:.021
    const edge=[[heel,x-.043],[heel+.034,x],[b.r,x],
      [b.r+(h-b.r)*.177,x+(ridge-x)*.177-carve*.52],
      [b.r+(h-b.r)*.535,x+(ridge-x)*.535-carve],
      [h,ridge],[h+bevel,ridge-bevel],[top,rail]]
    const j=edge.findIndex(([v])=>v>=height)
    const [u,a]=edge[j-1],[v,d]=edge[j]
    return a+(d-a)*(height-u)/(v-u)-.004
  }
  const {pos:p, norm:n, idx}=g
  const cols=61, rows=25, lo=y0+.004, h=crown-.004-lo
  const half=Array.from({length:rows},(_,j)=>width(lo+(j+.5)*h/rows))
  const x=(i,j)=>(p[i]/half[j]+1)*cols/2-.5, y=i=>(p[i+1]-lo)*rows/h-.5
  const depth=new Float64Array(cols*rows).fill(Infinity)
  for(let k=0;k<idx.length;k+=3) {
    const a=idx[k]*3, c=idx[k+1]*3, d=idx[k+2]*3
    if((n[a+2]+n[c+2]+n[d+2])*s<.001)continue
    const az=b.nose-s*p[a+2], cz=b.nose-s*p[c+2], dz=b.nose-s*p[d+2]
    if(Math.min(az,cz,dz)>extent)continue
    const ay=y(a), cy=y(c), dy=y(d)
    const top=Math.min(rows-1,Math.max(ay,cy,dy)+1e-8)
    for(let j=Math.max(0,Math.ceil(Math.min(ay,cy,dy)-1e-8));j<=top;j++) {
      const ax=x(a,j), cx=x(c,j), dx=x(d,j)
      const den=(cy-dy)*(ax-dx)+(dx-cx)*(ay-dy)
      if(Math.abs(den)<1e-9)continue
      const right=Math.min(cols-1,Math.max(ax,cx,dx)+1e-8)
      const left=Math.max(0,Math.ceil(Math.min(ax,cx,dx)-1e-8))
      for(let i=left;i<=right;i++) {
        const u=((cy-dy)*(i-dx)+(dx-cx)*(j-dy))/den
        const v=((dy-ay)*(i-dx)+(ax-dx)*(j-dy))/den
        if(Math.min(u,v,1-u-v)<-1e-8)continue
        const q=j*cols+i
        const d0=az*u+cz*v+dz*(1-u-v)
        if(d0<=extent)depth[q]=Math.min(depth[q],d0)
      }
    }
  }
  const planes=new Map()
  for(const d of depth){
    const layer=mm(d)
    planes.set(layer,(planes.get(layer)??0)+1)
  }
  depth.sort()
  const relief=mm(depth[Math.floor(.95*depth.length)]-depth[Math.floor(.05*depth.length)])
  const flat=Math.round(100*Math.max(...planes.values())/depth.length)
  return {relief, flat, holes:planes.get(Infinity)??0}
}

for (const site of themes) for (const level of (process.env.DETAIL || '012')) {
  const signatures = new Map()
  for (const id of ids) {
    const lod = Number(level)
    const key = [site,id,lod].join('/')
    const work = new Works(), shell = new Works()
    const b = vehicle(shell, site, id, lod)
    const { r, track, halfTyre, half, nose, belt, sill, axles } = b
    const shape=drawings[id]
    const { wall }=gauge(b)
    const arch=shape?.arch??gauge(b).arch
    if(shape)monocoque(b,shape)
    else frame(b)
    fleet(work,site,id,lod)
    const p=work.g.pos, side=shell.g.pos
    const flags = new Set()
    let minGap=Infinity, minRail=Infinity, minFloor=Infinity, maxLip=0
    for(let j=1;j<side.length;j+=3) minFloor=Math.min(minFloor,side[j])
    if(minFloor<sill-.016) flags.add('belly or sill below normal clearance')
    for(const s of [-1,1]) for(const axle of axles) {
      const tag=s+'/'+axle
      const groups=work.uniforms.filter(([i,,v,u])=>s*p[i*3]>0 && near(v,-32-axle) && near(u,r*.25))
      if(groups.length!==1) {flags.add('wheel group '+tag);continue}
      const [first,end]=groups[0]
      let radius=0, inner=Infinity, outer=-Infinity
      for(let i=first;i<end;i++) {
        const dx=Math.abs(s*p[i*3]-track)
        const rho=Math.hypot(p[i*3+1]-r,p[i*3+2]-axle)
        const a=Math.min(steerLock, Math.atan2(rho,dx))
        const reach=dx*Math.cos(a)+rho*Math.sin(a)
        inner=Math.min(inner,track-reach)
        outer=Math.max(outer,track+reach)
        // A point's enclosing sphere is a conservative bound for the
        // radius in the wing plane at every possible wheel orientation.
        radius=Math.max(radius,Math.hypot(rho,dx))
      }
      if(outer>half+.0001 || inner<=wall+.01)flags.add('steering rail '+tag)
      minRail=Math.min(minRail,inner-wall,half-outer)
      const angles=new Set()
      let calf=0
      for(let i=0;i<p.length;i+=3) {
        const x=s*p[i], dy=p[i+1]-r, dz=p[i+2]-axle
        if(near(x,wall) && dy>=-1e-6 && near(Math.hypot(dy,dz),arch))
          angles.add(Math.atan2(Math.max(dy,0),-dz))
        if(x>track+halfTyre && near(Math.abs(dz),arch) && near(dy,0))
          calf=Math.max(calf,x-track-halfTyre)
      }
      const arc=[...angles].sort((a,b)=>a-b)
      if(arc.length<[11,17,33][lod] || !near(arc[0],0) || !near(arc.at(-1),Math.PI))
        flags.add('incomplete arch '+tag+' '+arc.length)
      for(let j=1;j<arc.length;j++)
        minGap=Math.min(minGap,arch*Math.cos((arc[j]-arc[j-1])/2)-radius)
      maxLip=Math.max(maxLip,calf)
      if(calf<.01 || calf>.045)flags.add('outboard lip '+tag+' '+mm(calf))
    }
    if(minGap<.007)flags.add('insufficient tread gap '+mm(minGap))
    const counts=[], reach=[]
    for(const s of [1,-1]) {
      const layers=new Set()
      for(let i=0;i<p.length;i+=3) {
        const d=nose-s*p[i+2]
        if(Math.abs(p[i])>.718 || p[i+1]<sill || p[i+1]>belt || d<0 || d>.351)continue
        layers.add(mm(d))
      }
      if(layers.size<[5,10,16][lod]||Math.min(...layers)>24||Math.max(...layers)<158)
        flags.add('flat '+s+' end '+layers.size)
      counts.push(layers.size)
      const {relief, flat, holes}=sight(work.g,s,b)
      if(relief<28||flat>66||holes>0)flags.add('exposed end '+s+' '+JSON.stringify({relief,flat,holes}))
      reach.push(relief+'mm:'+flat+'%')
      if(s>0) {
        const id=[...layers].sort((a,b)=>a-b).join()
        if(signatures.has(id))flags.add('nose repeats '+signatures.get(id))
        signatures.set(id,key)
      }
    }
    console.log(key, 'mm clearance', { arch:mm(minGap), rail:mm(minRail), lip:mm(maxLip), floor:mm(minFloor) },
      'depths',counts.join('/'),'visible',reach.join('/'),'flags',flags.size,[...flags].join(' '))
    count++
    if(flags.size)flagged++
  }
}
console.log('road pressings',count,'flagged',flagged)
if(flagged&&process.env.STRICT!=='0')process.exitCode=1
