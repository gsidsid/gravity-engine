// Node 24, apps/web. Disposable forest camera, no game or scorer changes.
// node --import ./scripts/flight-study/forest-depth-budget.mjs scripts/flight-study/hidden-cost.mjs BUILD forest NEWDIR --headed --settle --at 60 --rounds 6
// Default: residual ceiling with perfect previous depth. Add --prepass tiles
// to pay for real tile draws on fresh depth instead (FOREST_SEEDS=12).
// The real contact seed is timed on BOTH sides. No cross-run subtractions.
import {registerHooks} from 'node:module'

// Rank the actual current opaque tiles. The ordinary colour queue is
// untouched, so imperfect ranking costs time but cannot omit a surface.
// Prefer hills near the lens. Use the terrain floor rather than the
// bounding sphere with the whole chart's curvature drop.
export function nearestTiles(q,eye,limit){
  const candidates=[]
  for(let i=0;i<q.length;i++){
    const part=q.data[i],mesh=part.getMesh()
    if(!/^Ground -?\d+:-?\d+:-?\d+$/.test(mesh.name))continue
    const {terrainFloor:low,boundingBox:{minimumWorld:a,maximumWorld:b}}=mesh.getBoundingInfo()
    const x=Math.max(a.x-eye.x,eye.x-b.x,0),y=Math.max(low-eye.y,eye.y-b.y,0),z=Math.max(a.z-eye.z,eye.z-b.z,0)
    const cost=x*x+y*y+z*z
    if(!Number.isFinite(cost)||low>b.y||a.x>b.x||a.z>b.z)throw Error('Invalid live ground bounds')
    candidates.push({part,cost})
  }
  candidates.sort((a,b)=>a.cost-b.cost)
  const data=candidates.slice(0,limit).map(c=>c.part)
  return {data,length:data.length,available:candidates.length}
}

function replace(source,from,to){
  if(source.split(from).length!==2)throw Error('Missing or ambiguous budget hook '+from)
  return source.replace(from,()=>to)
}

export function budgetSource(name,source,limit=12){
  if(name==='hidden-cost.mjs'){
    source=replace(source,'mode:arg,steps:arg,at:arg','headed:flag,mode:arg,steps:arg,at:arg')
    source=replace(source,'  const cityDepth=',
      "  if(site!=='forest'||v.order||v.wallMaterial||v.prepass&&v.prepass!=='tiles')throw Error('Forest only, optional --prepass tiles')\n  const cityDepth=")
    return replace(source,"chromium.launch({channel:v.channel||'chromium',args})",
      "chromium.launch({channel:v.channel||'chromium',args,headless:!v.headed})")
  }
  if(name==='hidden-page.mjs'){
    // The live contact seed binds the actual four-output ground shader
    // with colour writes masked. Wall depth uses a single-output shader.
    // Verify the exact routing left by the contact pass before replaying.
    source=replace(source,"&&!lumen.wide,'Unsupported main target state')",`,'Unsupported main target state')
    const seeded=report.productionSeeds.contact>0
    check(lumen.wide===seeded&&(seeded?all:one).every((a,i)=>gl.getParameter(gl.DRAW_BUFFER0+i)===a),
      'Unexpected production contact attachments')`)
    source=replace(source,"if(liveWalls)tap('colorMask',","let contactCalls\n    tap('colorMask',")
    source=replace(source,'        if(seedCalls){',`        if(contactCalls){
          check(name==='drawElements'&&args[0]===gl.TRIANGLES&&args[1]>0&&masked&&!engine.getColorWrite()&&
            depth===gl.LEQUAL&&test&&write,'Unexpected contact seed state')
          contactCalls.push([ids.get(program)?.id,...args])
        }
        if(seedCalls){`)
    source=replace(source,'    const prepare=resetOrder?.()',`    const n=report.productionSeeds.contact
    const budget=report.forestBudget={kind:prepass?'paid-tiles':'perfect-depth',contact:n,checks:[]}
    check(!report.productionSeeds.walls&&Number.isSafeInteger(n)&&n>=0&&lumen.contactDepth,'Invalid production contact reference')
    const ordinary=signature.filter(r=>r[0]==='drawElements'&&r[2]===gl.LEQUAL&&r[3]&&r[4]&&r[5])
    const prepare=resetOrder?.()`)
    source=replace(source,"      if(prepass&&arm==='primed')prepass()",`      const previous=lumen.contactDepth.draws
      contactCalls=[]
      lumen.contactDepth.seed(scene,engine,group._opaqueSubMeshes)
      const replay=contactCalls
      contactCalls=undefined
      if(prepass&&arm==='primed')prepass()`)
    return replace(source,'      const differing=compareSurfaces(original,next)',`      const expected=ordinary.slice()
      check(replay.length===n&&lumen.contactDepth.draws-previous===n&&engine.getColorWrite(),'Contact admission changed')
      for(const [programId,...args] of replay){
        const i=expected.findIndex(r=>r[1]===programId&&r.slice(6).join()===args.join())
        check(i>=0,'No matching ordinary contact draw')
        expected.splice(i,1)
      }
      budget.checks.push({arm,draws:replay})
      const differing=compareSurfaces(original,next)`)
  }
  if(name!=='depth-pass.mjs'||!Number.isInteger(limit)||limit<1||limit>1024)throw Error('Expected FOREST_SEEDS=1..1024')
  // Keep the existing tested tile branch after aperture discard. The
  // current contact material already owns its own depth-only branch.
  source=replace(source,'(?:TILED|CONTACT_GROUND)','TILED')
  source=replace(source,'const start=performance.now(),q=group._opaqueSubMeshes',
    'const start=performance.now(),q=('+nearestTiles+')(group._opaqueSubMeshes,scene.activeCamera.globalPosition,'+limit+')')
  return replace(source,'stats.samples.push(pass)',`stats.samples.push(pass)
      const names=q.data.map(p=>p.getMesh().name)
      if(!stats.selected)Object.assign(stats,{selected:names,available:q.available})
      need(q.available===stats.available&&names.join()===stats.selected.join(),'Tile selection changed')`)
}

const targets=new Map(['hidden-cost.mjs','hidden-page.mjs','depth-pass.mjs'].map(name=>[new URL(name,import.meta.url).href,name]))
registerHooks({load(url,context,next){
  const result=next(url,context),name=targets.get(url)
  if(!name)return result
  return {...result,source:budgetSource(name,Buffer.from(result.source).toString(),Number(process.env.FOREST_SEEDS??12))}
}})
