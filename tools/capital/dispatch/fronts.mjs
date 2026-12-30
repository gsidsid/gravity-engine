import {library} from '../terrace/load.mjs'
const {clients}=await library('../urban/estates/ledger.ts')
const {businesses}=await library('merchants/diningLeases.ts')
const {merchant,publicOffice}=await library('merchants/shops.ts')
const {hasDining}=await library('merchants/diningPlan.ts')
const {trade}=await library('../urban/estates/tenants/windows.ts')
const visits={}
for(const [index,l] of clients.entries())for(const hand of [-1,1]){
  if(l.use===3&&hand===l.direction||hasDining(index,hand))continue
  const word=businesses[index]?.[hand===l.direction?0:1]
  const m=merchant('alpine',word)
  const start=l.use===0?4.589:[4.44,6.18,5.42,4.07][l.use]+(l.plan==='vault'?.71:0)+.272
  const end=l.size[0]-.6-(l.use===0?2.963:3.035)
  const w=end-start
  const tag=l.use+'/'+(publicOffice(word)?'public':m.business)
  ;(visits[tag]??=[]).push([index,hand,word,Math.round(w),trade(word)??''])
}
for(const [k,v] of Object.entries(visits))console.log(k,v.length,Math.min(...v.map(i=>i[3])),Math.max(...v.map(i=>i[3])),...new Set(v.map(i=>i[2]+(i[4]?'*':''))))
