// Node 24. Use the ordinary renderer fixture built with TerminalMaterial's
// world sharing. One held queue, repeated exact MRT/depth and draw checks.
// node --import ./scripts/flight-study/terminal-world-proof.mjs scripts/flight-study/hidden-cost.mjs BUILD city NEWDIR --headed --steps 60 --rounds 1
import {registerHooks} from 'node:module'

export function worldProof(){
  window.__terrainDepth=({scene,group,gl,report})=>{
    const rows=report.terminalWorld=[]
    let trial=false,row,address
    const render=group._renderOpaque,write=gl.uniformMatrix4fv
    group._renderOpaque=function(){
      row={trial,binds:0,shared:0,writes:0}
      rows.push(row)
      trial=false
      return render.apply(this,arguments)
    }
    gl.uniformMatrix4fv=function(location){
      if(row&&address!=null&&address===location)row.writes++
      return write.apply(this,arguments)
    }
    for(const material of scene.materials){
      if(material.name!=='Terminal • shell and glazing')continue
      const proto=Object.getPrototypeOf(material)
      const stock=Object.getPrototypeOf(proto).bindForSubMesh
      const candidate=material.bindForSubMesh,choose=material.sharedWorld
      if(!choose||!stock||stock===candidate||candidate!==proto.bindForSubMesh)
        throw Error('Expected the terminal world candidate and its StandardMaterial parent')
      material.sharedWorld=function(){
        if(row)row.shared++
        return choose.apply(this,arguments)
      }
      material.bindForSubMesh=function(world,mesh,part){
        if(!row)return candidate.apply(this,arguments)
        row.binds++
        const last=address
        address=part.effect?.getUniform('world')
        try{return (row.trial?candidate:stock).apply(this,arguments)}
        finally{address=last}
      }
    }
    // Presence of a prepass hook requests the same empty depth clear
    // for both arms. No geometry or depth state changes in this hook.
    return ()=>{trial=true}
  }
}

export function verifyWorld(report){
  const rows=report.terminalWorld
  if(!report.exact||!rows?.length||rows.length!==report.samples.length)
    throw Error('Missing exact terminal comparison')
  for(const [i,row] of rows.entries()){
    const sample=report.samples[i]
    if(row.trial!==(sample.arm==='primed')||!row.binds||row.binds!==rows[0].binds||
        row.trial!==(row.shared>0)||sample.differing.some(Boolean))
      throw Error('Terminal bind or image mismatch at '+i)
  }
  const stock=rows.filter(r=>!r.trial),candidate=rows.filter(r=>r.trial)
  if(!stock.length||!candidate.length||!stock.some(row=>row.writes))
    throw Error('No terminal world commands to compare')
  console.log('Terminal commands only, with attachment readback. Do not score these times.',rows)
}

export function withWorldProof(source){
  function change(from,to){
    if(source.split(from).length!==2)throw Error('Missing or ambiguous proof hook '+from)
    source=source.replace(from,()=>to)
  }
  change('mode:arg,steps:arg,at:arg','headed:flag,mode:arg,steps:arg,at:arg')
  change("chromium.launch({channel:v.channel||'chromium',args})",
    "chromium.launch({channel:v.channel||'chromium',args,headless:!v.headed})")
  const init='    await page.addInitScript({content:source(options,at,rounds)})'
  change(init,`    if(site!=='city'||v.prepass||v.wallMaterial||v.order)throw Error('Only an isolated city comparison is supported')
    await page.addInitScript(${worldProof})
${init}`)
  const end='    report.errors.forEach(fail)'
  change(end,end+'\n    ;('+verifyWorld+')(report)')
  return source
}
const runner=new URL('hidden-cost.mjs',import.meta.url).href
registerHooks({load(url,context,next){
  const result=next(url,context)
  if(url!==runner)return result
  return {...result,source:withWorldProof(Buffer.from(result.source).toString())}
}})
