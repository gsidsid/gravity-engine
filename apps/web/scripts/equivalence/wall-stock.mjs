// Node 24, from apps/web: node scripts/equivalence/wall-stock.mjs alpine [census.json]
// Counts the actual indexed material and UV paths of each wall prototype.
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { registerHooks } from 'node:module'
import { facesOf, paneIds } from '../../src/sandbox/light/rooms.ts'
import { verticalPanes } from '../../src/sandbox/renderer/profile.ts'
import { wallFabric } from '../../src/sandbox/renderer/wallFabric.ts'
import { finish } from '../../src/sandbox/view/slices.ts'

const source = new URL('../../src/sandbox/', import.meta.url).href
const hook = registerHooks({
  resolve(name,ctx,next) {
    if (ctx.parentURL?.startsWith(source)) {
      if (name.startsWith('@babylonjs/core/') && !name.endsWith('.js')) name+='.js'
      if (name.endsWith('.json')) return {...next(name,ctx), importAttributes:{type:'json'}}
      if (/^\.\.?\//.test(name) && !/\.(ts|js)$/.test(name))
        name += existsSync(new URL(name+'.ts',ctx.parentURL)) ? '.ts' : '/index.ts'
    }
    return next(name,ctx)
  },
})
const {warmLibrary} = await import(source+'view/streetWarm.ts')
const {drawStock} = await import(source+'view/streetStock.ts')
const {roofStudy} = await import(source+'urban/daylight/relief.ts')
const {prepareWorks} = await import(source+'port/prepared.ts')
hook.deregister()

function inspect(d) {
  const key=[d.family,d.variant,d.level].join('/')
  const {data:{position,uv,indices}, panel}=finish(prepareWorks(drawStock(d),false,true))
  const {faces,edges,rises}=facesOf(position,uv)
  if (!edges || !rises || !verticalPanes(uv,faces,edges,rises)) return
  const out={key,stock:{},sheets:{},branches:{},mixed:0,triangles:indices.length/3,range:[Infinity,-Infinity,Infinity,-Infinity]}
  out.fabric=wallFabric(uv,panel,indices)
  function add(table,name){table[name]=(table[name]??0)+1}
  for(let i=0;i<indices.length;i+=3){
    const a=indices[i], b=indices[i+1], c=indices[i+2], stock=panel?.[a*4+2]??-1
    if(panel && (stock!==panel[b*4+2]||stock!==panel[c*4+2]))out.mixed++
    const u=uv[a*2],v=uv[a*2+1]
    add(out.stock,stock)
    let branch
    if(stock>=80)branch='sign'
    else if(stock>=76)branch='road'
    else if(stock>=64)branch='stock'
    else if(u<-.5)branch='bare'
    else if(v<0)branch=v< -3.5 && v> -23.08?'vehicle':'plain'
    else{
      const sheet=Math.floor(4*u)+4*Math.floor(8*v)
      branch=paneIds.includes(sheet)?'pane':'paint'
      add(out.sheets,sheet)
    }
    add(out.branches,branch)
    for(let j=i;j<i+3;j++){
      const k=indices[j]*2
      out.range[0]=Math.min(out.range[0],uv[k]);out.range[1]=Math.max(out.range[1],uv[k])
      out.range[2]=Math.min(out.range[2],uv[k+1]);out.range[3]=Math.max(out.range[3],uv[k+1])
    }
  }
  return out
}
function report(group,designs){
  const rows=designs.map(inspect).filter(Boolean)
  const sum={group,eligible:rows.length,count:designs.length,stock:{},sheets:{},branches:{},mixed:0,variants:{}}
  for(const r of rows) {
    for(const type of ['stock','sheets','branches'])
      for(const name of Object.keys(r[type]))sum[type][name]=(sum[type][name]??0)+r[type][name]
    sum.mixed+=r.mixed
    const key=Object.keys(r.branches).sort().join('+')
    sum.variants[key]=(sum.variants[key]??0)+1
  }
  sum.fabric=rows.filter(r=>r.fabric).length
  sum.fabricTriangles=rows.filter(r=>r.fabric).reduce((n,r)=>n+r.triangles,0)
  sum.totalTriangles=rows.reduce((n,r)=>n+r.triangles,0)
  sum.top=rows.sort((a,b)=>b.triangles-a.triangles).slice(0,4)
  console.log(JSON.stringify(sum))
}
const [theme='alpine',census]=process.argv.slice(2)
const fixed=[...warmLibrary(theme)].filter(d=>'family' in d)
report('startup',fixed)
if(census){
  const rows=JSON.parse(readFileSync(census,'utf8')).filter(r=>r.theme===theme)
  assert(rows.length>0)
  for(const level of [1,2])report('occupied-'+level,rows.map(({family,variant,landmark,size})=>({
    theme,family,variant,level,roof:landmark?undefined:roofStudy(family,variant,...size),
  })))
}
