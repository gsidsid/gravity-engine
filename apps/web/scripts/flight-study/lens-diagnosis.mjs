// node scripts/flight-study/lens-diagnosis.mjs REPLAY_OR_ATTEMPT [--json FILE]
import {existsSync, readFileSync, readdirSync, writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {suiteReport} from './suite-report.mjs'

const {positionals,values}=parseArgs({allowPositionals:true,options:{json:{type:'string'}}})
if(positionals.length!==1)throw Error('Expected REPLAY_OR_ATTEMPT [--json FILE]')
const [root]=positionals
const read=path=>JSON.parse(readFileSync(path,'utf8'))
const attempts=existsSync(join(root,'manifest.json'))?['.']:readdirSync(root).filter(x=>/^attempt-\d+$/.test(x)).sort()
if(!attempts.length)throw Error('No attempt directories')
const repeat=join(root,'repeat.json'),loads=existsSync(repeat)?read(repeat).history:[]
const notes=[
  'Diagnostics only. Timing eligibility is unchanged. Each line pairs adjacent A and B launches at matched camera poses.',
  'F/R/D are B forecasts, requests re-ordered and promoted starts since pose zero. A request can be promoted repeatedly. No packet completions or addresses were recorded.',
  'Miss lists show pose and displayed grid metres. ? means no visibility proof. vN counts conservative projected bounds, not affected pixels.',
  'For each miss or dispatch the detail lists A/B waiting:wanted and elapsed ms since two poses earlier. 8 waiting is the in-flight cap. Wanted can contain duplicates. Full slots suggest pressure but cannot prove starvation.',
  'R and D list first observed counter changes by pose. Starts can occur between draws. A start observed on a miss is not proof the required group was served.',
]
const round=x=>Math.round(x*10)/10
const keys=['forecasts','reordered','dispatched']
function arm(dir,b,row){
  const {frames}=read(join(dir,b.key,row.id+'-'+row.pass+'.json'))
  const misses=new Set(b.evidence.unresolved.map(p=>p.i)),offscreen=new Set(b.evidence.offscreen)
  const initial=frames[0].tiles?.lensQueue
  if(b.arm==='B'&&!initial)throw Error('Missing B lensQueue for '+b.key+' '+row.id)
  return frames.map((f,i)=>{
    const t=f.tiles,q=t?.lensQueue,prev=frames[i-1]??f,from=frames[Math.max(0,i-2)]
    if(f.i!==i||!t||![t.wanted,t.waiting,t.metres].every(Number.isInteger))throw Error('Missing queue at '+i)
    if(!!q!==!!initial||q&&keys.some(k=>!Number.isSafeInteger(q[k])||q[k]<prev.tiles.lensQueue[k]))
      throw Error('Counter reset or invalid at '+b.key+' '+row.id+' '+i)
    const v=f.visibility,under=v?.tiles?.find(x=>x.under)
    return {i,range:round(f.range),eye:f.observer.map(round),dt:i?round(f.dt):null,
      elapsed:round(f.ms-frames[0].ms),priorMs:round(f.ms-from.ms),wanted:t.wanted,waiting:t.waiting,
      full:t.waiting===8&&t.wanted>0,metres:t.metres,miss:misses.has(i),offscreen:offscreen.has(i),
      reason:v?.reason,bounds:v&&!v.reason?v.visible:null,under:under&&[under.level,under.x,under.z,!!under.rect],
      delta:q&&Object.fromEntries(keys.map(k=>[k,q[k]-prev.tiles.lensQueue[k]]))}
  })
}
const sum=(rows,key)=>rows.reduce((n,f)=>n+f.delta[key],0)
const show=(rows,key)=>rows.filter(f=>f.delta[key]).map(f=>f.i+'+'+f.delta[key]).join(',')||'-'
const list=rows=>rows.filter(f=>f.miss).map(f=>f.i+'@'+f.metres+(f.bounds===null?'?':'v'+f.bounds)).join(',')||'-'
const snapshot=f=>f.waiting+':'+f.wanted+' '+f.priorMs
const results=[]
console.log(notes.join('\n'))
for(const attempt of attempts){
  const dir=join(root,attempt),score=suiteReport(dir)
  const load=loads.find(x=>x.runId===score.runId)?.state??'unknown'
  console.log('\n'+attempt+'   CPU '+load)
  for(const row of score.rows){
    if(row.errors.length||!row.blocks.length||row.blocks.length%4)
      throw Error('Invalid or unmatched '+row.id+' '+row.errors.join(', '))
    for(let j=0;j<row.blocks.length;j+=2){
      const pair=row.blocks.slice(j,j+2),order=pair.map(b=>b.arm).join('')
      if(!['AB','BA'].includes(order))throw Error('Unpaired launches')
      const [A,B]=['A','B'].map(label=>arm(dir,pair.find(b=>b.arm===label),row))
      const events=B.filter((b,i)=>b.miss||A[i].miss||b.delta.dispatched)
      const summary={counts:keys.map(k=>sum(B,k)),misses:[list(A),list(B)],
        full:[A,B].map(rows=>rows.filter(f=>f.full).length),
        fixed:B.filter((b,i)=>!b.miss&&A[i].miss).map(b=>b.i),
        new:B.filter((b,i)=>b.miss&&!A[i].miss).map(b=>b.i)}
      const {site,id,pass,status}=row
      results.push({attempt,load,site,id,pass,status,pair:j/2,order,summary,A,B})
      console.log(site+' '+id+'/'+pass+' #'+(j/2+1)+order+' '+status+' F/R/D '+summary.counts.join('/')+
        '  R '+show(B,'reordered')+' D '+show(B,'dispatched')+'  full '+summary.full.join('/')+
        '  misses '+summary.misses.join(' → '))
      if(events.length)console.log('  '+events.map(b=>b.i+' ['+snapshot(A[b.i])+' / '+snapshot(b)+']').join(' '))
    }
  }
}
if(values.json)writeFileSync(values.json,JSON.stringify({notes,results})+'\n')
