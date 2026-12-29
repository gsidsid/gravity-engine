// Optional Darwin diagnostic, outside the browser lifetime. No scoring or retries.
// node scripts/flight-study/guest-attribution.mjs OUT.json --seconds 8
import {spawn} from 'node:child_process'
import {writeFileSync} from 'node:fs'
import {cpus} from 'node:os'
import {setTimeout as pause} from 'node:timers/promises'
import {parseArgs} from 'node:util'
import {cpuTime,systemDelta} from './suite-pressure.mjs'

const categories=['spotlight','chrome','metal','kernel','display','security','maintenance',
  'dev-tools','runner','observer','other']
function bucket(name){
  const base=name.slice(name.lastIndexOf('/')+1).toLowerCase()
  if(/^(mds|mds_stores|mds_scan|mdworker(_shared|_single)?|mdwrite|corespotlightd|spotlight|spotlightknowledged)$/.test(base))return 'spotlight'
  if(/^(google chrome|chromium|chrome|headlessshell|chrome-headless-shell)( |$)|^chrome_crashpad_handler$/.test(base))return 'chrome'
  if(/^(com\.apple\.)?(mtlcompilerservice|metalcompilerservice|agxcompilerservice|metalfe|metal|metal-link)$/.test(base))return 'metal'
  if(base==='kernel_task')return 'kernel'
  if(/^(windowserver|displaypolicyd|corebrightnessd)$/.test(base))return 'display'
  if(/^(syspolicyd|trustd|amfid|xprotect.*|tccd|securityd|taskgated|codesign)$/.test(base))return 'security'
  if(/^(softwareupdated|installd|backupd|cloudd|photoanalysisd|duetexpertd|analyticsd|logd|diagnosticd|assetcache|mobileassetd)$/.test(base))return 'maintenance'
  if(/^(runner\.(listener|worker|pluginhost)|actions-runner|runsvc)$/.test(base))return 'runner'
  if(/^(node|npm|pnpm|swift|swift-frontend|xcodebuild|xcbuildservice|clang|clang\+\+|rustc|cargo|git|git-remote-https|tar|zstd|esbuild|python3?(\.\d+)?)$/.test(base))return 'dev-tools'
  return 'other'
}

// comm contains the executable path. Never request command arguments,
// inherit stderr, retain a process table on disk or publish a raw error.
function snapshot(){
  return new Promise(resolve=>{
    const child=spawn('/bin/ps',['-axo','pid=,time=,comm='],{
      stdio:['ignore','pipe','ignore'],env:{LC_ALL:'C',PATH:'/usr/bin:/bin'}})
    let text=''
    child.on('error',()=>resolve(null))
    child.stdout.setEncoding('utf8')
    child.stdout.on('data',s=>{text+=s})
    child.stdout.on('error',()=>resolve(null))
    child.on('close',status=>resolve(status===0?{text,sampler:child.pid}:null))
  })
}

function table(raw,counts){
  const rows=new Map()
  for(const line of raw.text.split('\n')){
    if(!line.trim())continue
    const m=/^\s*(\d+)\s+(\S+)\s+(.+?)\s*$/.exec(line)
    const time=m&&cpuTime(m[2])
    if(!time){counts.malformed++;continue}
    const id=Number(m[1]),name=m[3]
    if(id===raw.sampler)continue
    if(!Number.isSafeInteger(id)||rows.has(id)){
      counts.malformed++
      rows.set(id,null)
      continue
    }
    if(/^(\?+|-|<defunct>)$/.test(name)){counts.hidden++;continue}
    rows.set(id,{name,ms:time.ms})
  }
  return rows.size?rows:null
}

/** Only unchanged identities contribute. Short-lived work, hidden services
 * and the sampler cost can remain in the guest tick residual. Identity by
 * PID and executable cannot detect PID reuse with the same executable. */
export async function guestAttribution({seconds=8,read=snapshot,clock=()=>performance.now(),
  sleep=pause,ticks=cpus,self=process.pid}={}){
  if(!Number.isInteger(seconds)||seconds<1||seconds>120)throw Error('Expected 1 to 120 whole seconds')
  const usage=Object.fromEntries(categories.map(k=>[k,0]))
  const counts={queries:0,failed:0,malformed:0,hidden:0,joins:0,exits:0,changed:0,resets:0,matched:0}
  let maxQueryMs=0,coveredMs=0
  async function sample(){
    const begin=clock()
    let rows=null
    counts.queries++
    try{
      const raw=await read()
      if(raw)rows=table(raw,counts)
    }catch{} // Closed set of diagnostics only.
    if(!rows)counts.failed++
    const system=ticks(),at=clock()
    maxQueryMs=Math.max(maxQueryMs,at-begin)
    return {rows,system,at}
  }
  let previous=await sample()
  const start=previous.at,first=previous.system
  for(let i=1;i<=seconds;i++){
    const delay=start+1000*i-clock()
    if(delay<0&&i<seconds)continue
    if(delay>0)await sleep(delay)
    const after=await sample(),a=previous.rows,b=after.rows
    if(a&&b){
      coveredMs+=after.at-previous.at
      for(const [id,next] of b){
        if(!next)continue
        const old=a.get(id)
        if(!old){counts.joins++;continue}
        if(next.name!==old.name){counts.changed++;continue}
        if(next.ms<old.ms){counts.resets++;continue}
        counts.matched++
        usage[id===self?'observer':bucket(next.name)]+=next.ms-old.ms
      }
      for(const id of a.keys())if(!b.has(id))counts.exits++
    }
    previous=after
    if(after.at-start>=seconds*1000)break
  }
  const elapsedMs=previous.at-start,delta=systemDelta(first,previous.system)
  const total=delta&&delta.busyMs+delta.idleMs
  const coverage=total>0&&elapsedMs>0?total/(delta.cpus*elapsedMs):null
  const valid=coverage!=null&&coverage>=.72&&coverage<=1.28
  const visibleMs=Object.values(usage).reduce((x,y)=>x+y,0)
  // Keep over-counts visible. Individual processes are normally rounded to
  // 10 ms, and the process table and host tick edges are not simultaneous.
  const unknown=valid?Math.max(0,delta.busyMs-visibleMs):null
  const excessMs=valid?Math.max(0,visibleMs-delta.busyMs):null
  const cpuMs={...usage,unknown,idle:valid?delta.idleMs:null}
  return {version:'darwin-categories-v1',seconds,elapsedMs,coveredMs,maxQueryMs,counts,
    status:!valid?'invalid-ticks':counts.failed||counts.malformed||counts.hidden||!counts.matched?'partial':'observed',
    ticks:delta&&{...delta,coverage,busyFraction:valid?delta.busyMs/total:null},cpuMs,excessMs,
    cores:Object.fromEntries(Object.entries(cpuMs).map(([k,v])=>[k,v==null||!(elapsedMs>0)?null:v/elapsedMs]))}
}

if(import.meta.main){
  try{
    const {values,positionals}=parseArgs({allowPositionals:true,options:{seconds:{type:'string',default:'8'}}})
    if(positionals.length!==1||process.platform!=='darwin')throw Error()
    const report=await guestAttribution({seconds:Number(values.seconds)})
    writeFileSync(positionals[0],JSON.stringify(report,null,2)+'\n',{flag:'wx'})
    console.log(JSON.stringify(report))
  }catch{
    console.error('Darwin only. Use guest-attribution.mjs NEW.json --seconds 8 (1 to 120).')
    process.exitCode=1
  }
}
