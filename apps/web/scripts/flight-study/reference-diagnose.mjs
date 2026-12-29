// Node 24. Run on the same idle guest as the captures, never during a flight.
// node scripts/flight-study/reference-diagnose.mjs /tmp/reference.json [--cycles 2] [--trace]
// No game or score inputs. Changing the probe does not requalify any recordings.
import {spawnSync} from 'node:child_process'
import {writeFileSync} from 'node:fs'
import {registerHooks} from 'node:module'
import {cpus,platform,arch} from 'node:os'
import {setTimeout as pause} from 'node:timers/promises'
import {fileURLToPath} from 'node:url'
import {parseArgs} from 'node:util'

const {values,positionals:[output,...extra]}=parseArgs({allowPositionals:true,options:{
  cycles:{type:'string',default:'2'},trace:{type:'boolean'},child:{type:'string'}}})
const kinds=['spaced','packed','triples','sustained']
// Every method starts once per cycle. Every ordered pair occurs once as neighbors.
const order=i=>[0,1,3,2].map(d=>kinds[(i+d)%4])
const cpu=t=>(t.user+t.system)/1000
const median=a=>{const s=a.toSorted((a,b)=>a-b),n=s.length;return (s[(n-1)>>1]+s[n>>1])/2}
const sum=a=>a.reduce((s,v)=>s+v,0)
const rate=a=>1000*(a.length-2)/sum(a.toSorted((a,b)=>a-b).slice(1,-1))
const range=a=>({min:Math.min(...a),median:median(a),max:Math.max(...a),factor:Math.max(...a)/Math.min(...a)})

async function child(index){
  // Reuse the actual JIT kernel. The sole loader change exports its binding.
  const url=new URL('./suite-capacity.mjs',import.meta.url).href
  const hook=registerHooks({load(id,ctx,next){
    const loaded=next(id,ctx)
    return id===url?{...loaded,source:Buffer.from(loaded.source).toString()+'\nexport {sweep}\n'}:loaded
  }})
  const {version,calibrate,sweep,ticks,availability}=await import(url)
  hook.deregister()
  if(version!=='cpu-v3')throw Error('Review new calibration and setup before use')
  function measure(data){
    const at=performance.now(),t=process.threadCpuUsage()
    const checksum=sweep(data)
    const threadMs=cpu(process.threadCpuUsage())-cpu(t),wallMs=performance.now()-at
    if(!(threadMs>0&&wallMs>0))throw Error('Invalid clock')
    return {at,checksum,threadMs,wallMs}
  }
  async function variant(kind){
    const data=new Int32Array(65536)
    for(let i=0;i<data.length;i++)data[i]=Math.imul(i+1,7919)^(i>>2)
    const warm=[measure(data),measure(data)],checksum=warm[0].checksum
    const start=Date.now(),at=performance.now(),a=ticks(),base=process.cpuUsage(),points=[]
    // Packed versus spaced compares seven identical sweeps. Triples and sustained
    // compare 21, allowing a same-thread recovery test within each wake.
    for(let i=0;i<(kind==='packed'?7:21);i++){
      if(kind==='triples'&&i&&i%3===0)await pause(110)
      points.push(measure(data))
    }
    const b=ticks(),self=cpu(process.cpuUsage(base)),ms=performance.now()-at
    if([...warm,...points].some(p=>p.checksum!==checksum))throw Error('Mismatched kernel')
    return {start,end:Date.now(),checksum,ms,self,warm,points,available:availability(a,b,self,ms)}
  }
  const results=[]
  for(const kind of order(index)){
    if(results.length)await pause(225)
    if(values.trace)console.log('begin arm',kind)
    const run=kind==='spaced'?await calibrate():await variant(kind)
    const wall=run.points.map(p=>p.wallMs),cpuTime=run.points.map(p=>p.threadMs)
    const summary={rate:rate(wall),threadRate:rate(cpuTime),scheduled:sum(cpuTime)/sum(wall),
      firstMs:wall[0],lastMs:wall.at(-1),other:run.available?.busyFraction??null}
    if(kind==='triples'||kind==='sustained'){
      // Same index groups for both. Only triples has idle gaps after group 0.
      summary.laneMs=[0,1,2].map(k=>median(wall.filter((_,i)=>i>=3&&i%3===k)))
      summary.wakeRatio=median([3,6,9,12,15,18].map(i=>wall[i]/wall[i+2]))
    }
    if(kind==='spaced'&&Math.abs(summary.rate-run.rate)>1e-6)throw Error('Reference estimator changed')
    results.push({kind,summary,run})
  }
  return {index,pid:process.pid,version,results}
}

if(values.child!==undefined){
  console.log('@@result '+JSON.stringify(await child(Number(values.child))))
}else{
  const cycles=Number(values.cycles)
  if(!output||extra.length||!Number.isInteger(cycles)||cycles<1||cycles>10)
    throw Error('Expected a new output JSON path and optionally --cycles 1..10 or --trace')
  const host={platform:platform(),arch:arch(),node:process.version,model:cpus()[0]?.model,cores:cpus().length}
  const study={host,start:Date.now(),cycles,trace:!!values.trace,processes:[],complete:false}
  const save=flag=>writeFileSync(output,JSON.stringify(study,null,2)+'\n',{flag})
  save('wx')
  for(let i=0;i<4*cycles;i++){
    const args=values.trace?['--trace-opt','--trace-deopt']:[]
    args.push(fileURLToPath(import.meta.url),'--child',String(i))
    if(values.trace)args.push('--trace')
    const p=spawnSync(process.execPath,args,{timeout:30000,maxBuffer:8*1024*1024,encoding:'utf8'})
    const lines=(p.stdout??'').split('\n'),result=lines.find(t=>t.startsWith('@@result '))
    if(p.status!==0||!result){
      study.failed={index:i,status:p.status,signal:p.signal,error:String(p.error??p.stderr??''),tail:lines.slice(-12)}
      save('w')
      throw Error('Reference process failed at '+i+' (partial results saved)')
    }
    const row=JSON.parse(result.slice('@@result '.length))
    if(values.trace)row.events=lines.filter(t=>/begin arm|sweep|deoptimizing/.test(t)&&!t.startsWith('@@result '))
    study.processes.push(row)
    save('w')
    console.log(i,row.results.map(r=>r.kind+' '+r.summary.rate.toFixed(1)+'/s').join('  '))
  }
  const all=study.processes.flatMap(r=>r.results)
  if(new Set(all.map(v=>v.run.checksum)).size!==1)throw Error('Checksums differ')
  study.byMethod=Object.fromEntries(kinds.map(kind=>{
    const runs=all.filter(r=>r.kind===kind).map(r=>r.summary)
    return [kind,Object.fromEntries(['rate','threadRate','scheduled','wakeRatio'].filter(k=>k in runs[0])
      .map(k=>[k,range(runs.map(r=>r[k]))]))]
  }))
  study.end=Date.now()
  study.complete=true
  save('w')
  console.log(JSON.stringify(study.byMethod))
}
