// Diagnostic fixture only. Omit remote ordinary lots. Keep landmarks,
// projectors, galleries, roads, all near decisions and all light surveys.
import {registerHooks} from 'node:module'

function replace(source,from,to){
  if(!source.includes(from)||source.indexOf(from)!==source.lastIndexOf(from))throw Error('Missing or ambiguous '+from)
  return source.replace(from,()=>to)
}
export function skySource(name,source){
  if(name==='urban/batches.ts'){
    // Re-evaluate when the cut changes, even at a stationary zoom pose.
    return replace(source,'this.changed=this.refresh||change',`
      const hold=!!globalThis.__skyFrame?.hold
      this.changed=this.refresh||change||!!this.skyHeld!==hold
      this.skyHeld=hold`)
  }
  if(name!=='urban/capital.ts')return
  let code=replace(source,'if(streets.begin(eye,installed)){',`
    const test=globalThis.__skyFrame
    if(streets.begin(eye,installed)){
      const start=test&&performance.now()`)
  code=replace(code,'streets.end()',`streets.end()
    if(test){test.passes++;test.ms+=performance.now()-start}`)
  code=replace(code,'const vicinity=sectors.visible(eye,streets)',`
    const sample=globalThis.__skyFrame,hold=sample?.hold
    const vicinity=sectors.visible(eye,streets)`)
  // No seen=2 on this arm. The normal finish() releases old placements.
  // A sector beyond the bound cannot contribute any near deck or house.
  code=replace(code,'if(remote)for(const i of sector.streets)seen[i]=2',`
    if(hold&&!covered&&sector.nearest>7300){
      sample.skipped+=sector.streets.length-sector.special.length
      if(!sector.special.length)continue
    }else if(remote)for(const i of sector.streets)seen[i]=2`)
  code=replace(code,'remote?sector.special:sector.streets',
    '(remote||hold&&!covered&&sector.nearest>7300)?sector.special:sector.streets')
  return replace(code,'seen[i]=2\n          if(landmarks[i])',`
          if(hold)sample.skipped++
          else seen[i]=2
          if(landmarks[i])`)
}
export function skyPlugin(maps){
  const required=new Set(['urban/capital.ts','urban/batches.ts'])
  return {name:'sky-cost',enforce:'pre',
    transform(source,file){
      const name=file.replaceAll('\\','/').split('/src/sandbox/')[1]
      const code=skySource(name,source)
      if(!code)return
      required.delete(name)
      return maps?{code,map:maps.fixtureMap(source,code,file)}:code
    },
    buildEnd(error){if(!error&&required.size)throw Error('Missing '+[...required])}}
}
registerHooks({load(url,context,next){
  const result=next(url,context)
  if(url!==new URL('../renderer-fixture.mjs',import.meta.url).href)return result
  return {...result,source:'import {skyPlugin} from "./flight-study/sky-cost-build.mjs"\n'+
    replace(Buffer.from(result.source).toString(),'plugins:[fixture]','plugins:[fixture,skyPlugin(maps)]')}
}})
