// Screen coplanar outward triangles for a positive common area, including
// cases with dissimilar tessellations or coincident partial caps. Opposing
// normals (flush contacts) and common edges are not surface fighting.
import { capture, select } from './check.mjs'
import { Works } from './load.mjs'
import { pathToFileURL } from 'node:url'

const epsilon = 1e-7
export function meet(a,b) {
  if(b.x1<=a.x0+epsilon || b.y1<=a.y0+epsilon || a.x1<=b.x0+epsilon || a.y1<=b.y0+epsilon) return false
  for (const o of [a,b]) for(let i=0,j=2; i<3; j=i++) {
    const u = o.y[i]-o.y[j], v = o.x[j]-o.x[i]
    const a0 = u*a.x[0]+v*a.y[0], a1 = u*a.x[1]+v*a.y[1], a2 = u*a.x[2]+v*a.y[2]
    const b0 = u*b.x[0]+v*b.y[0], b1 = u*b.x[1]+v*b.y[1], b2 = u*b.x[2]+v*b.y[2]
    const span = Math.min(Math.max(a0,a1,a2),Math.max(b0,b1,b2))-Math.max(Math.min(a0,a1,a2),Math.min(b0,b1,b2))
    if(span<=epsilon*(Math.abs(u)+Math.abs(v))) return false
  }
  return true
}
export function skins(g, parts) {
  const {pos:p,idx} = g
  const planes = new Map(), hits = new Set()
  const fmt = t => t.method+'('+t.low.map((v,k)=>((t.high[k]+v)*.5).toFixed(4)).join(',')+')'
  let op=0
  for(let i=0; i<idx.length; i+=3) {
    while (op<parts.length-1 && parts[op].end<=idx[i]) op++
    const a=3*idx[i], b=3*idx[i+1], c=3*idx[i+2]
    const u=p[b]-p[a], v=p[b+1]-p[a+1], w=p[b+2]-p[a+2]
    const l=p[c]-p[a], m=p[c+1]-p[a+1], n=p[c+2]-p[a+2]
    const nx=w*m-v*n, ny=u*n-w*l, nz=v*l-u*m
    const inv=1e6/Math.sqrt(nx*nx+ny*ny+nz*nz)
    const X=Math.round(nx*inv), Y=Math.round(ny*inv), Z=Math.round(nz*inv)
    const d=Math.round((p[a]*nx+p[a+1]*ny+p[a+2]*nz)*inv)
    const key=X+','+Y+','+Z+','+d
    const axis=Math.abs(X)>=Math.max(Math.abs(Y),Math.abs(Z))?0:Math.abs(Y)>=Math.abs(Z)?1:2
    const j=(axis+1)%3, k=(axis+2)%3
    const x=[p[a+j],p[b+j],p[c+j]], y=[p[a+k],p[b+k],p[c+k]]
    const face={x,y,x0:Math.min(...x),x1:Math.max(...x),y0:Math.min(...y),y1:Math.max(...y),op}
    const others=planes.get(key)
    if(!others) planes.set(key,[face])
    else {
      for(const prior of others) if(meet(prior,face)) {
        if(process.env.TRACE&&hits.size<4)console.log('contact',prior.op,op,prior.x,prior.y,face.x,face.y)
        hits.add('xyz'[axis]+' plane d='+d/1e6+' '+fmt(parts[prior.op])+' / '+fmt(parts[op]))
      }
      others.push(face)
    }
  }
  return [...hits]
}

if(import.meta.url===pathToFileURL(process.argv[1]??'').href) {
  const [group='all',match='',climate='',level=''] = process.argv.slice(2)
  let draws=0,issues=0
  for(const a of await select(group,match)) {
    const seen=new Map()
    for(const theme of (climate?[climate]:a.themes)) for(const detail of (level?[level==='near']:[false,true])) {
      const w=new Works(), done=capture(w)
      a.draw(w,theme,detail)
      const matches=skins(w.g,done())
      for(const hit of matches) {
        if(!seen.has(hit)) seen.set(hit,[])
        seen.get(hit).push(theme[0]+(+detail))
      }
      draws++
      issues+=matches.length
    }
    if(seen.size) console.log(a.id,seen.size,[...seen].slice(0,22).map(([k,v])=>'\n  '+v.join(' ')+' '+k).join(''))
  }
  console.log({draws,issues})
  process.exitCode=issues?1:0
}
