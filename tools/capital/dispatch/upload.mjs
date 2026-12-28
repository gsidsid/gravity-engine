// Exercise exactly the buffer preparation that precedes worksMesh.
// A tiny transparent fitting in an opaque vehicle breaks its draw pass
// even when every incidence and winding test passes.
import {Works,library} from '../terrace/load.mjs'
const {prepareWorks}=await library('../port/prepared.ts')
const {fleet}=await library('../urban/fleet.ts')
const {control}=await library('interline/customs/index.ts')
const {maintenance}=await library('interline/maintenance.ts')
const themes=(process.env.THEMES??'alpine,ice,badlands').split(',')
let calls=0
for(const theme of themes)for(const lod of [0,1,2]){
  for(const id of [0,1,2,3,4,5,'toll','security','work']){
    const w=new Works()
    if(id==='work')maintenance(w,theme,lod)
    else if(typeof id==='string')control(w,theme,lod,id)
    else fleet(w,theme,id,lod)
    const g=prepareWorks(w,false,lod!==0)
    let b=g.next()
    while(!b.done)b=g.next()
    const {data,optical}=b.value
    if(!data.indices.length||data.position.length<3||optical||!data.position.every(Number.isFinite))throw Error('opaque '+theme+lod+id)
    console.log(theme,lod,id,data.indices.length/3,!!b.value.panel)
    calls++
  }
}
console.log({calls})
