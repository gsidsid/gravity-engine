// Node 24. Only build the selected citykit meshes, one at a time. No GPU or DOM.
import { Works, library } from './load.mjs'
import { pathToFileURL } from 'node:url'
import { createHash } from 'node:crypto'

export async function select(group, pattern = '') {
  const items = group === 'all' ? (await library()).cityKit :
    group === 'foundry' ? (await library('foundry.ts')).foundry :
    (await library(group + '/index.ts'))[group]
  const selected = items.filter(a=>a.id.includes(pattern))
  if (!selected.length) throw Error('Empty selection '+group+' '+pattern)
  return selected
}

// Keep one range per outermost Shell operation. Group consecutive raw vertices
// from sweep/press helpers separately, including data emitted after the last cap.
export function capture(w) {
  const g = w.g, parts = []
  let depth = 0, start = 0
  function record(method) {
    const end = g.pos.length
    if (start === end) return
    const low = [Infinity,Infinity,Infinity], high = [-Infinity,-Infinity,-Infinity]
    for (let i = start; i < end; i++) {
      const v = g.pos[i], axis = i % 3
      if (v < low[axis]) low[axis] = v
      if (v > high[axis]) high[axis] = v
    }
    parts.push({method, low, high, start:start/3, end:end/3})
    start = end
  }
  for (const method of ['box','beam','loft','pipe','turn','band','face']) {
    const original = g[method]
    g[method] = function(...args) {
      if (depth++ === 0) record('sweep')
      const value = original.apply(this,args)
      if (--depth === 0) record(method)
      return value
    }
  }
  return ()=>{record('sweep'); return parts}
}

export function separated(parts, tolerance = .006) {
  // An intentionally conservative attachment screen. Isolated solids whose
  // AABBs cannot meet any other solid warrant inspection even at low detail.
  const parent = parts.map((_,i)=>i)
  function top(i) {
    while(parent[i] !== i) { parent[i] = parent[parent[i]]; i = parent[i] }
    return i
  }
  const order = parts.map((_,i)=>i).sort((i,j)=>parts[i].low[0]-parts[j].low[0])
  for(let i = 0; i < order.length; i++) {
    const a = parts[order[i]]
    for(let j = i+1; j < order.length; j++) {
      const b = parts[order[j]]
      if (b.low[0] > a.high[0] + tolerance) break
      if (a.high[1] + tolerance < b.low[1] || b.high[1] + tolerance < a.low[1] ||
          a.high[2] + tolerance < b.low[2] || b.high[2] + tolerance < a.low[2]) continue
      parent[top(order[j])] = top(order[i])
    }
  }
  const sets = new Map()
  parts.forEach((part,i) => {
    const root = top(i)
    if (!sets.has(root)) sets.set(root, [])
    sets.get(root).push(part)
  })
  return [...sets.values()].sort((a,b)=>b.length-a.length).slice(1)
    .filter(set=>set.every(p=>p.low[1] > tolerance))
}

export function metadata(a) {
  const issues = []
  const {id,category,placement:p,width,depth,height} = a
  if (!category || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(id)) issues.push('identifier')
  if (![width,depth,height].every(x=>Number.isFinite(x)&&x>0)) issues.push('size')
  if (p.clearance.length!==4 || !p.clearance.every(v=>Number.isFinite(v)&&v>=0)) issues.push('clearance')
  if (!p.use?.trim() || !p.sockets.length || new Set(p.sockets.map(s=>s.name)).size!==p.sockets.length)
    issues.push('usage / sockets')
  for(const {name,at:[x,y,z],normal} of p.sockets) {
    if(!name || ![x,y,z,...normal].every(Number.isFinite) || Math.abs(Math.hypot(...normal)-1)>.001 ||
       Math.abs(x)>width/2+1e-5 || Math.abs(z)>depth/2+1e-5 || y < -1e-5 || y>height+1e-5) issues.push('socket '+name)
  }
  return issues
}

export function examine(a, theme, detail, inspect = true, visit) {
  const w = new Works(), g = w.g
  const parts = inspect && capture(w)
  a.draw(w,theme,detail)
  const {pos:p,norm:n,idx,tint,finish} = g
  const low = [Infinity,Infinity,Infinity], high = [-Infinity,-Infinity,-Infinity]
  const issues = [], notes = []
  if(!p.length || idx.length%3 || p.length%3 || n.length!==p.length || finish.length*3!==p.length*2 ||
      tint.length*3!==p.length*4 || !idx.length) throw Error('empty or incomplete geometry buffers')
  const materials = new Set(), colors = new Set()
  for(let i=0; i<p.length; i+=3) {
    for(let j=0;j<3;j++){
      const v=p[i+j]
      if(!Number.isFinite(v)) throw Error('position '+i/3)
      if(v<low[j]) low[j]=v
      if(v>high[j]) high[j]=v
    }
    const mag = n[i]*n[i]+n[i+1]*n[i+1]+n[i+2]*n[i+2]
    if(!(Math.abs(mag-1)<.001)) throw Error('invalid normal at '+i/3)
    const m=i/3*2, t=m*2
    if(!(finish[m]>=0&&finish[m]<=1&&Number.isFinite(finish[m+1]))) throw Error('invalid material at '+i/3)
    materials.add(finish[m+1])
    colors.add(Math.round((tint[t]*65536+tint[t+1]*256+tint[t+2])*255))
  }
  if(materials.has(75)) issues.push('transparent draw order')
  const size = [a.width,a.height,a.depth], margin=1e-5
  for(let i=0;i<3;i++) {
    const min=i===1 ? 0 : -size[i]*.5, max=i===1 ? size[i] : size[i]*.5
    if(low[i]<min-margin || high[i]>max+margin) issues.push('xyz'[i]+' bounds '+[low[i],high[i]].map(v=>v.toFixed(5))+' vs '+[min,max])
  }
  if (!['suspended','wall'].includes(a.placement.mount) && Math.abs(low[1])>.001) issues.push('off floor '+low[1].toFixed(6))
  if (low[1]< (a.placement.underside??0)-margin) issues.push('underside')
  const repeated = inspect && new Map()
  let inverted=0, zero=0, duplicate=0, firstDup, firstInv
  for(let i=0;i<idx.length;i+=3) {
    const x=3*idx[i],y=3*idx[i+1],z=3*idx[i+2]
    const u=p[y]-p[x], v=p[y+1]-p[x+1], q=p[y+2]-p[x+2]
    const r=p[z]-p[x], s=p[z+1]-p[x+1], t=p[z+2]-p[x+2]
    const nx=v*t-q*s,ny=q*r-u*t,nz=u*s-v*r
    const area2=nx*nx+ny*ny+nz*nz
    if(!(area2>1e-23)) {zero++; continue}
    if(nx*(n[x]+n[y]+n[z])+ny*(n[x+1]+n[y+1]+n[z+1])+nz*(n[x+2]+n[y+2]+n[z+2])>=0) {
      inverted++; firstInv??=p.slice(x,x+3)
    }
    if (inspect) {
      // Match on centroid before comparing unordered points. Opposing faces
      // at deliberate flush joints are allowed. No coincident outward skins.
      const key = Math.round((p[x]+p[y]+p[z])*1e5)*73856093 ^
        Math.round((p[x+1]+p[y+1]+p[z+1])*1e5)*19349663 ^
        Math.round((p[x+2]+p[y+2]+p[z+2])*1e5)*83492791
      const prev = repeated.get(key)
      if (prev!==undefined) {
        const same=(a,b)=>Math.abs(p[a]-p[b])<1e-7 && Math.abs(p[a+1]-p[b+1])<1e-7 && Math.abs(p[a+2]-p[b+2])<1e-7
        for(let k=0;k<3;k++) if(same(x,3*idx[prev+k]) && same(y,3*idx[prev+(k+1)%3]) && same(z,3*idx[prev+(k+2)%3])) {
          duplicate++; firstDup??=p.slice(x,x+3); break
        }
      }
      repeated.set(key,i)
    }
  }
  if(inverted) issues.push(inverted+' winding @'+firstInv.map(x=>x.toFixed(4)))
  if(zero) issues.push(zero+' degenerate')
  if(duplicate) issues.push(duplicate+' coincident @'+firstDup.map(x=>x.toFixed(4)))
  if(inspect) for(const group of separated(parts())) {
    const p=group[0]
    notes.push('detached? '+group.length+' parts, '+p.method+' at '+p.low.map((x,i)=>((x+p.high[i])/2).toFixed(3)))
  }
  for(const l of w.lamps) if(!l.at.every(Number.isFinite)||!(l.size>0)) issues.push('invalid lamp')
  if(visit)visit(w,issues,notes)
  const shape=createHash('sha256').update(new Float32Array(p)).update(new Uint32Array(idx)).digest('hex')
  return {low,high,vertices:p.length/3,triangles:idx.length/3,materials:materials.size,colors:colors.size,lamps:w.lamps.length,shape,issues,notes}
}

async function run() {
  const [group='all', pattern=''] = process.argv.slice(2)
  const list=await select(group,pattern), seen=new Map(), ids=new Set()
  let fail=0, notes=0, draws=0
  for(const a of list) {
    const issues=metadata(a), across = new Map(), materials = [], tris = [[],[]]
    if(ids.has(a.id)) issues.push('repeated id')
    ids.add(a.id)
    if(issues.length) {fail++; console.log(a.id,issues)}
    for(const theme of a.themes) for(const fine of [false,true]) try {
      const result=examine(a,theme,fine)
      const other=seen.get(result.shape)
      if(other && other!==a.id) result.issues.push('duplicate geometry of '+other)
      if (across.has(result.shape)) result.notes.push('identical to '+across.get(result.shape))
      across.set(result.shape,theme+' '+fine)
      seen.set(result.shape,a.id)
      materials.push(result.materials)
      tris[+fine].push(result.triangles)
      draws++
      if(result.issues.length){fail++;console.log('FAIL',a.id,theme,fine,...result.issues)}
      if(result.notes.length) { notes+=result.notes.length; console.log('CHECK',a.id,theme,fine,...result.notes.slice(0,8)) }
    } catch(e) { fail++; console.log('FAIL',a.id,theme,fine,e.stack.split('\n').slice(0,5).join('\n')) }
    if(!process.env.QUIET) console.log(a.id, 'max triangles far/near',tris.map(t=>Math.max(...t)).join('/'),'min stocks', Math.min(...materials))
  }
  console.log({assets:list.length,draws,fail,notes})
  process.exitCode=fail?1:0
}
if(import.meta.url===pathToFileURL(process.argv[1]??'').href) await run()
