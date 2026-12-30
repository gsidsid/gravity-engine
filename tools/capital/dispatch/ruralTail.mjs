// Diagnostic only. Match commute31's exact home sample and its district
// median sample, preserving the accepted public walking and bridge geometry.
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {library} from '../terrace/load.mjs'
const {clients,estateIndex,familyLimit}=await library('../urban/estates/ledger.ts')
const {decodeSite}=await library('../simulation/sites.ts')
const {commuter}=await library('mobility/journey.ts')
const {address}=await library('../urban/chart.ts')
const {relative}=await library('mobility/doorways.ts')
const rounded=(a)=>a.map(t=>+t.toFixed(2))
for (const file of process.argv.slice(2)) {
  const raw=decodeSite(readFileSync(file,'utf8')).capital
  const plan=commuter(raw),{city,rail}=plan,{walks:w,board}=rail
  const theme=['alpine','badlands','ice'][city.gate[6]]
  const districts=new Map(),homes=[],demand=new Map(),uses=new Map()
  for (const [i,a] of city.wards.entries()) {
    const r=w.region[i]
    if(!districts.has(r))districts.set(r,{living:[],rest:[],stairs:[],max:0,tail:0,maxWard:0,leases:0})
    const q=districts.get(r)
    if(board[i]>=0)q.stairs.push([i,board[i]])
    if(a[9]&&w.distance[i]>q.max){q.max=w.distance[i];q.maxWard=i}
    if(a[9]&&w.distance[i]>2400)q.tail+=a[9]
    q.leases+=a[9]
    for(let j=a[8];j<a[8]+a[9];j++){
      const [,,,,h,f]=address(city,j)
      if(!h)continue
      const home=f<3||((f>=16&&f<46||f>=124&&f<familyLimit)&&clients[estateIndex(f)]?.use===0)
      if(home){homes.push(j);q.living.push(j)}else q.rest.push(j)
    }
  }
  for(const [r,q] of districts){
    if(r)demand.set(q.living[Math.floor(q.living.length/2)]??q.rest[0],'region')
    const spec=city.districts?.find(d=>d[0]===r)
    const use=spec?.[5]??-1
    const row=uses.get(use)??[0,0,0,0,0]
    row[0]++;row[1]+=q.stairs.length;row[2]+=q.leases;row[3]+=q.tail;row[4]=Math.max(row[4],Math.round(q.max))
    uses.set(use,row)
  }
  const n=+(process.env.N||96)
  for(let i=0;i<n;i++)demand.set(homes[Math.floor((i+.35)*homes.length/n)],'home')
  const ranked=[]
  for(const [id,pick] of demand){
    const o=plan.door(id)
    const trip=plan.journey(id,'port')
    assert.ok(o&&trip)
    const a=o.block.ward,r=w.region[a],spec=city.districts?.find(d=>d[0]===r)
    let foot=0,bridge=0,court=0,longest=0,first=-1,rs=0
    for(const [j,t] of trip.legs.entries()){
      if(t.mode==='walk'||t.mode==='bridge'){
        if(t.mode==='bridge')bridge+=t.metres
        if(t.ward!==undefined)court+=t.metres
        if(first>=0)rs+=t.metres
        foot+=t.metres
        longest=Math.max(longest,t.metres)
      }
      if(t.line&&first<0)first=j
    }
    assert.ok(Math.abs(foot-trip.walk)<1e-4)
    ranked.push({id,pick,a,r,t:spec?.[5],stairs:districts.get(r).stairs.length,
      legs:first,nearest:w.nearest[a],grid:Math.round(w.distance[a]),
      walk:Math.round(foot),cross:Math.round(bridge),street:Math.round(court),
      onTransfer:Math.round(rs),long:Math.round(longest),mins:Math.round(trip.seconds/60)})
  }
  ranked.sort((a,b)=>b.walk-a.walk)
  console.log('district summary [districts,entries,leases,>2400m leases,max distance estimate]',JSON.stringify(Object.fromEntries(uses)))
  console.log('worst sample',JSON.stringify({theme,n:ranked.length,ranked:ranked.slice(0,9)}))
  for(const {id,r,a,walk} of ranked.slice(0,3)){
    if(walk<1550&&id!==ranked[0].id)continue
    const q=districts.get(r),spec=city.districts?.find(d=>d[0]===r)
    const detail={id,r,spec,stairs:q.stairs.slice(0,9),leases:q.leases,exposed:q.tail,
      board:[w.nearest[a],Math.round(w.distance[a])],job:address(city,id).slice(5,7)}
    console.log('district',JSON.stringify(detail))
    const trip=plan.journey(id,'port')
    for(const t of trip.legs){
      if(t.line){console.log('first line',t.mode,t.line,t.stops);break}
      const k=t.crossing,v=t.ward,where=v===undefined?null:city.wards[v]
      const link=k<0?['connector']:city.walks[k]
      const row=[t.mode,Math.round(t.metres),Math.round(t.seconds),v,k,
        where?rounded([where[0],where[1],where[2],where[3],where[4],where[9],where[10],w.distance[v],w.nearest[v],board[v]]):
          link&&k>=0?rounded(link.slice(0,8)):link,
        where?rounded(relative(where,t.path[0])):rounded(t.path[0]),
        where?rounded(relative(where,t.path.at(-1))):rounded(t.path.at(-1))]
      console.log(JSON.stringify(row))
    }
  }
}
