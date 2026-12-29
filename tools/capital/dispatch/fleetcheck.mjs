// Node 24, checkout root. Geometry only. Optional positional body IDs 0..5.
import { Works, library } from '../terrace/load.mjs'
import { capture } from '../terrace/check.mjs'
import { islands } from '../infrastructure/contact.mjs'
import { skins } from '../terrace/skins.mjs'

const camp = process.env.CAMP === '1'
const api = await library(camp ? '../urban/fleet/bodyworkCamp.ts' : '../urban/fleet.ts')
const fleet = camp ? api.campFleet : api.fleet
const spec = camp ? api.campSpec : api.spec
const axles = camp ? api.campAxles : api.axles
const rolling = camp ? api.campRolling : api.rolling
const lamps = camp ? api.campLamps : api.lamps
const { cross, sub, dot } = await library('../vessel/geometry.ts')
const { steerLock } = await library('../motorpool/chassis.ts')
const at = (p, i) => p.slice(3 * i, 3 * i + 3)
const fmt = v => v.map(x => +x.toFixed(5)).join(',')
const ref = p => p.method + '(' + fmt(p.low.map((x,i) => (x + p.high[i]) / 2)) + ')'
const ids = process.argv.length > 2 ? process.argv.slice(2).map(Number) : spec.map((_,i) => i)
const themes = (process.env.THEMES ?? 'alpine,ice,badlands').split(',')
const limit = +(process.env.LIMIT ?? 30)
let seen = 0, failures = 0
for (const theme of themes) for (const id of ids) for (const mode of process.env.DETAIL ?? '012') {
  const [l,w,h] = spec[id], [r,track] = rolling[id], [x,y,f,a] = lamps[id]
  const kit = new Works(), g = kit.g, record = capture(kit)
  fleet(kit, theme, id, +mode)
  const parts = record(), { pos:p, idx, norm:n, uv } = g
  const name = [theme,id,mode].join('/')
  const bad = new Set(), issues = new Set()
  const low = [Infinity,Infinity,Infinity], high = low.map(x => -x)
  // The moving models are one opaque draw. Order 75 needs its own
  // draw order and cannot be embedded in this batch.
  if(g.finish.some((x,i)=>i%2===1&&x===75))issues.add('mixed translucent lens')
  const glass = [], lenses = [[],[],[]]
  if (!p.length || !idx.length || n.length !== p.length || uv.length*3 !== p.length*2 ||
      [p,n,uv,g.tint,g.finish].some(v => !v.every(Number.isFinite))) issues.add('invalid geometry streams')
  for (const part of parts) for (const j of [0,1,2]) {
    low[j] = Math.min(low[j],part.low[j])
    high[j] = Math.max(high[j],part.high[j])
    if (part.low[j] < [-w/2,0,-l/2][j]-.0001 || part.high[j] > [w/2,h,l/2][j]+.0001)
      issues.add('outside ' + ref(part) + ' xyz'[1+j] + ' ' + fmt([part.low[j],part.high[j]]))
  }
  if (h - high[1] > .08 || low[1] > .0001) issues.add('contact or height')
  for(let i=0,k=0;i<idx.length;i+=3) {
    while(k+1<parts.length && idx[i]>=parts[k].end) k++
    const [a,b,c] = idx.slice(i,i+3).map(j => at(p,j))
    const m = cross(sub(b,a),sub(c,a)), len = Math.hypot(...m)
    if (!(len > 1e-11) || idx.slice(i,i+3).some(j => dot(m,at(n,j)) > -len*.501)) bad.add(ref(parts[k]))
  }
  for (let i=0;i<uv.length/2;i++) {
    const k = Math.floor((-4 - uv[2*i+1])*.5)
    if (k===3) glass.push(i)
    else if (k===5 || k===6 || k===9) lenses[k===9 ? 2 : k-5].push(at(p,i))
  }
  if (glass.length < 24 || !glass.some(i=>uv[i*2]<0)) issues.add('missing glazing')
  for (const q of [-1,1]) for (const z of [f,a]) for (const band of [z>0 ? 0 : 1,2]) {
    if (!lenses[band].some(([u,v,j])=>Math.abs(u-q*x)<.32 && Math.abs(v-y)<.14 && Math.abs(j-z)<.0001))
      issues.add('missing lens '+fmt([q,z,band]))
  }
  for (const z of axles[id]) for (const q of [-1,1]) {
    const wheel = kit.uniforms.filter(([a,b,g,u]) => Math.abs(g+32+z)<1e-7 && Math.abs(u-r*.25)<1e-7 && q*p[3*a]>0)
    if (wheel.length!==1) { issues.add('wheel group '+fmt([q,z])); continue }
    const [first,end] = wheel[0]
    const d = [Infinity,Infinity,Infinity], e = d.map(x=>-x)
    for(let i=first;i<end;i++) for(let j=0;j<3;j++) {
      d[j]=Math.min(d[j],p[3*i+j])
      e[j]=Math.max(e[j],p[3*i+j])
    }
    // Test every spin phase and all swivel angles up to the steering
    // stop. A rolling vertex sweeps a circle of radius rho in its YZ plane.
    let swept = 0, roll = 0, arch = 0
    for (let i=first;i<end;i++) {
      const dx = Math.abs(p[3*i]-q*track), rho = Math.hypot(p[3*i+1]-r,p[3*i+2]-z)
      const angle = Math.min(steerLock,Math.atan2(rho,dx))
      swept = Math.max(swept,track+dx*Math.cos(angle)+rho*Math.sin(angle))
      roll = Math.max(roll,rho)
      arch = Math.max(arch,Math.hypot(dx,rho))
    }
    // The camp wheel arch is tangent to a circle of r+83 mm. No
    // steering or spin can move a vertex outside its enclosing sphere.
    // The frame's outermost stationary axle cheek is 404.5 mm off axis.
    if (camp && (arch>=r+.083 || 2*track-swept<=.4045)) issues.add('arch or rail '+fmt([q,z,arch,2*track-swept]))
    if (swept>w*.5+.0001 || roll>r+.0001) issues.add('steering envelope '+fmt([q,z,swept,roll]))
    if(Math.abs((d[0]+e[0])*.5-q*track)>.01 || Math.abs(d[1])>.0001 || Math.abs(e[1]-2*r)>.0001 ||
        Math.abs(d[2]-z+r)>.0001 || Math.abs(e[2]-z-r)>.0001) issues.add('wheel fit '+fmt([q,z,...d,...e]))
  }
  const overlaps=skins(g,parts), loose=islands(g,parts)
  const detached=loose.map(v=>v.length+' '+v.slice(0,3).map(ref).join(' '))
  console.log(name, 'bounds', fmt(low), fmt(high), 'tri', idx.length/3, 'glass', glass.length/4,
    'flags', issues.size, 'wind', bad.size, 'overlap', overlaps.length, 'loose', loose.length)
  for (const [key,list] of [['fit',[...issues]], ['winding',[...bad]], ['overlap',overlaps], ['joint',detached]]) {
    for (const hit of list.slice(0,limit)) console.log(name,key,hit)
  }
  failures += +(issues.size+bad.size+overlaps.length+loose.length>0)
  seen++
}
console.log('surveys',seen,'problems',failures)
if (failures && process.env.STRICT!=='0') process.exitCode=1
