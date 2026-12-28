import {readFileSync} from 'node:fs'
import {library} from '../terrace/load.mjs'
const {circulation,accessLots}=await library('access/routes.ts')
const {address}=await library('../urban/chart.ts')
const {clients,estateIndex}=await library('../urban/estates/ledger.ts')
const {courtEntries}=await library('courtyards/parcels.ts')
const {commissionsForStreet}=await library('../urban/commons/commission.ts')
const {branchPlan}=await library('branches/survey.ts')
const {reserves}=await library('mobility/survey.ts')
const {reservePiers}=await library('../urban/motorways/section.ts')
const {retired}=await library('projectors/plan.ts')
const {plazaPlan}=await library('projectors/survey.ts')
for(const file of process.argv.slice(2)){
 const {capital:c}=JSON.parse(readFileSync(file))
 const plots=plazaPlan(c),foyers=branchPlan(c)
 const alternatives={}
 const bins={},counts={},missing=[],banks={},selection=commissionsForStreet()
 let n=0,fail=0,missingRoad=0,long=0,deep=0,drive=0,total=0,walkDrive=0
 for(const [wi,w] of c.wards.entries()){
  if(w[10]<4||w[10]>=12)continue
  const {paths,openings}=circulation(c,w)
  const l=accessLots(c,w)
  for(let i=w[8];i<w[8]+w[9];i++){
   const a=address(c,i),[x,z,u,v,h,f,k,t]=a
   const plot=plots.at.get(w)
   if(!h||(plot&&retired(plot,i)))continue
   if(f===35||f===37)alternatives[f+'-'+k]=(alternatives[f+'-'+k]||0)+1
   const active=paths.filter(p=>p.address===i)
   if(f>=82&&f<=89){
     const e=selection(w,a)
     const has=courtEntries(f,e).some(r=>r.kind==='drive')
     if(has&&t%2===0){
       total++
       if(!active.some(p=>p.source==='commons'&&p.kind==='drive')){missingRoad++; if(missing.length<11)missing.push(['no road',wi,i,t,x,z,u,v,f,e])}
     }
   }
   if(f>=16&&f<46||f>=124){
    const id=estateIndex(f),b=clients[id]
    if([16,19,20,21].includes(id)||b.front?.some(x=>/(CREDIT|BANK|TRADING|LAW|EXCHANGE|RESERVE)/.test(x)))banks[id]=(banks[id]||0)+1
   }
   n++
   if(!active.some(p=>p.kind!=='drive')){
     const posts=[];reservePiers(c,w,posts); if(fail<6)console.log('recess',JSON.stringify({wi,i,w,a,l:l.map(({x,z,u,v})=>[x,z,u,v]),posts,rail:reserves(c,w)}))
     fail++; bins[f]=(bins[f]||0)+1
     if(missing.length<10)missing.push([wi,i,t,x,z,u,v,f,k])
   }
  }
  for(const p of paths){
    const slot=p.source+'.'+p.kind
    counts[slot]=(counts[slot]||0)+1
    if(p.kind==='drive'){drive++; if(p.steps[0][0]!==p.steps[1][0])walkDrive++}
    if(p.steps.length>2)deep++
    const [a,b]=p.steps[0],[x,z]=p.steps.at(-1)
    if(Math.hypot(a-x,b-z)>24)long++
  }
 }
 console.log('bank rooms',foyers.size,alternatives,'both gates',Array.from(foyers.values()).filter(x=>circulation(c,x.ward).paths.filter(y=>y.source==='branch').length===2).length)
 console.log(file,{addresses:n,fail,deep,long,drive,walkDrive,total,missingRoad},'routes',counts,'banks',banks,'families missing',bins)
 if(fail||walkDrive||missingRoad||foyers.size!==20)process.exitCode=1
 if(missing.length)console.log('examples',JSON.stringify(missing))
}
