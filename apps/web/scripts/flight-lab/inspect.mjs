// Diagnostic profile only, in a separate pass from FPS and capture.
import {assetReader} from '../flight-study/spawn-cpu-report.mjs'
import {readFileSync,writeFileSync,readdirSync} from 'node:fs'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
export async function inspect({o,page,out,save}){
  if(!o.profile)return
  const session=await page.context().newCDPSession(page)
  await session.send('Performance.enable')
  await session.send('Profiler.enable')
  await session.send('Profiler.setSamplingInterval',{interval:750})
  await session.send('Profiler.start')
  page.stopInspection=async()=>{
    const {metrics}=await session.send('Performance.getMetrics')
    const {profile}=await session.send('Profiler.stop')
    const origin=metrics.find(m=>m.name==='NavigationStart')?.value
    save(out,'main.clock',{origin,assets:new URL(page.url()).origin})
    save(out,'main.cpuprofile',profile)
    await session.detach()
  }
}
const rank=(m,n=25)=>Object.entries(m).sort((a,b)=>b[1]-a[1]).slice(0,n)
function analyze({profile,clock,cells,build}){
  const {samples,nodes,timeDeltas}=profile
  const source=assetReader(build,clock.assets),at={},parent={}
  for(const {id,children=[],callFrame:f} of nodes){
    for(const c of children)parent[c]=id
    let loc
    try{loc=source(f)}catch{}
    at[id]=(loc?.original||loc?.generated||'')+' '+(loc?.name||f.functionName||'<anonymous>')
  }
  const readStack=new Map()
  function stack(i){
    if(!readStack.has(i)){
      const chain=[]
      for(let j=i;j;j=parent[j])chain.push(at[j])
      readStack.set(i,[...new Set(chain)])
    }
    return readStack.get(i)
  }
  let i=0,ms=profile.startTime*.001-1000*clock.origin
  const timeline=Array.from(samples,(node,k)=>({node,ms:ms+=timeDeltas[k]*.001}))
  const totals=[]
  for(const {frames,id} of cells){
    const inclusive={},own={},groups={}
    const add=(d,k)=>{d[k]=(d[k]||0)+1}
    for(let k=1;k<frames.length;k++){
      const f=frames[k],begin=frames[k-1].ms
      while(i<timeline.length&&timeline[i].ms<begin)i++
      for(;i<timeline.length&&timeline[i].ms<f.ms;i++){
        const {node,ms}=timeline[i],trace=stack(node)
        const phase=ms<f.ms-f.cpu?'outside':
          trace.some(l=>l.includes('view/surface.ts'))?'surface':
          trace.some(l=>l.includes('scene.pure.js')||l.includes('scene.js')||l.includes('renderingGroup.'))?'scene':'other'
        add(groups,phase);add(own,trace[0]);for(const line of trace)add(inclusive,line)
      }
    }
    totals.push({id,groups,own:rank(own,50),inclusive:rank(inclusive,100),ms:frames.at(-1).ms-frames[0].ms,steps:frames.length-1})
  }
  return totals
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const [build,root]=process.argv.slice(2)
  for(const name of readdirSync(root).filter(n=>n.match(/-\d+-\d+-[AB]$/))){
    const at=join(root,name),read=n=>JSON.parse(readFileSync(join(at,n+'.json')))
    const totals=analyze({build,cells:read('run').files.map(read),profile:read('main.cpuprofile'),clock:read('main.clock')})
    writeFileSync(join(at,'where.json'),JSON.stringify(totals))
    for(const c of totals)console.log(c.id,c.groups,c.own.slice(0,4))
  }
}
