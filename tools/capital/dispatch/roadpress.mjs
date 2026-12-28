// Hosted Node 24. Use alongside fleetcheck.mjs (mesh/contact/overlap).
// Measure the emitted wing edges, full spin and steering sweep, and the
// visible depth of both impact structures on all six active road bodies.
import { Works, library } from '../terrace/load.mjs'

const { fleet, spec } = await library('../urban/fleet.ts')
const { vehicle } = await library('../urban/fleet/schedule.ts')
const { steerLock } = await library('../motorpool/chassis.ts')
const { drawing, underframe } = await library('mobility/roadPress.ts')
const themes = (process.env.THEMES || 'alpine,ice,badlands').split(',')
const ids = process.argv.length > 2 ? process.argv.slice(2).map(Number) : spec.map((_, i) => i)
const mm = n => Math.round(1000*n)
const near = (a,b) => Math.abs(a-b)<1e-6
let count = 0, flagged = 0

for (const site of themes) for (const level of (process.env.DETAIL || '012')) {
  const signatures = new Map()
  for (const id of ids) {
    const lod = Number(level)
    const key = [site,id,lod].join('/')
    const work = new Works(), shell = new Works()
    const b = vehicle(shell, site, id, lod)
    const { r, track, halfTyre, half, nose, belt, sill, axles } = b
    const { arch, wing, wall, spring } = drawing(b)
    underframe(b)
    fleet(work,site,id,lod)
    const p=work.g.pos, side=shell.g.pos
    const flags = new Set()
    let minGap=Infinity, minRail=Infinity, minFloor=Infinity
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
      for(let i=0;i<side.length;i+=3) {
        const x=s*side[i], dy=side[i+1]-r, dz=side[i+2]-axle
        if(near(x,wall) && dy>=-1e-6 && near(Math.hypot(dy,dz),arch))
          angles.add(Math.atan2(Math.max(dy,0),-dz))
        if(near(x,wing-.014) && near(Math.abs(dz),arch) && near(side[i+1],spring))
          calf=Math.max(calf,x-track-halfTyre)
      }
      const arc=[...angles].sort((a,b)=>a-b)
      if(arc.length<[11,17,33][lod] || !near(arc[0],0) || !near(arc.at(-1),Math.PI))
        flags.add('incomplete arch '+tag+' '+arc.length)
      for(let j=1;j<arc.length;j++)
        minGap=Math.min(minGap,arch*Math.cos((arc[j]-arc[j-1])/2)-radius)
      if(calf<.01 || calf>.045)flags.add('outboard lip '+tag+' '+mm(calf))
    }
    if(minGap<.007)flags.add('insufficient tread gap '+mm(minGap))
    const counts=[]
    for(const s of [1,-1]) {
      const layers=new Set()
      for(let i=0;i<p.length;i+=3) {
        const d=nose-s*p[i+2]
        if(Math.abs(p[i])>.718 || p[i+1]<sill || p[i+1]>belt || d<0 || d>.181)continue
        layers.add(mm(d))
      }
      if(layers.size<[5,10,16][lod]||Math.min(...layers)>24||Math.max(...layers)<158)
        flags.add('flat '+s+' end '+layers.size)
      counts.push(layers.size)
      if(s>0) {
        const id=[...layers].sort((a,b)=>a-b).join()
        if(signatures.has(id))flags.add('nose repeats '+signatures.get(id))
        signatures.set(id,key)
      }
    }
    console.log(key, 'mm clearance', { arch:mm(minGap), rail:mm(minRail), wing:mm(wing-track-halfTyre), floor:mm(minFloor) },
      'depths',counts.join('/'),'flags',flags.size,[...flags].join(' '))
    count++
    if(flags.size)flagged++
  }
}
console.log('road pressings',count,'flagged',flagged)
if(flagged&&process.env.STRICT!=='0')process.exitCode=1
