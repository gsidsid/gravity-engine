// The names on the plinth have physical returns. Check both the raised
// lettering and its contacts with the plate when seen from behind.
import { Works, library } from '../terrace/load.mjs'
import { capture } from '../terrace/check.mjs'
import { skins } from '../terrace/skins.mjs'
import { islands } from '../infrastructure/contact.mjs'

const { undercity, transferBounds } = await library('../urban/admiralty/undercity.ts')
const { transfer } = await library('../urban/admiralty/transfer.ts')
const { dot, cross, sub } = await library('../vessel/geometry.ts')
const eps = 1e-5
const point = (v,i) => v.slice(3*i,3*i+3)
const centre = p => p.method+' '+p.low.map((a,k)=>((a+p.high[k])*.5).toFixed(3)).join(',')
let drawings=0, failures=0
for (const theme of ['alpine','ice','badlands']) for (const [id,part] of undercity(theme).entries()){
  if(part.use!=='sign')continue
  const boxes=transferBounds(part)
  for (const lod of [0,1,2]) {
    const w = new Works(), done = capture(w),g=w.g
    transfer(w,theme,lod,part,id)
    const parts=done(),bad=skins(g,parts)
    let outside=0, invalid=0, winding=0
    for (let j=0;j<g.pos.length/3;j++) {
      const p=point(g.pos,j)
      if (!p.every(Number.isFinite)||Math.abs(Math.hypot(...point(g.norm,j))-1)>eps||
          !Number.isFinite(g.uv[2*j])||!Number.isFinite(g.uv[2*j+1])) invalid++
      if (!boxes.some(([x,r,H,D,lo,hi])=>Math.abs(p[0]-x)<=H+eps &&
        Math.abs(p[2]-r)<=D+eps && p[1]>=lo-eps&&p[1]<=hi+eps)) outside++
    }
    for (let i=0;i<g.idx.length;i+=3) {
      const [ia,ib,ic]=g.idx.slice(i,i+3), p=point(g.pos,ia)
      const raw=cross(sub(point(g.pos,ib),p),sub(point(g.pos,ic),p))
      const area=Math.hypot(...raw)
      if (!(area>1e-9)||[ia,ib,ic].some(j=>dot(raw,point(g.norm,j))>-.85*area)) winding++
    }
    if (invalid||outside||winding) bad.push(JSON.stringify({invalid,outside,winding}))
    const rise=(v,i)=>i%3===1?v-part.place[1]+18:v
    const lifted=parts.map(p=>({...p,low:p.low.map(rise),high:p.high.map(rise)}))
    const loose=islands({pos:g.pos.map(rise),idx:g.idx},lifted)
    for (const group of loose) bad.push('detached '+group.length+' '+group.slice(0,3).map(p=>centre(parts[lifted.indexOf(p)])))
    drawings++
    failures+=bad.length
    console.log(part.name,lod,g.idx.length/3,'tri',parts.length,'parts',bad.length,'issues',bad.slice(0,20))
  }
}
console.log({drawings,failures})
if(drawings!==9||failures)process.exitCode=1
