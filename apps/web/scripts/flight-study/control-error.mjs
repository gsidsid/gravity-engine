// node scripts/flight-study/control-error.mjs --out OUT CAMPAIGN...
// Purely retrospective. No treatment contrasts, fitted coefficients or gates.
import {existsSync,mkdirSync,readdirSync,readFileSync,realpathSync,statSync,writeFileSync} from 'node:fs'
import {basename,dirname,join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {isDeepStrictEqual as same,parseArgs} from 'node:util'
import {createHash} from 'node:crypto'

const digest=/^[a-f0-9]{64}$/, uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/
const id=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex')
const positive=x=>Number.isFinite(x)&&x>0
const keys=['A1','B1','B2','A2']
const absLog=x=>100*Math.abs(Math.log(x))
const median=xs=>{
  const a=xs.toSorted((x,y)=>x-y),i=Math.floor(a.length/2)
  return a.length%2?a[i]:(a[i-1]+a[i])/2
}

// Predict a cost multiplier. Rates and shares are capacities. The separate
// post-flight Chromium references already measure elapsed milliseconds.
// "during" contains runner CPU and quantities divided by flight frame count.
// Never use these (including residual host load) as independent predictors.
function signals(x){
  const s={}
  for(const k of ['before','after']){
    const p=x[k]??{}
    for(const name of ['rate','scheduledRate','scheduling'])
      if(positive(p[name]))s[k+'.'+name]=1/p[name]
    if(Number.isFinite(p.busy)&&p.busy>=0&&p.busy<1)s[k+'.idle']=1/(1-p.busy)
  }
  if(x.referenceStatus==='ok')for(const k of ['cpu','light','fragment','vertex'])
    if(positive(x.reference?.[k]))s['post.'+k]=x.reference[k]
  return s
}

export function compareControl(a,b){
  const ratio=b.ms/a.ms,raw=absLog(ratio),checks={}
  const x=a.load,y=b.load
  if(x&&y&&x.version&&x.node&&Number.isFinite(x.checksum)&&positive(x.cores)&&
    ['version','node','cores','checksum'].every(k=>x[k]===y[k])){
    const first=signals(x),second=signals(y)
    for(const [key,v] of Object.entries(first)){
      const predicted=second[key]/v
      if(!positive(predicted))continue
      const residual=ratio/predicted,error=absLog(residual)
      checks[key]={predicted,residual,error,degradation:error-raw,
        missMs:Math.abs(b.ms-a.ms*predicted)}
    }
  }
  return {ratio,raw,absMs:Math.abs(b.ms-a.ms),checks}
}

function describe(rows){
  const summarize=key=>{
    const sample=key?rows.filter(r=>r.checks[key]):rows
    const raw=sample.map(r=>r.raw),after=key?sample.map(r=>r.checks[key].error):raw
    const change=after.map((v,i)=>v-raw[i])
    const large=100*Math.log(1.05)
    return {n:after.length,rawMedian:median(raw),median:median(after),max:Math.max(...after),
      meanChange:change.reduce((s,x)=>s+x,0)/after.length,medianChange:median(change),
      worse:change.filter(d=>d>1e-9).length,better:change.filter(d=>d< -1e-9).length,
      rawLarge:raw.filter(x=>x>=large).length,large:after.filter(x=>x>=large).length,
      introduced:after.filter((x,i)=>x>=large&&raw[i]<large).length,
      removed:after.filter((x,i)=>x<large&&raw[i]>=large).length}
  }
  return {raw:summarize(),...Object.fromEntries([...new Set(rows.flatMap(r=>Object.keys(r.checks)))].map(k=>[k,summarize(k)]))}
}

function issues(data,cell,measure){
  const rows=cell.rows??[],d=data.device
  if(rows.length!==4||rows.some((r,i)=>r?.key!==keys[i]||r.arm!==keys[i][0]))return 'invalid ABBA order'
  if(!digest.test(data.scorerId)||!d?.[3]||!positive(d[4])||!d[6]||!d[10])return 'missing device or scorer'
  if(measure){
    if(measure.scorerId!==data.scorerId||measure.rows?.length!==4)return 'scorer or companion mismatch'
  }else if(!data.current||!data.comparison?.provenance)return 'need sibling measure.json to verify unmatched campaign'
  let prior,previous
  const seen=new Set()
  for(const [i,r] of rows.entries()){
    const m=measure?.rows[i]
    if(r.error||!r.summary)continue
    if(!uuid.test(r.runId)||!uuid.test(r.session)||!digest.test(r.buildId)||r.foreground!==true||
      !positive(r.startedAt)||!positive(r.endedAt)||!(r.endedAt-r.startedAt>=r.summary.duration)||
      !r.launchKey?.capacity||r.launchKey.site!==cell.site||r.launchKey.mode!==cell.id||
      r.launchKey.duration!==r.summary.duration||!positive(r.summary.duration)||
      !positive(r.ms)||!positive(r.fps)||Math.abs(r.ms*r.fps-1000)>1e-5||
      r.fps!==r.summary.submissionsPerSecond||Math.abs(r.fps*r.summary.duration/1000-r.summary.updates)>1e-5||
      !Number.isInteger(r.summary.updates)||typeof r.summary.zoom?.complete!=='boolean')return 'invalid live evidence'
    if(measure){
      const z=m?.device
      if(!z||m.order!==r.key||m.scorerId!==data.scorerId||!digest.test(m.identity)||
        !positive(z.viewport?.width)||!positive(z.viewport?.height)||!z.channel||
        !same([z.platform,z.cpu,z.cores,z.ram,z.version,z.args,z.headed,z.gpu],[d[0],...d.slice(3,9),d[10]])||
        !['session','runId','foreground','startedAt','endedAt','launchKey','buildId','summary','window'].every(k=>same(m[k],r[k])))
        return 'companion evidence mismatch'
      if(prior&&!same(z,previous.device))return 'device mismatch'
      if(seen.has(m.identity))return 'duplicate capture'
      seen.add(m.identity)
    }
    if(seen.has(r.runId))return 'duplicate run'
    seen.add(r.runId)
    if(prior&&(prior.session!==r.session||!same(prior.launchKey,r.launchKey)||r.startedAt<prior.endedAt))
      return 'unmatched campaign, launch or host order'
    prior=r;previous=m
  }
}

function snapshot(r){
  const s=r?.summary
  if(!s||r.error)return {failure:/context.lost|lost.context/i.test(r?.error)?'context loss':
    /zoom|wheel/i.test(r?.error)?'zoom failure':r?.error?'aborted':'missing capture'}
  return {ms:r.ms,p95:s.p95Ms,miss30:s.at30?.missed,miss60:s.at60?.missed,metres:s.metres,pace:s.pace,
    zoom:s.zoom?.complete,load:r.load?.version??null,reference:r.load?.referenceStatus??null}
}

export function controlError(records){
  const pairs=[],skipped=[],groups=new Map(),hosts=new Map(),known=new Set()
  for(const {name,data,measure,reason} of records){
    if(reason||data?.kind!=='live'||data.cells?.length!==1){
      skipped.push({name,reason:reason??'not a single live campaign'});continue
    }
    const cell=data.cells[0],rows=cell.rows??[]
    const reject=issues(data,cell,measure)
    for(const [i,j] of [[0,3],[1,2]]){
      const a=rows[i],b=rows[j]
      const item={name,pair:keys[i]+'→'+keys[j],site:cell.site,route:cell.id,status:cell.status,scorer:data.scorerId,
        device:data.device?.[3],readings:[snapshot(a),snapshot(b)]}
      pairs.push(item)
      const why=reject||item.readings.some(v=>v.failure)&&'aborted or missing launch'||
        a.buildId!==b.buildId&&'different binaries'||[a,b].some(r=>known.has(r.runId))&&'repeated input run'
      if(why){item.excluded=why;continue}
      for(const r of [a,b])known.add(r.runId)
      const device=measure?.rows[i].device??data.device
      const guest=id([data.scorerId,device]),stratum=id([guest,a.launchKey])
      item.stratum=stratum
      item.guest=guest
      item.buildId=a.buildId
      item.zoomComplete=item.readings.every(v=>v.zoom===true)
      Object.assign(item,compareControl(a,b))
      const label={guest,scorer:data.scorerId,device:data.device[3],cores:data.device[4],version:data.device[6],viewport:device.viewport}
      if(!hosts.has(guest))hosts.set(guest,{...label,rows:[]})
      if(!groups.has(stratum))groups.set(stratum,{...label,stratum,site:cell.site,route:cell.id,duration:a.launchKey.duration,rows:[]})
      hosts.get(guest).rows.push(item)
      groups.get(stratum).rows.push(item)
    }
  }
  const aggregate=({rows,...meta})=>{
    const complete=rows.filter(r=>r.zoomComplete)
    return {...meta,launches:new Set(rows.map(r=>r.stratum)).size,
      all:describe(rows),zoomComplete:complete.length?describe(complete):null}
  }
  return {diagnostic:true,skipped,pairs,byDevice:Array.from(hosts.values(),aggregate),strata:Array.from(groups.values(),aggregate)}
}

const fmt=x=>Number.isFinite(x)?x.toFixed(2):'–'
const line=xs=>'| '+xs.join(' | ')+' |'
export function markdown({strata,byDevice,pairs,skipped}){
  const text=['# Same-build repeat error','',
    'Each row compares two fresh launches of one binary within one session. A spans both middle runs. B repeats immediately. No A/B treatment effects or fitted terms enter this report. Device labels describe the guest. They cannot establish exclusive access to hardware.','',
    'Cost is milliseconds per submission. The observed ratio is second divided by first. Each rate, CPU scheduling share or idle share predicts an inverse ratio. Each post-flight browser CPU or GPU duration predicts a direct ratio. The corrected ratio divides observed by predicted. Post-flight readings may reflect the flight itself. No in-flight CPU or frame counts enter the predictors.','',
    'Error is 100 × absolute natural log of the ratio, symmetric in launch order. The mean change averages corrected minus raw error within pairs. Positive means worse. Large means a factor of 1.05 in either direction, used only for counting repeat variation. Missing signals have no prediction. Every signal uses its own matched raw denominator.','',
    'All verified repeats include unfinished zooms and valid arms of interrupted campaigns. The separate completed-zoom table shows sensitivity. Check distance, missed deadlines and campaign status before interpreting the spread. This diagnostic cannot certify a speedup, display cadence or equivalent workload.','',
    '## Launch ledger','',
    line(['Campaign','Route','Pair','Group','ms per submission','Miss 30 / 60 Hz','Metres','Zoom','Raw error','Campaign result or exclusion']),
    '|---|---|---|---|---:|---:|---:|---|---:|---|']
  for(const p of pairs){
    const show=fn=>p.readings.map(r=>r.failure||fn(r)).join(' → ')
    text.push(line([p.name,p.site+' '+p.route,p.pair,p.stratum?.slice(0,7)??'–',show(r=>fmt(r.ms)),
      show(r=>(r.miss30??'–')+' / '+(r.miss60??'–')),show(r=>fmt(r.metres)),show(r=>r.zoom?'ok':'incomplete'),
      fmt(p.raw),[p.status,p.excluded].filter(Boolean).join(' · ')]))
  }
  text.push('','## Device and scorer summaries','',
    'These summaries combine errors across routes only to describe noise. Each verified repeat contributes once, even for interrupted campaigns. No rates or frame times are averaged. A single launch configuration appears in the route section only.')
  for(const g of [...byDevice.filter(h=>h.launches>1),...strata]){
    const title=g.stratum?[g.stratum.slice(0,7),g.site,g.route,g.duration/1000+' s']:
      [g.guest.slice(0,7),g.launches+' launch configurations']
    text.push('','## '+title.join(' · '),'',
      [g.device,g.cores+' CPUs',g.version,g.viewport&&g.viewport.width+'×'+g.viewport.height,'scorer '+g.scorer.slice(0,10)].filter(Boolean).join(' · '))
    for(const [name,table] of [['All repeats',g.all],['Both zooms complete',g.zoomComplete]]){
      if(!table||table!==g.all&&table.raw.n===g.all.raw.n)continue
      text.push('','### '+name,'',line(['Signal','Pairs','Raw median','Median','Max','Mean change','Better / worse','Large raw → after','New / resolved']),
        '|---|---:|---:|---:|---:|---:|---:|---:|---:|')
      for(const [signal,r] of Object.entries(table))
        text.push(line([signal,r.n,fmt(r.rawMedian),fmt(r.median),fmt(r.max),fmt(r.meanChange),
          r.better+' / '+r.worse,r.rawLarge+' → '+r.large,r.introduced+' / '+r.removed]))
    }
  }
  if(skipped.length)text.push('','## Other inputs','',...skipped.map(r=>'- '+r.name+' · '+r.reason))
  return text.join('\n')+'\n'
}

export function readCampaigns(paths){
  const records=[],files=new Set()
  const read=f=>JSON.parse(readFileSync(f,'utf8'))
  function find(file){
    if(statSync(file).isDirectory()){
      for(const d of readdirSync(file,{withFileTypes:true}))
        if(d.isDirectory()&&!d.name.startsWith('.')&&d.name!=='node_modules'||d.isFile()&&d.name==='load.json')find(join(file,d.name))
      return
    }
    if(basename(file)!=='load.json')throw Error('Expected campaign directories or load.json files')
    const parent=dirname(file),run=basename(parent)==='pressure'?dirname(parent):parent
    const name=basename(dirname(run))+'/'+basename(run)
    if(files.has(file)){records.push({name,reason:'repeated file'});return}
    files.add(file)
    const companion=join(run,'measure.json')
    try{records.push({name,data:read(file),measure:existsSync(companion)?read(companion):undefined})}
    catch{records.push({name,reason:'unreadable load or measure file'})}
  }
  for(const root of paths){
    const before=records.length
    find(realpathSync(root))
    if(records.length===before)records.push({name:basename(root),reason:'no load.json found'})
  }
  return records
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const {values:{out},positionals}=parseArgs({options:{out:{type:'string'}},allowPositionals:true})
  if(!out||!positionals.length)throw Error('Expected --out OUT CAMPAIGN... or --out OUT LOAD.json...')
  const result=controlError(readCampaigns(positionals))
  mkdirSync(out,{recursive:true})
  writeFileSync(join(out,'control-error.json'),JSON.stringify(result,null,2))
  writeFileSync(join(out,'control-error.md'),markdown(result))
  console.log(result.pairs.filter(p=>p.stratum).length,'of',result.pairs.length,'repeat pairs verified in',result.strata.length,'strata')
  if(!result.strata.length)process.exitCode=1
}
