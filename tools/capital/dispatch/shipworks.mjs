// Narrow, hosted-only production showcase proof. No engine, scene or assets
// outside the craft's dais. Include the separate Pelagos soundings rig.
// THEMES=ice node tools/capital/dispatch/shipworks.mjs [356] [012]
import { Works, library } from '../terrace/load.mjs'
import { capture, examine } from '../terrace/check.mjs'
import { skins } from '../terrace/skins.mjs'
import { islands } from '../infrastructure/contact.mjs'
const { explorer } = await library('products/explorers.ts')
const { soundings } = await library('showrooms/soundings.ts')
const { sounding } = await library('showrooms/survey.ts')
const { drawing } = await library('showrooms/stock.ts')
const [codes='356', levels='012'] = process.argv.slice(2)
const themes=(process.env.THEMES??'alpine,ice,badlands').split(',')
const seen=new Set()
let jobs=0,flagged=0
const name=p=>p.method+' ['+p.low.map((v,i)=>.5*(v+p.high[i])).map(v=>v.toFixed(3)).join(',')+']'
for(const id of Array.from(codes,Number))for(const theme of themes)for(const lod of Array.from(levels,Number)){
  const draw=(g,t,q)=>{
    explorer(g,t,id,q)
    if(id===3)soundings(drawing(g,t,sounding,q))
  }
  const article={draw,width:35.2,depth:43.2,height:13.1,placement:{mount:'ground'}}
  const result=examine(article,theme,lod,true)
  const w=new Works(),ends=capture(w)
  draw(w,theme,lod)
  const parts=ends()
  const issues=result.issues
  const { tint }=w.g.content()
  if(tint.some(v=>!Number.isFinite(v)||v<0||v>1))issues.push('invalid finish tint')
  const check=skins(w.g,parts)
  const loose=islands(w.g,parts)
  if(check.length)issues.push('coplanar '+check.length,...check.slice(0,28))
  if(loose.length)issues.push('unseated '+loose.length,...loose.slice(0,34).map(q=>q.length+' '+name(q[0])))
  if(parts.filter(p=>p.low[1]<.0001).length<3)issues.push('floor bearing')
  if(seen.has(result.shape))issues.push('identical drawings')
  seen.add(result.shape)
  jobs++
  console.log(id,theme,lod,result.triangles,'tris',parts.length,'parts',result.materials,'finishes')
  if(issues.length){console.log(issues);flagged++}
}
console.log({jobs,flagged})
if(flagged)process.exitCode=1
