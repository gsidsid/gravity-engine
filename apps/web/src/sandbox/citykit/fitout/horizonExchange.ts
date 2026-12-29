import type { Wall } from '../../urban/commons/district'
import { Z } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { type Edge, airGap, horizonEdge, joint, clamp, lead } from './horizonEdge'

const honey=metal.optic(0xf9cd8b)
const bronze=metal.satin(0xa07952)

// Service cupboard above the dining room. Louvres remain inside the
// frame of the original air intake. The inboard weather cheek opens to
// the balcony, with an oil trap hung underneath the upper cassette.
function outlet(e:Edge,x:number,y:number,w:number,h:number) {
  const {box,blade,cover,alloy,edge,paint,fine}=e
  box(airGap,x,y,.104,w+.123,h,.428)
  for(const s of [-1,1]){
    const u=x+s*(w*.5-.147)
    box(cover,u,y,.311,.298,h+.131,.794)
    if(fine)box(edge,u+.041,y,.733,.124,h-.392,.136)
  }
  const span=w*.5-.181
  const n=fine?7:4
  for(let i=0;i<n;i++){
    const a=y-h*.5+.548+(h-1.21)*i/(n-1)
    blade(x-span,x+span,a,.197,.947,i<3?paint:alloy,.171)
  }
  box(lead,x,y-h*.5+.172,.435,w+.131,.389,1.035)
  blade(x-w*.5-.12,x+w*.5+.134,y+h*.5+.074,-.093,1.323,edge)
  if(!fine)return
  for(const s of [-1,1]){
    box(lead,x+span*.433*s,y,.866,.095,h-.255,.298)
    box(clamp,x+span*.433*s,y-h*.5+.233,1.031,.245,.186,.157)
  }
}

// Three individual ceiling rafts. Canted silver returns catch the light
// from the recessed brass channels. Keep the dark ends of each channel
// open so the lining reads as a separate fitted object from pavement.
function raft(e:Edge,l:number,r:number,y:number,hang:number,turn:number) {
  const {box,blade,strut,alloy,cover,edge,fine}=e
  const w=r-l,x=(l+r)*.5
  const lip=turn>0?.912:1.179
  const low=y-hang
  box(airGap,x,low,-.279,w,.274,2.114)
  blade(l-.049,r+.074,low+.062,.426,lip,turn>0?alloy:cover,.037)
  box(bronze,x,low-.139,-.049,w-.273,.13,1.122)
  const n=Math.max(1,Math.floor(w/3.4))
  for(let j=0;j<n;j++) {
    const u=l+w*(j+.5)/n
    box(lead,u,low-.222,.105,w/n-.579,.096,.406)
    if(fine)box(honey,u,low-.258,.193,w/n-.815,.067,.164)
  }
  for(const s of [-1,1]) {
    const u=x+s*(w*.5-.434)
    strut(lead,[u,y+.146,-.387],[u,low+.016,.632],.107,.121)
    if(!fine)continue
    box(clamp,u,y+.092,-.308,.191,.313,.219)
    box(edge,u,low+.157,.576,.174,.231,.309)
  }
  if(!fine)return
  for(let i=0;i<5;i++)
    box(cover,x,low-.181,-.428-i*.181,w-.175,.129,.083)
}

// Recessed secondary entrance bays on the return wall have no public
// door. The rails bear within the window well. No bolt or cheek projects
// onto the pavement, including the two low, deeply set service plates.
function sideHall(e:Edge,w:number,lintel:number) {
  const {box,edge,cover,paint,fine}=e
  const l=-w+1.571,r=w-1.571
  box(airGap,0,lintel-.273,.193,w*2-.42,.701,.669)
  box(edge,0,lintel-.526,.576,w*2-.609,.171,.263)
  const floor=.048
  const upper=lintel-.566
  const pitch=(r-l-.456)/8
  for(const k of [0,3,5,8]){
    const x=l+.228+pitch*k
    box(paint,x,(floor+upper)*.5,-.791,.338,upper-floor+.041,1.069)
    box(lead,x,upper-.531,-.325,.378,.709,.442)
    box(cover,x,.598,-.478,.451,1.143,.797)
    if(!fine)continue
    box(airGap,x,(upper+1.18)*.5,-.252,.153,upper-1.31,.068)
    box(edge,x+.088,(upper+1.16)*.5,-.251,.069,upper-1.43,.098)
    box(lead,x,.919,-.047,.301,.339,.091)
    box(clamp,x,.994,-.006,.194,.052,.011)
  }
  const start=l+.228
  raft(e,start+.436,start+pitch*3-.376,upper,.679,1)
  raft(e,start+pitch*3+.359,start+pitch*5-.344,upper,.454,-1)
  raft(e,start+pitch*5+.394,r-.615,upper,.66,1)
}

function supper(e:Edge,w:Wall,low:number,high:number,l:number,r:number) {
  const {box,blade,cover,edge,fine,alloy,paint}=e
  const width=r-l
  const riser=l+width*.331,west=w.cos>.99
  const y=(low+high)*.5
  const shoulder=w.w-r
  const slot=Math.min(3.932,width*.094)
  outlet(e,riser,y,slot,high-low-.777)
  // The office and kitchen require different amounts of shade.
  // Both foreheads share the same ceramic sill behind them.
  for(const [a,b] of [[l+.293,riser-slot*.5-.202],[riser+slot*.5+.191,r-.377]]){
    const x=(a+b)*.5, length=b-a
    box(airGap,x,y-.181,.012,length-.146,.461,.586)
    box(cover,x,y-.177,.321,length-.213,.309,.298)
    blade(a,b,y-.289,.098,west?1.576:1.946,alloy,.14)
    if(!fine)continue
    const n=Math.ceil(length/4.181)
    for(let i=0;i<n;i++){
      const q=a+length*(i+.5)/n
      box(paint,q,y-.276,.493,length/n-.107,.185,.207)
      box(edge,q,y-.196,.581,length/n-.219,.072,.127)
      e.strut(lead,[q,y-.863,.014],[q,y-.321,1.153],.103,.146)
    }
  }
  const x=w.w-shoulder*.489
  box(airGap,x,y,.068,shoulder*.662,high-low+.661,.29)
  box(cover,x-.146,y,.203,shoulder*.492,high-low+.282,.223)
  for(const k of [-1,1]) {
    const a=x+k*shoulder*.248
    box(alloy,a,y,.307,.251,high-low+.427,.479)
    if(fine)box(edge,a+.084,y,.551,.092,high-low+.044,.09)
  }
  if(fine)e.access(x,y-.611,.279,shoulder*.388,3.537,paint)
  if(!west)sideHall(e,w.w,w.b.streetHead)
  // Clamp landing and drainage apron at roof level.
  box(airGap,0,high+.616,.198,w.w*2-.592,.546,.684)
  blade(-w.w+.088,w.w-.104,high+.713,.265,1.381,edge)
  if(fine)for(let j=0;j<6;j++){
    const x=w.w*((j+.5)/3-1)
    box(lead,x,high+.478,.574,w.w/3-.135,.221,.168)
    box(clamp,x-.219,high+.541,.661,.164,.327,.101)
  }
}

// Harbour service tower. Individual folded slip covers deliver the
// vertical load to the same built-in spine at each group of landings.
function stair(e:Edge,wall:Wall,l:number,r:number,low:number,high:number) {
  const {box,alloy,cover,edge,paint,blade,fine}=e
  const front=wall.cos>.99, w=wall.w
  const x=front?(r+w)*.5:(l-w)*.5
  const width=(front?w-r:l+w)*.823
  const h=high-low, centre=(low+high)*.5
  box(airGap,x,centre,.23,width,h+.381,.761)
  const u=x+width*.272
  box(cover,u,centre,.634,width*.314,h+.121,.461)
  box(edge,u-width*.124,centre,.889,.181,h-.448,.19)
  const rise=h/5
  for(let i=0;i<5;i++){
    const y=low+rise*(i+.5)
    box(i===2?alloy:paint,x-width*.171,y,.749,width*.574,rise-.184,.571)
    box(lead,x,y+rise*.5-.615,.861,width+.187,.371,1.137)
    if(!fine)continue
    box(joint,x-width*.148,y+.282,1.012,width*.481,3.673,.166)
    for(let k=0;k<4;k++){
      const a=x-width*.148
      blade(a-width*.227,a+width*.227,y-1.08+k*.84,.994,1.864,alloy,.157)
    }
  }
  // Staggered mechanical landings across the residential wing.
  const span=r-l
  for(const [i,from,to] of [[1,.057,.392],[2,.417,.921],[3,.138,.624],[4,.47,.981]]){
    const a=l+from*span,b=l+to*span,y=low+i*rise
    box(airGap,(a+b)*.5,y,-wall.reach*.5+.081,b-a-.209,.328,wall.reach+.264)
    blade(a,b,y+.082,.108,1.501,cover)
    if(fine)box(edge,(a+b)*.5,y-.133,.221,b-a-.247,.097,.199)
  }
}

export function horizonExchange(w:Wall) {
  const {d,b,i,reach}=w
  const shop=b.name==='THE MESS'
  const housing=b.index===1
  if(!shop&&!housing || i!==0 && i!==(shop?1:3))return
  const e=horizonEdge(d.g,d.ice?'ice':d.dry?'badlands':'alpine',d.fine?2:d.mid?1:0,[0,0,0],Z)
  const front=i===0
  if(!d.mid){
    const y=b.top-.771
    e.box(airGap,0,y,.148,w.w*2-.512,.74,.493)
    e.box(e.alloy,0,y+.122,.383,w.w*2-.761,.227,.342)
    if(shop)e.box(e.cover,0,b.streetHead-.32,.147,w.w*2-.867,.486,.539)
    else {
      const a=(w.w-2.831)*(front?1:-1)
      e.box(e.cover,a,(b.top+b.lo)*.5,.114,1.231,b.top-b.lo-.824,.431)
    }
    return
  }
  const l=-w.w+Math.max(reach,front?1.238:shop?1.238:2*w.w*(d.ice?.253:d.dry?.227:.186))
  const r=w.w-Math.max(reach,front?w.w*(shop?.222:.288):shop?2*w.w*(d.ice?.253:d.dry?.227:.186):1.238)
  const low=b.streetHead+(b.lo?1.322:.679),high=b.top-1.127
  if(shop)supper(e,w,low,high,l,r)
  else stair(e,w,l,r,low,high)
}
