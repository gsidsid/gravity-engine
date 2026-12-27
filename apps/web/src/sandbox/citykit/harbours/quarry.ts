import { type Book, type Volume, interval } from './plan'
import { slipways } from './slipways'
import { supports } from './piles'
import { type Yard, ink, rib, sides, zinc } from '../../urban/admiralty/works'
import { pad, slab, jamb, intake, legend, beacon, lamp, weld, rooms } from '../fabric/armour'
import { chalk, trench, marine, basalt, rescue, cold } from '../summits/section'
import { glacier, glacierBoxes } from '../summits/glacier'
import { lanes, slab as floor, type Lane } from '../summits/glacierPlan'
import { deck, track, clamp, prow } from './sill'
import { pilaster } from './tracery'

// The elevation at the back of the three receiving tracks is shared
// with the floor of the excavations, 174 m below the passenger gate.
// Leave the two fissures between the fingers exposed to the city below.
const lip=-832
const berths=[-96,-229,-355]
const bowls=[-244,-263,-231]
const beds=[-340,-382,-332]
export function quarry(book:Book){
  slipways(book)
  book('halls',[...glacierBoxes()],glacier)
  book('cut face',[
    interval(-1940,-252,-1776,lip+6,-292,floor),
    interval(-1930,-259,-1776,-855,-334,-289),
    interval(-1884,-1317,-1508,-923,-405,-328),
    interval(-1316,-376,-1364,-882,-411,-329)
  ],cut)
  for(const l of lanes){
    const {x,u,id}=l
    const i=id-1,k=u+44
    const v=berths[i], y=bowls[i]
    const rows:Volume[]=[
      interval(x-k-1.2,x+k+1.2,lip,v+9,y,floor+.36),
      interval(x-k+38,x+k-38,lip+4,v-46,beds[i],y+1)
    ]
    for(const s of sides)rows.push(interval(x+s*(u+22)-18,x+s*(u+22)+18,lip+9,v-33,floor-.2,floor+29))
    book('slip '+id,rows,d=>way(d,l,v,y,beds[i]))
  }
  // The lift head is behind the west freight wing. Transfers enter
  // the wall through the high level, directly above the lower apron.
  book('cold transfer',[
    interval(-771,-654,-374,-212,-232,-24),
    interval(-761,-673,-342,-231,-26,67)
  ],transfer)
  // Keep each shoe inside its surveyed ground vacancy. The east row
  // straddles the -1364 m step: the short pier lands on the lower bed,
  // the two tall ones key into the exposed shelf behind that bed.
  supports(book,-810,'quarry abutment',[
    [-1810,-982,45,-404],[-1704,-1033,50,-404],[-1357,-1502,37,-334],
    [-803,-1324,39,-409],[-672,-1419,53,-333],[-803,-1470,68,-333],
    [-1316,-818,56,-288],[-1490,-455,65,-244],[-1170,-255,64,-263],
    [-526,-750,37,-330],[-526,-630,37,-330],
  ])
}

function cut(d:Yard) {
  const {box,mid,fine}=d
  // The rough stratum is carried below the service galleries, inset
  // under the deck edge to expose the shadow of the three trackways.
  pad(d,-1096,-1304,1688,944,-292,floor,11,basalt)
  pad(d,-1094,-1293,1670,876,-334,-290,43,trench,1.62)
  pad(d,-1600.5,-1215.5,567,585,-405,-329,54,basalt,2.87)
  pad(d,-846,-1123,940,482,-411,-330,59,basalt,2.12)
  // Broken bed edges at the rear. Their scale and joints are independent
  // of the milled door frames at the front of the station.
  for(let i=0;i<19;i++){
    const x=-1855+i*84
    const k=(i*17%11)/11
    const y=-300-31*k
    box(i%5?d.spine:basalt,x,(y-185)*.5,-1736,81-k*9,-185-y,57+k*19,4.6)
    if(mid)box(weld,x,y+34,-1766,63,3.14,17.5)
  }
  for(const [x,w] of [[-1353,108],[-837,73],[-1903,43],[-301,72]]){
    slab(d,[x,-237,w,92,10],-871,-828.2,d.spine,1.59)
    for(const s of sides){
      box(d.lip,x+s*w*.38,-235,-828.37,4.6,82,.57)
      box(cold,x+s*w*.38,-249,-828.13,1.17,34,.261)
    }
    if(mid){
      box(ink,x,-223,-828.65,.6*w,41,1.47)
      for(let i=0;i<6;i++)
        box(i===0?rescue:weld,x,-207-6.4*i,-828.39,.586*w,2.72,.73)
    }
    if(fine)box(zinc,x,-274,-828.24,w*.56,2.43,.29)
  }
}

function way(d:Yard,l:Lane,v:number,low:number,base:number) {
  const {x,u,id}=l
  const k=u+44,n=v-lip,z=(lip+v)*.5
  const {box,t,mid,fine}=d
  // Heat exchanger beams sit below a sealed shoe, leaving one complete
  // walkable level between those beams and the freight bed.
  pad(d,x,z-21,k*2-77,n-50.2,base,low+.71,37,trench,2.77)
  pad(d,x,z,k*2,n,low,floor-7.64,31,d.spine,2.7)
  d.g.heatedFloor(()=>pad(d,x,z,k*2-5.8,n-.18,floor-8.08,floor,29.3,deck))
  // Bridge the relief at the entrance with a flush tongue to the shelf.
  box(basalt,x,floor-4.69,lip+.045,2*k-69,9.38,.09)
  d.g.heatedFloor(()=>track(d,x,floor,lip+.68,v-18,u,id))
  prow(d,x,floor,v,k-36,floor-low,id)
  for(const s of sides){
    const a=x+s*(u+22)
    const m=n-92,h=m*.5+lip+36
    pad(d,a,h,28,m,floor-.15,floor+3.25,6,marine,.71)
    box(rib,a,floor+3.41,h,18,.72,m-9)
    for(const e of sides)box(weld,a+e*7.2,floor+3.8,h,.82,.72,m-14)
    const count=id===1?5:3
    for(let i=0;i<count;i++){
      const z=h+m*(i-(count-1)*.5)/count
      clamp(d,a,floor+3.72,z,s,i===count-1)
      if(mid)for(const e of sides)box(e<0?cold:lamp,a+e*4.27,floor+3.83,z+35,2.44,.46,13.62)
    }
    // Armoured cable risers and landing strobes sit outside the full
    // approach width. A slow amber chase distinguishes the near end.
    slab(d,[a,floor+11,24,22,[2,2,6,6]],v-62,v-37,d.hull,1.8)
    beacon(d,a,floor+21.84,v-46,1.67,1+id*.11)
    box(marine,a,floor+11.8,v-36.62,16,10.14,1.13)
    box(d.light,a,floor+11.32,v-36.02,11.54,2.36,.71)
    d.g.lamp([a,floor+11.3,v-35.48],cold[0],3.47,3.31)
    // Large side pipes run straight to the pocket under the caisson.
    for(let j=0;j<3;j++){
      const y=low-11-j*11
      const p=x+s*(k-44.8)
      t.pipe(j===1?weld:d.service,[p,y,lip+5],[p,y,v-64],4.66,fine?18:10)
      const num=Math.ceil(n/85)
      for(let i=0;i<num;i++){
        const f=lip+20+i*(n-112)/(num-1)
        box(j===1?d.lip:basalt,p,y,f,11.86,10.74,4.13)
      }
    }
    const edge=x+s*(k-.83)
    box(marine,edge,low+18,z,1.84,25,n-78)
    const stations=Math.round(n/34)
    if(mid)for(let i=0;i<stations;i++){
      const q=z+(n-96)*((i+.5)/stations-.5)
      box(i%4?basalt:chalk,edge+s*.414,low+19,q,1.93,14,(n-98)/stations*.9)
      if(fine)box(d.lip,edge+s*.87,low+18,q,2.14,4.63,17.2)
    }
  }
}

function transfer(d:Yard){
  const {box,t,mid}=d
  pad(d,-712.5,-299,117,150,-232,-24,15.6,basalt,1.99)
  box(basalt,-712,-31.28,-225,95,14,26)
  pad(d,-717,-286,81,92,-25.51,43,9.83,d.spine,1.74)
  pad(d,-717,-286,86,97,42.56,54,9.7,trench,1.58)
  pad(d,-717,-286,62,75,53.3,65,6.4,d.hull,1.29)
  jamb(d,[-717,5,58,50,8],-240.7,7.1,5.2,marine)
  rooms(d,-717,6,-239.47,43,18,27)
  box(marine,-717,22,-239,45,4.9,3.16)
  if(mid)legend(d,'LIFT',-717,22,-237.4,18,3.14,chalk)
  for(const s of sides){
    pilaster(d,-712.5+s*30,-224.56,-202,-28,21,10.74,d.hull)
    const x=-717+s*24
    t.pipe(weld,[x,49,-281],[x,66.51,-281],3.17,12)
    box(trench,x,66.55,-281,6.8,.71,6.8)
  }
  intake(d,-712.5,-89,-223.88,32,81,21)
}
