// node scripts/flight-study/native-rate.mjs ROOT OUT ci-39 ci-41
// Fresh browser and native flight after a checkpoint restore. Count every
// submission and independently count those with a new craft position/time.
// Never mix two launch orders, builds or failed graphics sessions.
import {readFileSync,writeFileSync,mkdirSync,readdirSync} from 'node:fs'
import {isDeepStrictEqual as same} from 'node:util'
import {join,basename} from 'node:path'
import {pathToFileURL} from 'node:url'
import {checkEntry,courseEvidence,plansDuring,entryHeading} from './native-entry.mjs'
import {liveEvidence,pilotEvidence} from './wall-live.mjs'

const size=[1280,720],duration=4000
const need=(ok,why)=>{if(!ok)throw Error(why)}
const valid=(a,n)=>a?.length===n&&a.every(Number.isFinite)
const rounded=n=>Number(n.toFixed(2))
const read=(path,file)=>JSON.parse(readFileSync(join(path,file+'.json'),'utf8'))

export function auditEntry(host,source,side,site){
  const {build,cpu,cores,ram,version,platform,viewport,options,args}=host
  const l=structuredClone(source),{before,route,frames,start,restore,gpu,launch}=l
  const query={forest:'forest&day=7',city:'spaceport'}[site]
  const channel=options?.channel??'chromium'
  need(query&&basename(build)===side&&host.site===site&&host.warm===45&&options&&['chrome','chromium'].includes(channel)&&
    !options.software&&args?.includes('--use-angle=metal')&&platform==='darwin'&&host.duration===duration&&
    same([viewport.width,viewport.height],size)&&cpu&&cores>0&&ram>0&&version,'Wrong host or run')
  need(Array.isArray(l.errors)&&!l.errors.length,l.errors?.[0]||'Missing error record')
  need(l.mode==='native-entry'&&l.clock==='wall / native coast / submission'&&l.duration===duration&&l.done&&
    l.armed&&l.site===site&&l.query===query&&launch?.mission===query.split('&')[0]&&
    valid(launch.place,2)&&Number.isInteger(launch.seed)&&/Apple.*Metal/i.test(gpu)&&!/SwiftShader|software/i.test(gpu),
    'Wrong site, graphics or run state')
  need(route?.points?.length===121&&route.length===640&&Number.isFinite(start)&&restore?.received<=before?.ms&&
    before.ms<=start&&valid(before.eye,3)&&Number.isFinite(before.fov)&&route.points.every((p,i)=>
      Math.hypot(p.east-route.x-Math.cos(route.yaw)*i*160/30,p.south-route.z-Math.sin(route.yaw)*i*160/30)<.001),
    'Incomplete course')
  need(frames?.length&&frames.at(-1).ms>=start+duration&&frames.at(-2)?.ms<=start+duration&&
    [before,...frames].every(f=>same(f.output,size)&&same(f.render,size)&&valid(f.focus,2)&&f.calls>0&&Number.isFinite(f.ms)),
    'Missing frames or different resolution')
  checkEntry(l)
  const course=courseEvidence(l),wall=liveEvidence(l,duration,launch.mission)
  if(wall)wall.pilot=pilotEvidence(l,duration)
  need(!l.errors.length,l.errors[0])
  need(same(course,source.course)&&same(wall,source.wall)&&same(plansDuring(l),source.planSummary),
    'Timing, forecast or course differs from recorded frames')
  const inside=frames.filter(f=>f.ms<=start+duration)
  need(wall.incomplete===0&&inside.every(f=>site==='forest'?f.trees>0||f.branches>0:f.port&&f.cityExample>0),
    'Missing scene, lighting or terrain')
  const gaps=[],progress=[]
  let lastT=before.t,last=start,prior=start
  for(const r of inside){
    gaps.push(r.ms-prior)
    prior=r.ms
    if(r.t>lastT){
      progress.push(r.ms-last)
      last=r.ms
      lastT=r.t
    }
  }
  need(progress.length===wall.advancingUpdates,'Wrong moving frame count')
  const launchKey={query,launch,x:route.x,z:route.z,pitch:route.pitch,yaw:route.yaw,altitude:restore.altitude,
    focus:before.focus,eye:before.eye,fov:before.fov}
  const correction=entryHeading(host,l)
  if(site==='city')Object.assign(launchKey,{crosswindDeg:correction,velocity:before.velocity})
  const device={cpu,cores,ram,version,platform,gpu,viewport,channel}
  return {launchKey,device,summary:{fps:wall.updatesPerSecond,advancing:progress.length/4,pace:wall.simPerRealSecond,
    metres:course.alongM,wait:wall.pilot.roundTripMs.p50,slowest:Math.max(...progress,start+duration-last),
    p95:gaps.sort((a,b)=>a-b)[Math.ceil(.95*gaps.length)-1],missed:wall.deadline30.missed,
    pending:wall.pending,wheel:wall.wheel.map(w=>w.queueMs+w.responseMs),flight:course.metresPerSimSecond,
    plans:l.planSummary.posted,planMs:l.planSummary.outstandingMs,clearance:course.minClearanceM}}
}
export function decision(rows){
  const [a,b,c,d]=rows
  if(rows.length!==4||rows.some(r=>r.failure||!r.summary))return 'incomplete'
  if(!rows.every(r=>same(r.launchKey,a.launchKey)&&same(r.device,a.device)))return 'unmatched'
  if(rows.some(r=>r.summary.pending))return 'pending scenery'
  for(const k of ['fps','advancing','pace','metres']){
    const [x,y,z,w]=[a,b,c,d].map(r=>r.summary[k])
    const shift=Math.max(Math.abs(w-x),Math.abs(z-y))
    if(Math.min(y,z)-Math.max(x,w)<=shift)return 'unresolved'
  }
  if(b.summary.p95>a.summary.p95||c.summary.p95>d.summary.p95)return 'slower p95'
  return 'faster in both orders'
}
export function report(root,out,ids){
  const jobs=[]
  for(const run of ids)for(const dir of readdirSync(join(root,run)).sort()){
    const m=dir.match(/^reports-(entry|coast)-(forest|city)$/)
    if(!m)continue
    const control=m[1]==='entry'?'staged':'previous',site=m[2],name=run+' '+site+' / '+control
    const rows=['1-'+control,'1-trial','2-trial','2-'+control].map(key=>{
      const path=join(root,run,dir,key)
      try{return {key,...auditEntry(read(path,'host'),read(path,'entry'),key.split('-')[1],site)}}
      catch(e){return {key,failure:String(e.message).replaceAll('|','/').replace(/\s+/g,' ').slice(0,145)}}
    })
    jobs.push({name,run,site,control,rows,result:decision(rows)})
  }
  const lines=['# Native high-speed flight','',
    'Each 4 s session starts at the same restored launch pose for that course, with 160 m/s initial horizontal speed. It then coasts with real physics. Play and two wheel events are trusted browser inputs. Counts are submitted frames. New states count only submissions whose simulation clock advanced. A scene may animate or the camera may turn between physics updates.','',
    'The control is either main with the same hidden launch rehearsal (staged) or the previous trial. The four rows are in launch order. Every row needs the same device and launch pose to count as a group. Faster requires both candidates to beat both controls beyond their own repeat spread for submission rate, advancing rate, simulation pace and distance, with no slower paired p95 or pending scenery. Two pairs are a screen for large effects.','']
  for(const {name,result,rows} of jobs){
    const d=rows.find(r=>r.device)?.device
    lines.push('## '+name+' · '+result,'')
    if(rows.some(r=>r.launchKey?.crosswindDeg))
      lines.push('City crosswind entries start with the flight heading +2° from the surveyed line. The camera still faces along the original ±10 m corridor. Original and corrected launches cannot form a matched group.','')
    if(d)lines.push([d.cpu,d.cores+' logical CPUs',(d.ram/2**30).toFixed(1)+' GiB',d.channel+' '+d.version,d.gpu,'1280 × 720'].join(' · '),'')
    lines.push('| Launch | FPS | New states/s | Sim s/s | m covered | Pilot p50 ms | Longest wait for motion ms | Frame p95 ms | Missed / 120 | Pending | Wheel out / back ms |',
      '|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|')
    for(const {key,summary:r} of rows){
      const cols=r?[...[r.fps,r.advancing,r.pace,r.metres,r.wait,r.slowest,r.p95,r.missed,r.pending].map(rounded),r.wheel.map(Math.round).join(' / ')]:['failed',...Array(9).fill('—')]
      lines.push('| '+key+' | '+cols.join(' | ')+' |')
    }
    lines.push('')
    for(const r of rows)if(r.failure)lines.push('- '+r.key+' '+r.failure)
    lines.push('')
  }
  mkdirSync(out,{recursive:true})
  writeFileSync(join(out,'NATIVE.md'),lines.join('\n'))
  writeFileSync(join(out,'native.json'),JSON.stringify(jobs,null,2))
  return jobs
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  const [root,out,...ids]=process.argv.slice(2)
  for(const j of report(root,out,ids))console.log(j.name,j.result,j.rows.map(r=>r.failure||r.summary.fps))
}
