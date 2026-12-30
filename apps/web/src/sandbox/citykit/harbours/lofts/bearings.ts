import { type Yard, sides, ink, rib, zinc } from '../../../urban/admiralty/works'
import type { V, Coating } from '../../../vessel/geometry'
import { sweep } from '../../../urban/terminal/profiles'
import { pad, weld, cast, slab, lamp } from '../../fabric/armour'
import { returnWall } from '../reveal'
import { type Book, interval } from '../plan'
import { brass, shell, gum, fir, nickel, porcelain, strip, path, sight, hatch, rail, gallery } from './fabric'

// Bearing level, x/z, full section and clipped arris. The lowest
// station on every root is on a measured flat of the old weather deck.
// Keep the smaller lower section through the existing plant height.
type Section=[number,number,number,number,number,number]
type Web=Section[]
const left:Web=[
  [493,-1189,-980,72,72,9],[501,-1189,-980,72,72,9],
  [509,-1189,-980,58,59,7],[539,-1189,-980,58,59,7],
  [580,-1216,-980,134,69,12],[595,-1216,-980,145,69,12],
]
const right:Web=[
  [493,-805,-981,72,72,9],[502,-805,-981,72,72,9],
  [516,-805,-981,57,56,8],[542,-805,-981,57,56,8],
  [578,-792,-981,123,73,8],[595,-792,-981,132,73,8],
]
const hoist:Web=[
  [368,-389,-952,28,68,5],[379,-389,-952,28,68,5],
  [396,-390,-956,39,74,6],[481,-390,-956,39,74,6],
  [525,-402,-962,77,87,12],[573,-402,-962,77,87,12],
  [595,-402,-967,124,91,12],
]
const reefer:Web=[
  [463,-390,-938,30,39,4],[503,-401,-915,54,71,6],
  [556,-444,-836,82,72,7],[596,-459,-798,112,119,16],
  [611,-459,-798,126,130,17],
]
const tongue:Web=[
  [350.7,571,-797,30,130,6],[361,571,-797,30,130,6],
  [376,571,-797,25,114,5],[421,571,-797,25,114,5],
  [503,565,-781,85,117,7],[566,551,-764,248,134,13],
  [586,551,-764,264,134,13],
]
const south:Web=[
  [350.7,1050,-712,169,10,2],[358,1050,-712,169,10,2],
  [382,1050,-710,146,26,3],[486,1050,-710,146,26,3],
  [531,1045,-704,213,39,5],[584,1045,-704,213,39,5],
]
const north:Web=[
  [350.7,1050,-892,169,8,1.6],[356,1050,-892,169,8,1.6],
  [383,1050,-890,133,21,3],[413,1050,-890,133,21,3],
  [502,1050,-848,130,27,4],[539,1050,-819,166,48,5],
  [584,1050,-815,166,48,5],
]
const lift:Web=[
  [350.7,1219,-787,10,94,2],[359,1219,-787,10,94,2],
  [397,1219,-787,34,78,4],[522,1219,-787,34,78,4],
  [548,1219,-782,49,108,6],[588,1219,-782,49,108,6],
]
const shoe:Web=[
  [363,1559,-773,20,124,3],[370,1559,-773,20,124,3],
  [385,1559,-773,15,111,3],[449,1559,-773,15,111,3],
  [506,1559,-784,58,98,5],[563,1571,-811,195,51,8],
  [589,1571,-811,198,51,8],
]

// Split at changes of slope. The taper and the open space between
// spreader arms remain legible to the proximity scanner.
function volumes(rows:Web) {
  return rows.slice(1).map(([h,x,z,w,b],i)=>{
    const [y,u,v,l,a]=rows[i]
    return interval(Math.min(x-w/2,u-l/2)-.25,Math.max(x+w/2,u+l/2)+.25,
      Math.min(z-b/2,v-a/2)-.8,Math.max(z+b/2,v+a/2)+.8,y-(i===0?.2:0),h+.23)
  })
}
// The bearings pick up their load at different heights. Stream each
// freestanding leg separately from the head above it. Keep the two
// shear arches as single assemblies because they share a crossbar.
export function weatherLegs(book:Book){
  book('carrier springing',[
    ...volumes(left),...volumes(right),interval(-1221,-758,-955,-928.66,512,541)
  ],west)
  book('carrier brake',[
    ...volumes(hoist),...volumes(reefer),interval(-419,-364,-926,-900,395,491)
  ],brake)
  book('rail springing',[
    ...volumes(north),...volumes(south),
    interval(953,1146,-712,-677,376,513),interval(965,1140,-889,-716,474,506)
  ],east)
  book('rail tongue',[...volumes(tongue),interval(537,579,-858,-737,370,438)],railTongue)
  book('remote guide',[...volumes(lift),interval(1230,1243,-826,-747,391,526)],guide)
  book('rail bearing',volumes(shoe),d=>web(d,shoe,d.spine,shell))
}

function web(d:Yard,rows:Web,p:Coating,m:Coating) {
  const shape=rows.map(([y,x,z,w,b,k],i):V[]=>{
    const a=x-w*.5,c=x+w*.5,v=z-b*.5,r=z+b*.5,h=y-(i===0?.197:0)
    return [[a+k,h,v],[c-k,h,v],[c,h,v+k],[c,h,r-k],
      [c-k,h,r],[a+k,h,r],[a,h,r-k],[a,h,v+k]]
  })
  sweep(d.g,shape,[p,nickel,m,d.lip,p,d.lip,m,nickel],cast)
  if(!d.mid)return
  const [lo,x,z,a,b]=rows[0]
  // Keeper and witness marks fit inside the plate. Their spacing
  // follows the splice size, not the number of floors above.
  for(const s of sides){
    const u=x+s*(a*.5-Math.min(3,a*.137))
    for(const t of sides){
      const v=z+t*(b*.5-Math.min(3,b*.175))
      d.box(weld,u,lo+1.34,v,Math.min(6.17,a*.29),2.22,Math.min(6.17,b*.37),.19)
    }
  }
  const [h,f,r,w,l,c]=rows.at(-1)!
  pad(d,f,r,w-.16,l-.2,h-4.6,h+.21,c,ink,.441)
  for(const side of sides){
    const z0=r+side*(l*.5-.1)
    d.box(d.service,f,h-3.93,z0,w-2*c,3.94,1.04,.197)
    if(!d.fine)continue
    for(const s of sides)for(let j=0;j<4;j++){
      const x=f+s*(w*.5-c-1.019-j*1.783)
      d.t.pipe(zinc,[x,h-4,z0],[x,h-4,z0+side*.836],.317,7)
    }
  }
}

function west(d:Yard) {
  web(d,left,d.spine,porcelain)
  web(d,right,d.spine,shell)
  // Glazing looks out between the two turbine bands. This pressurised
  // passage ends in the flank of each web and leaves the fans open.
  pad(d,-996,-942,438,22,512,517.77,3.71,cast,.79)
  pad(d,-996,-942,437,21,516,537,2.54,fir,.93)
  pad(d,-996,-942,440,22,535,540.68,3.5,d.hull,.517)
  gallery(d,-995,526.48,-930.176,317,14.15,66)
  path(d,-1151,-836,535.383,-930.924,5,lamp)
}

function brake(d:Yard) {
  const {box,mid}=d
  web(d,hoist,rib,shell)
  web(d,reefer,porcelain,d.spine)
  // The lift brake and its two brass runners occupy the straight return.
  slab(d,[-390,428,31,65,3],-920,-914.7,ink,1.24,d.lip)
  for(const s of sides){
    const x=-390+8.47*s
    box(brass,x,428,-914.27,2.53,60,2.21)
    if(mid)for(let j=0;j<4;j++)box(weld,x,406+j*16,-914.79,4.84,4.76,3.89,.33)
  }
  slab(d,[-390,435,27.3,36.3,3.17],-916,-906.1,fir,1.53,nickel)
  strip(d,-390,449,-906.27,14.8,sight,.195)
  if(!mid)return
  box(rib,-390,421,-905.65,24.78,.784,8.92)
  hatch(d,-388,421.392,-906.1,'B4')
  rail(d,-401,-379,421.392,-901.63)
}

function east(d:Yard) {
  const {t,box,mid,fine}=d
  web(d,south,d.spine,d.service)
  web(d,north,shell,rib)
  // Shear bridge above the baggage roof. A full 120 m of air
  // separates its clerestory from the new walk.
  pad(d,1051,-780,148,128,474,479,7,d.spine,.227)
  pad(d,1050,-780,142,124,478,502,8,fir,.693)
  pad(d,1051,-781,151,128,500,505.43,9,nickel,.918)
  gallery(returnWall(d,1122.46,-781),0,490,0,94,17.92,71,false)
  // Nine stories of the actual operations centre in the broad web.
  slab(d,[1051,436,128,81,8],-698,-689,d.hull,2,d.lip)
  for(const s of sides){
    const x=1051+31*s
    slab(d,[x,438,57,61,4],-691,-687,ink,.479)
    gallery(d,x,438,-685.59,51,55,73+s)
  }
  box(cast,1051,405,-686,127,4.92,8.86,.49)
  path(d,996,1106,405,-681.91,3,sight)
  if(!mid)return
  for(const s of sides) {
    const x=1050+s*68.91
    t.pipe(d.service,[x,383,-696.46],[x,488,-696.46],2.641,10)
    for(let j=0;j<6;j++)box(weld,x,386+18*j,-696.82,6.21,4.26,6.91,.34)
    if(!fine)continue
    for(const t of sides)box(zinc,x+1.24*t,437,-693.92,.52,109,.63)
  }
}

function guide(d:Yard) {
  const {mid}=d
  web(d,lift,d.spine,porcelain)
  const p=returnWall(d,1235.66,-787)
  slab(p,[0,458,69,125,6],-.72,2.38,gum,.422,d.lip)
  for(const s of sides){
    p.box(brass,s*25,455,2.81,2.47,107,1.27)
    p.box(s===1?sight:d.dim,s*23.3,455,2.68,1.22,102,.83)
    if(mid)for(let j=0;j<6;j++)p.box(d.spine,s*26,410+j*17,2.58,7,2.84,3.13,.218)
  }
}

function railTongue(d:Yard) {
  web(d,tongue,porcelain,shell)
  const cheek=returnWall(d,558.79,-797,-1)
  slab(cheek,[0,403,97,45,6],-.63,4.1,fir,.67)
  gallery(cheek,0,403,5.51,80,28,29)
}
