// Hosted, Node 24. Same outbound homes as commute31. Separate the
// walk to the first ticket hall from the subsequent platform walks.
import {readFileSync,writeFileSync} from 'node:fs'
import {library} from '../terrace/load.mjs'
const {clients,estateIndex,familyLimit}=await library('../urban/estates/ledger.ts')
const {decodeSite}=await library('../simulation/sites.ts')
const {commuter}=await library('mobility/journey.ts')
const {address}=await library('../urban/chart.ts')
const {location,Queue}=await library('mobility/interchanges.ts')
const {mouth}=await library('mobility/doorways.ts')
const {acrossCourt,crossLink,duration}=await library('mobility/footsteps.ts')
const {min,max,hypot,round}=Math
const foot=legs=>legs.reduce((n,v)=>n+(v.mode==='walk'||v.mode==='bridge'?v.metres:0),0)
const metric=a=>[.5,.9,.95,.99,1].map(p=>round(a.slice().sort((a,b)=>a-b)[Math.floor((a.length-1)*p)]))
const N=+(process.env.N||192)
for(const file of process.argv.slice(2)){
 const raw=decodeSite(readFileSync(file,'utf8')).capital
 const plan=commuter(raw),{city,rail}=plan,{walks,stops,board}=rail
 const theme=['alpine','badlands','ice'][city.gate[6]]
 const homes=[],sectors=new Map(),rows=[],errors=[]
 const district=r=>city.districts?.find(d=>d[0]===r)
 const distance=(p,q)=>hypot(p[0]-q[0],p[2]-q[2])
 for(const [i,w] of city.wards.entries()){
   const r=walks.region[i]
   if(!sectors.has(r))sectors.set(r,{living:[],rest:[],stops:[],idx:[]})
   const q=sectors.get(r)
   if(board[i]>=0)q.stops.push(board[i])
   q.idx.push(i)
   for(let j=w[8];j<w[8]+w[9];j++){
     const [,,,,h,f]=address(city,j)
     if(!h)continue
     const home=f<3||((f>=16&&f<46||f>=124&&f<familyLimit)&&clients[estateIndex(f)]?.use===0)
     if(home){homes.push(j);q.living.push(j)}
     else q.rest.push(j)
   }
 }
 function check(j,rep){
   const trip=plan.journey(j,'port')
   if(!trip){errors.push([j,'no trip']);return}
   const {block:q,at}=plan.door(j),w=q.ward,r=walks.region[w]
   const k=trip.legs.findIndex(l=>l.stops!==undefined)
   const stop=k<0?-1:trip.legs[k].stops[0]
   const legs=trip.legs.filter(x=>x.ward!==undefined||x.crossing!==undefined)
   const approach=foot(legs),where=location(q.w,...at.point)
   const list=sectors.get(r).stops
   const near=list.reduce((v,s)=>min(v,distance(where,stops[s].at)),Infinity)
   const piece=(m,f)=>round(legs.reduce((t,l)=>t+(l.mode===m&&f(l)?l.metres:0),0))
   rows.push({j,rep,w,r,route:district(r)?.[5]??0,stops:list.length,stop,
    head:stops[stop]?.ward,nearest:walks.nearest[w],
    sec:round(trip.seconds),access:round(duration(legs)),walk:round(trip.walk),
    approach:round(approach),extra:round(trip.walk-approach),sills:legs.filter(v=>v.mode==='bridge').length,
    flat:round(near),survey:round(walks.distance[w]),
    pavement:piece('walk',()=>true),road:piece('bridge',l=>city.walks[l.crossing]?.[7]===0),
    deck:piece('bridge',l=>city.walks[l.crossing]?.[7]!==0)})
 }
 for(const [r,{living,rest}] of sectors){
   if(!r)continue
   const j=living[Math.floor(living.length/2)]??rest[0]
   if(j!==undefined)check(j,true)
 }
 for(let i=0;i<N;i++)check(homes[Math.floor((i+.35)*homes.length/N)],false)
 rows.sort((a,b)=>b.walk-a.walk)
 console.log('Sample',JSON.stringify({theme,N,n:rows.length,errors,doors:homes.length,
   walk:metric(rows.map(a=>a.walk)),access:metric(rows.map(a=>a.approach)),port:metric(rows.map(a=>a.extra))}))
 for(const [i,r] of rows.entries())if(i<10||(i<28&&r.walk>=1700))console.log('outlier',JSON.stringify(r))
 // Replay the actual cross-court visibility solver. Run separate exact
 // minimum walk and minimum clock searches over all installed entrances,
 // with one independent state per arrival sill. No 360 second window.
 function shortest(j,mode){
   const origin=plan.door(j)
   const heap=new Queue(),labels=[],best=new Map()
   const key=(ward,walk)=>ward+'/'+walk
   const entered=(b,a,path,via,prior)=>{
     const w=b.ward,code=key(w,via)
     const m=(prior?.m??0)+foot(path),t=(prior?.t??0)+duration(path)
     const cost=mode==='distance'?m:t
     if(cost>=(best.get(code)??Infinity))return
     best.set(code,cost);heap.add(cost,labels.length)
     labels.push({a,w,cost,code,m,t,via,prior})
   }
   entered(origin.block,origin.at,[],null,null)
   let answer=Infinity,record,visited=0,dead=0,blocked=0
   while(heap.list.length){
     const [cost,i]=heap.pop(),q=labels[i]
     if(cost>=answer)break
     if(cost!==best.get(q.code))continue
     visited++
     const b=plan.block(q.w)
     if(board[q.w]>=0&&b.entry){
       const last=acrossCourt(b,q.a,b.entry)
       if(last){
         const walk=q.m+last.metres,seconds=q.t+last.seconds
         const z=mode==='distance'?walk:seconds
         if(z<answer){
           answer=z
           const path=[]
           for(let at=q;at;at=at.prior)path.push(at.w)
           record={head:q.w,stop:board[q.w],walk:round(walk),seconds:round(seconds),wards:path.reverse()}
         }
       }else blocked++
     }
     for(const edge of walks.links[q.w]){
       if(edge.walk===q.via)continue
       const to=b.sills.get(edge.walk),step=to&&acrossCourt(b,q.a,to)
       if(!step){dead++;continue}
       const other=plan.block(edge.to),next=other.sills.get(edge.walk)
       const span=next&&crossLink(city,b,other,edge)
       if(!span){dead++;continue}
       entered(other,next,[step,...span],edge.walk,q)
     }
   }
   return {...record,visited,blocked,dead}
 }
 const worst=[],taken=new Set()
 for(const r of rows){
   if(taken.has(r.w)||worst.length>=8)continue
   if(worst.length>=4&&r.walk<1900)break
   taken.add(r.w)
   const trip=plan.journey(r.j,'port'),physical=shortest(r.j,'distance'),clock=shortest(r.j,'time')
   if(physical.walk>r.approach+1||clock.seconds>r.access+1||physical.stop==null)errors.push([r.j,'walk lower bound'])
   const stages=trip.legs.filter(l=>l.ward!==undefined||l.crossing!==undefined)
   const path=stages.map(l=>{
     const w=l.ward,q=w===undefined?undefined:city.wards[w]
     const direct=distance(l.path[0],l.path.at(-1))
     const crossing=city.walks[l.crossing]
     return q?{w,use:q[10],u:q[2],v:q[3],n:q[9],links:walks.links[w].length,
       metres:round(l.metres),chord:round(direct),door:board[w],near:walks.nearest[w],
       proxy:round(walks.distance[w])}:{id:l.crossing,type:crossing?.[7]??-1,kind:l.mode,
       metres:round(l.metres),chord:round(direct),width:crossing?.[6]}
   })
   const d=district(r.r),wards=sectors.get(r.r).idx
   const maxW=wards.reduce((a,b)=>walks.distance[a]>walks.distance[b]?a:b)
   const counts={}
   for(const i of wards){const use=city.wards[i][10];counts[use]=(counts[use]??0)+1}
   const out={...r,d,counts,maxW,maxDistance:round(walks.distance[maxW]),physical,clock,path}
   worst.push(out)
   console.log('bounds',JSON.stringify({j:r.j,d,counts,maxW,maxDistance:out.maxDistance,physical,clock}))
   if(worst.length<=2)console.log('legs',JSON.stringify(path))
 }
 if(process.env.SAVE==='1')writeFileSync(file.split('/').at(-1).replace('.json','-walk.json'),JSON.stringify({rows,worst}))
 if(errors.length){console.log('errors',errors.slice(0,8));process.exitCode=1}
}
