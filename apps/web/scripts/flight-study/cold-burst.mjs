// Read both historical passive cold.json archives and new matched arms:
// node scripts/flight-study/cold-burst.mjs a/cold.json b/cold.json ...
// node scripts/flight-study/cold-burst.mjs --verify a/cold.json b/cold.json ...
import {readFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'

const distinct=list=>[...new Set(list.filter(v=>v!=null))]
export function reflectedBurst(trace){
  const {programs,first,burst}=trace
  const fragment=r=>{
    const shaders=programs[r.program]?.shaders??[]
    return shaders.find(s=>s?.name?.startsWith('fragment:'))??shaders.at(-1)
  }
  const trigger=first.find(r=>r.target==='cube'&&r.count>0&&r.copies>0&&fragment(r)?.flags.includes('TILED'))
  if(!trigger)return null
  const {frame,op}=trigger
  const before=first.filter(r=>r.op<op&&r.count>0&&r.copies>0)
  const fresh=first.filter(r=>r.frame===frame&&r.op>op&&r.count>0&&r.copies>0)
  const full=r=>r.target==='mrt'&&r.count>3&&r.copies>0&&!r.scissor&&
    fragment(r)?.flags.some(k=>k==='CITY_INTERIOR'||k.startsWith('PORT_FINISH='))
  const started=fresh.filter(full)
  const seen=new Set(before.filter(r=>r.target==='mrt').map(r=>r.program))
  const ids=distinct(started.map(r=>r.program))
  const describe=r=>({id:r.program,op:r.op,material:r.material,paint:r.paint,
    fragment:fragment(r)?.length,flags:fragment(r)?.flags,earlierMRT:seen.has(r.program)})
  const frameRows=burst?.batch.draws
  const cityDraws=frameRows?.filter(r=>r.op>op&&full(r))
  const gate=trace.gates.find(g=>g.frame===frame&&g.op>=op)
  const primary=before.some(r=>r.target==='mrt'&&r.program===trigger.program)
  // JS can first observe a driver loss after a successful fence poll. Do
  // not treat this as a loss proven to have originated at the last draw.
  const loss=trace.status==='lost'?trace.end:null
  const failure=loss&&{frame:loss.frame,ms:loss.ms,
    stage:loss.detail?.stage==='after'&&loss.op===op&&loss.retired===op-1?'isolated':
      !gate?'before-fence':gate.completed==null?'pending-fence':
      loss.frame===frame+1?'next-frame':'later',
    afterGateMs:gate?.completed!=null?loss.ms-gate.completed:null}
  return {frame,op,trigger:describe(trigger),scissor:trigger.scissor,count:trigger.count,
    copies:trigger.copies,side:trigger.side,viewport:trigger.viewport,primary,firstUses:fresh.length,
    firstFull:ids.length,previouslyRehearsed:ids.filter(p=>seen.has(p)).length,
    newMrtPrograms:ids.filter(p=>!seen.has(p)).length,otherFirstUses:fresh.length-started.length,
    firstMaterials:burst?distinct(started.map(r=>r.material)).length:null,
    programs:started.map(describe),materialNames:distinct(started.map(r=>r.paint)),
    totalCityDraws:cityDraws?.length,totalCityPrograms:cityDraws&&distinct(cityDraws.map(r=>r.program)).length,
    totalCityMaterials:cityDraws&&distinct(cityDraws.map(r=>r.material)).length,
    unidentified:cityDraws?.filter(r=>r.material==null).length,
    frameCompiles:burst?.batch.compiles,frameLinks:burst?.batch.links,
    gateWait:gate?.waitMs,gateMs:gate?.ms,entered:trigger.ms,issued:trigger.issued,
    checks:burst?.checks,phaseMs:gate?.completed!=null?gate.completed-trigger.ms:null,failure}
}

export function checkBurst(trace,mode){
  const b=reflectedBurst(trace),errors=[]
  if(!b||!trace.burst)return ['No recorded reflected terrain rehearsal']
  const {burst}=trace
  if(mode!==burst.mode||burst.trigger.op!==b.op||burst.frame!==b.frame||!burst.watching||
    b.side!==0||b.count!==3||b.copies!==1||b.scissor?.join()!=='0,0,1,1'||
    !['TILED','GLOBE','SURVEY_AXIS'].every(flag=>b.trigger.flags?.includes(flag))||
    b.trigger.flags.some(k=>['NO_DESERT_TILE','ALPINE_TILE','DUNE_TILE'].includes(k)))
    errors.push('Unexpected terrain or camera rehearsal')
  const [prior,split]=b.checks,after=mode==='cube-after'
  if(prior?.stage!=='prior'||!prior.passed||prior.through!==b.op-1||b.checks.length!==2||
    split?.stage!==(after?'after':'before')||split.through!==b.op-Number(!after)||trace.checkpoints!==2)
    errors.push('Wrong GPU checkpoint placement')
  if(!errors.length&&!split.passed){
    // A treatment that dies inside the isolated command cannot go on to
    // submit the city. Preserve this as a different outcome.
    if(!after||trace.status!=='lost'||trace.end?.retired!==b.op-1||trace.end?.op!==b.op||
      trace.end?.detail?.stage!=='after')errors.push('Failed checkpoint without isolated terrain loss')
    return errors
  }
  if(!burst.submitted||!b.gateMs||b.frameCompiles!==0||b.frameLinks!==0)
    errors.push('Missing submission or concurrent shader compilation/link')
  if(!b.firstFull||!b.totalCityDraws||!b.totalCityMaterials||b.unidentified)
    errors.push('Missing city material evidence')
  return errors
}

// Compare adjacent AB or BA pairs on a single machine. Incomplete exposure
// or failure before the intervention cannot count as a treatment success.
export function verifyPair(a,b){
  const errors=[]
  for(const [i,log] of [a,b].entries()){
    const mode=log.options?.mode
    if(!log.trace||!['cube-before','cube-after'].includes(mode)||!['ready','lost'].includes(log.trace.status)){
      errors.push('Missing matched arm '+i)
      continue
    }
    errors.push(...checkBurst(log.trace,mode).map(s=>i+' '+s))
  }
  if(errors.length)return errors
  if(a.options.mode===b.options.mode||a.site!=='city'||b.site!=='city'||a.version!==b.version||
     a.trace.renderer!==b.trace.renderer||a.build!==b.build||a.viewport.width!==b.viewport.width||
     a.viewport.height!==b.viewport.height||a.options.post!==b.options.post)errors.push('Incompatible launch pair')
  const x=reflectedBurst(a.trace),y=reflectedBurst(b.trace)
  const identity=d=>[d.fragment,d.flags]
  const same=(x,y)=>JSON.stringify(x)===JSON.stringify(y)
  if(!same(identity(x.trigger),identity(y.trigger))||!same(x.viewport,y.viewport))
    errors.push('Mismatched cube shader or target')
  if(x.primary!==y.primary)errors.push('Different prior terrain rehearsal')
  if(x.checks[1]?.passed&&y.checks[1]?.passed){
    if(!same(x.programs.map(identity),y.programs.map(identity)))errors.push('Different first-full port program sequence')
    if(!same(x.programs.map(p=>p.earlierMRT),y.programs.map(p=>p.earlierMRT)))errors.push('Different prior port rehearsals')
    if(x.firstMaterials!==y.firstMaterials)errors.push('Different first-use material count')
    if(x.totalCityPrograms!==y.totalCityPrograms||x.totalCityMaterials!==y.totalCityMaterials||
       x.totalCityDraws!==y.totalCityDraws)errors.push('Different concurrent port workload')
  }
  return errors
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const args=process.argv.slice(2),verify=args.includes('--verify')
  const files=args.filter(f=>f!=='--verify')
  if(!files.length||verify&&files.length%2)throw Error('Pass one cold.json per launch, paired when using --verify')
  let prior
  for(const file of files){
    const log=JSON.parse(readFileSync(file,'utf8'))
    const b=log.trace&&reflectedBurst(log.trace)
    console.log(JSON.stringify({file,status:log.trace?.status,mode:log.options.mode,...b,programs:undefined}))
    if(!verify)continue
    if(prior){
      const errors=verifyPair(prior,log)
      console.log('Pair',errors.length?'inconclusive':'matched',errors)
      if(errors.length)process.exitCode=1
      prior=undefined
    }else prior=log
  }
}
