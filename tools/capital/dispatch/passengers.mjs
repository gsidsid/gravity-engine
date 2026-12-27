import fs from 'node:fs'
import { library } from '../terrace/load.mjs'
const {railway}=await library('mobility/metro.ts')
const {lines,pointOn}=await library('mobility/lines.ts')
const {streetPlan}=await library('projectors/plan.ts')
const {furnish,inventory}=await library('../urban/fittings.ts')
const {address}=await library('../urban/chart.ts')
const c=streetPlan(JSON.parse(fs.readFileSync(process.argv[2])).capital)
const theme=['alpine','badlands','ice'][c.gate[6]]
const plan=railway(c),{stops,walks,board,minutes,change}=plan
const kit=inventory(theme)
let debt=0,boarded=0,surface=0,houses=0,noStop=0,missing=0,long=0
const travel=[],trip=[],counts=new Map(),directions=[]
const file=process.argv[3]
for(const [i,w]of c.wards.entries()){
 const n=w[9],use=w[10],nearest=walks.nearest[i],stop=board[nearest]
 const time=stop>=0?minutes[stop]+walks.distance[i]/84:Infinity
 if(!isFinite(time))noStop+=n
 else if(time>60)long+=n
 houses+=n
 if(n)travel.push(walks.distance[i])
 for(let j=w[8];j<w[8]+n;j++){
  const a=address(c,j)
  if(!a[4])continue
  const eligible=(a[5]>=16&&a[5]<24)||(a[5]>=124&&a[5]<136)
  if(isFinite(time))boarded++
  else if(eligible)debt++
  if(eligible)trip.push(time)
 }
 if(!isFinite(time)&&n){
  const k=use+'-'+(walks.region[i]?'regional':'inner')
  counts.set(k,(counts.get(k)??0)+n)
  if(directions.length<8)directions.push([i,n,w[2],w[3],use,walks.links[i].length])
 }
}
const outer=[],urban=[]
for(const [i,stop] of stops.entries()){
 if(!i)continue
 let hop=i,steps=0
 while(hop>0&&steps++<1000)hop=change[hop]
 if(hop!==0)throw Error('station not on port line '+i)
 const w=c.wards[stop.ward],seat=walks.entrances.get(w)
 if(stop.ward>=0&&!seat.hall){
  surface++
  const entry=furnish(w,c,kit,true).filter(s=>s.piece.id==='metro street lift')
  if(entry.length!==1||entry[0].x!==seat.x||entry[0].z!==seat.z||entry[0].turn!==seat.turn)missing++
 }
 for(const r of stop.services)if(i>r.to&&r.mode!=='branch'&&['metro','express'].includes(r.mode))
  urban.push([stop.at,stops[r.to].at])
}
const pct=(rows,p)=>Math.round(rows.sort((a,b)=>a-b)[Math.floor(rows.length*p)])
console.log('unserved',Object.fromEntries(counts),'sample',directions)
const stats={theme,stations:stops.length,surface,physicalMiss:missing,addresses:houses,boarded,noStop,homes:trip.length,homesMissing:debt,long,wardCostM:[.5,.9,.99].map(k=>pct(travel,k)),homeTimes:[.5,.9,.99].map(k=>pct(trip,k))}
console.log(JSON.stringify(stats))
if(file)fs.writeFileSync(file,JSON.stringify({stats,urban,stops,minutes:[...minutes],change:[...change],corridors:lines(c).map(l=>({mode:l.mode,points:[pointOn(l,0),pointOn(l,l.length)]}))}))
if(missing||!stops.some(s=>s.services.some(l=>l.line==='P1')))process.exitCode=1
