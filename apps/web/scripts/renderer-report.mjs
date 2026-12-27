// Build a self-contained, offline replay index. No browser automation or
// renderer instrumentation is necessary to view an existing recording.
import { copyFileSync, readFileSync, readdirSync, writeFileSync, existsSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { flightIntervals } from './flight-paths.mjs'

export function replayIndex(dir,caption='Synthetic flight using the production renderer.'){
  const flights=[]
  for(const x of readdirSync(dir,{withFileTypes:true})){
    if(!x.isDirectory()||!/^[a-zA-Z0-9_-]+$/.test(x.name))continue
    const folder=x.name
    const src=join(dir,folder,'frames.json')
    if(!existsSync(src))continue
    const {site,params,frames,summary,viewport,faults,sheets}=JSON.parse(readFileSync(src,'utf8'))
    if(!frames?.length||!sheets?.total)continue
    if(sheets.total!==Math.ceil(frames.length/64))throw Error('Incomplete recording in '+folder)
    for(let i=0;i<sheets.total;i++)if(!existsSync(join(dir,folder,'frames-'+i+'.jpg')))throw Error('Missing sheet '+i)
    const d=summary?.delivery
    if(params.realtime&&d&&!d.phases&&frames.every(f=>Array.isArray(f.issues)))
      d.phases=flightIntervals(frames,0,d.budget)
    flights.push({caption,folder,site,params,viewport,faults,summary,
      frames:frames.map(({frame,at,ms,sim,alt,clearance,rise,hard,active,share,portShare,port,lighting,issues,requiredMetres,tiles})=>({
        frame,at,ms,sim,alt,clearance,rise,hard,active,share,portShare,port,lighting,issues,requiredMetres,
        tiles:tiles&&{covered:tiles.covered,metres:tiles.metres,focused:tiles.focused}
      }))})
  }
  if(!flights.length)return
  flights.sort((a,b)=>a.site.localeCompare(b.site))
  copyFileSync(new URL('./renderer-replay.html',import.meta.url),join(dir,'index.html'))
  writeFileSync(join(dir,'flights.js'),'window.flights='+JSON.stringify(flights).replaceAll('<','\\u003c')+';\n')
  console.log('Replay',join(dir,'index.html'),flights.length,'flights')
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  if(!process.argv[2])throw Error('Pass a directory of flight recordings')
  replayIndex(resolve(process.argv[2]),process.argv[3])
}
