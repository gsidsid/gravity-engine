// Hosted Node 24, isolated Works meshes only. The non-Alpine fork branch
// is the previous drawing with identical endpoints and the original stock.
import { Works, library } from '../terrace/load.mjs'
import { capture } from '../terrace/check.mjs'
import { skins } from '../terrace/skins.mjs'
import { islands } from '../infrastructure/contact.mjs'

const { undercity, transferBounds } = await library('../urban/admiralty/undercity.ts')
const { transfer } = await library('../urban/admiralty/transfer.ts')
const { dot, cross, sub, unit } = await library('../vessel/geometry.ts')
const eps = 1e-5
const point = (v,i) => v.slice(3*i,3*i+3)
const centre = p => p.method+' '+p.low.map((a,k)=>((a+p.high[k])*.5).toFixed(3)).join(',')
const bounds = parts => [0,1,2].map(k => [
  Math.min(...parts.map(p=>p.low[k])),Math.max(...parts.map(p=>p.high[k])),
])
function draw(theme,part,id,lod) {
  const w = new Works(), done = capture(w)
  transfer(w,theme,lod,part,id)
  return {g:w.g,parts:done()}
}
let failures = 0, drawings = 0
const totals = [0,0,0]
for (const [id,part] of undercity('alpine').entries()) {
  if (part.use !== 'fork') continue
  const {lower:a,crown:b,width:w} = part
  const axis = unit(sub(b,a)), sign = Math.sign(axis[0]), n = [-sign*axis[1],Math.abs(axis[0]),0]
  const length = Math.hypot(...sub(b,a))
  const boxes = transferBounds(part)
  for (const lod of [0,1,2]) {
    const {g,parts} = draw('alpine',part,id,lod)
    const old = bounds(draw('ice',part,id,lod).parts)
    const fresh = bounds(parts)
    const bad = skins(g,parts)
    for (let k=0;k<3;k++) {
      if (fresh[k][0] < old[k][0]-eps || fresh[k][1] > old[k][1]+eps)
        bad.push('growth on '+'xyz'[k]+' '+fresh[k]+' vs '+old[k])
    }
    if (Math.abs(Math.abs(axis[0])-axis[1])>eps || Math.abs(axis[2])>eps) bad.push('unexpected bearing')
    const used=[false,false]
    let outside=0, invalid=0, winding=0, excess=0
    for (let j=0;j<g.pos.length/3;j++) {
      const p=point(g.pos,j), q=sub(p,a)
      const u=dot(q,axis),h=dot(q,n),z=q[2]
      if (!p.every(Number.isFinite)||Math.abs(Math.hypot(...point(g.norm,j))-1)>eps||
          !Number.isFinite(g.uv[2*j])||!Number.isFinite(g.uv[2*j+1])) invalid++
      // Every point must fall within one of the existing stair-stepped
      // survey slices. The body is additionally bounded by the original
      // octagonal section outside the two individual end shoes.
      if (!boxes.some(([x,r,H,D,lo,hi])=>Math.abs(p[0]-x)<=H+eps &&
        Math.abs(p[2]-r)<=D+eps && p[1]>=lo-eps&&p[1]<=hi+eps)) outside++
      if (Math.abs(Math.abs(z)/w-.39)<eps && Math.abs(Math.abs(h)/w-.246)<eps)
        used[+(z>0)]=true
      if (u>1.46*w&&u<length-1.46*w) {
        const clip = Math.max(0,(Math.abs(h)/w-.693*.74)/(.693*.26))
        if (Math.abs(h)>w*.693+eps||Math.abs(z)>w*.729*(1-.24*clip)+eps) excess++
      }
    }
    if (!used.every(Boolean)) bad.push('no inspection recess on both faces')
    for (let i=0;i<g.idx.length;i+=3) {
      const [ia,ib,ic]=g.idx.slice(i,i+3), p=point(g.pos,ia)
      const raw=cross(sub(point(g.pos,ib),p),sub(point(g.pos,ic),p))
      const area=Math.hypot(...raw)
      if (!(area>1e-9)||[ia,ib,ic].some(j=>dot(raw,point(g.norm,j))>-.85*area)) winding++
    }
    if (invalid||outside||excess||winding) bad.push(JSON.stringify({invalid,outside,excess,winding}))
    // The probe normally exempts ground contacts. Lift each complete
    // drawing above zero so every separate island is reported.
    const rise=(v,i)=>i%3===1?v-fresh[1][0]+1:v
    const lifted=parts.map(p=>({...p,low:p.low.map(rise),high:p.high.map(rise)}))
    const loose=islands({pos:g.pos.map(rise),idx:g.idx},lifted)
    for (const group of loose) bad.push('detached '+group.length+' '+group.slice(0,3).map(p=>centre(parts[lifted.indexOf(p)])))
    drawings++
    failures+=bad.length
    totals[lod]+=g.idx.length/3
    console.log({id,lod,triangles:g.idx.length/3,parts:parts.length,issues:bad.length},bad.slice(0,20))
  }
}
console.log({drawings,totals,failures})
if (drawings!==15||failures) process.exitCode=1
