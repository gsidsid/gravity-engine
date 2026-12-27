import { type Yard, ink, rib, sides, zinc } from '../../urban/admiralty/works'
import { metal } from '../../port/metalwork'
import { cast, lamp, pad, safety, weld } from '../fabric/armour'
import { paint } from './sill'
import { roadLocks } from './alpineTransitLock'
import { sorting } from './alpineTransitRail'

const grip=metal.asphalt(0x363c40)
const polish=metal.wheelpath(0x3e4243)
const enamel=metal.stripe(0xd3c6ab)
const stripe=metal.stripe(0xc1894d)
const drain=metal.grate(0x2a3232)
const walk=metal.footway(0x73796f)
const centre=-692
const start=1264.875,end=1969.125,inside=13.435,cut=1.18
const midX=(start+end)*.5

// Leave a real hole in each of the old paint courses. The high seam
// was only 38 mm under the asphalt and bled through at grazing angles.
// Retain the short end infills under the two chamfered lock thresholds.
export function berthDeck(d:Yard,iron:typeof grip) {
  const left=start+cut,right=end-cut
  function plate(m:typeof grip,x:number,y:number,w:number,length:number) {
    const a=x-w*.5,b=x+w*.5
    if(a>=right||b<=left){
      paint(d,m,x,y,centre,w,length)
      return
    }
    for(const s of sides)
      paint(d,m,x,y,centre+s*(length*.25+inside*.5),w,length*.5-inside)
    if(a<left)paint(d,m,(a+left)*.5,y,centre,left-a,inside*2)
    if(b>right)paint(d,m,(b+right)*.5,y,centre,b-right,inside*2)
  }
  for(let i=0;i<5;i++) {
    const x=1316+i*155
    plate(iron,x,191.127,153,209)
    if(d.mid)for(let j=-2;j<=2;j++){
      plate(d.spine,x+j*27,191.186,24.5,178)
      plate(d.lip,x+j*27,191.249,1.56,172)
    }
  }
}

// The vehicle lift travels down inside the western bearing. To the east
// the lanes feed separate airlock doors. The stop lines face each other.
// Black wheel runs follow the two door centres at +/− 5.64 m.
function lanes(d:Yard) {
  const {mid,fine}=d
  pad(d,midX,centre,end-start,inside*2,190.83,191.287,cut,grip)
  const heading=(x:number,z:number,s:number)=>{
    paint(d,enamel,x,191.347,z,6.92,.494)
    for(const e of sides) {
      const a=x+3.76*s,b=x+1.32*s
      d.quad(enamel,[a,191.359,z],[a-.779*s,191.359,z],
        [b-.779*s,191.359,z+2.44*e],[b,191.359,z+2.44*e],[0,1,0])
    }
  }
  for(const s of sides) {
    const z=centre+s*5.64
    paint(d,stripe,midX,191.341,centre+s*11.95,695,.39)
    paint(d,drain,midX,191.336,centre+s*12.936,694,.814)
    if(mid)for(const k of sides)
      paint(d,polish,midX,191.313,z+k*1.554,684,1.636)
    const stop=s>0?1283:1950
    paint(d,enamel,stop,191.354,z,1.38,10.09)
    heading(stop+14*s,z,-s)
    if(mid) {
      heading(1615+s*121,z,-s)
      for(let i=0;i<4;++i)
        paint(d,stripe,stop+(26+i*4.38)*s,191.35,z+i*.027,.806,8.37-1.52*i)
    }
    if(fine)for(let i=0;i<30;++i)
      paint(d,zinc,1279+i*23.1,191.362,centre+s*12.936,.316,.832)
  }
  for(let i=0;i<22;++i)
    paint(d,enamel,1296.52+i*30.44,191.344,centre,11.14,.58)
  // The escape paths cross the bridge at either end of the plant bay.
  for(const x of [1342,1896]){
    for(let i=-4;i<=4;i++)
      paint(d,enamel,x,191.363,centre+i*2.41,6.3,1.031)
    for(const s of sides)paint(d,stripe,x+s*4.51,191.352,centre,.349,21.3)
  }
}

// Protect the tyre lane and the footway separately. Leave dropped curbs
// at both crossings. The outboard crash rail rides on the drain upstand.
function curb(d:Yard,s:number,a:number,b:number) {
  const {mid,fine,box,t}=d
  const x=(a+b)*.5, len=b-a, z=centre+s*14.101
  t.loft(d.lip,[[-len*.5,.526,.833,.173],[len*.5,.526,.833,.173]],[x,191.359,z])
  const n=Math.max(1,Math.round(len/40))
  for(let i=0;i<n;i++) {
    const u=a+(i+.5)*len/n
    box(ink,u,191.907,z,5.25,.216,1.262)
    box(i%4?d.dim:lamp,u,192.023,z,4.78,.138,.927)
    if(!mid)continue
    for(const e of sides) {
      box(safety,u+e*3.21,191.804,z,.582,.331,1.443)
      if(fine)box(cast,u+e*3.21,191.98,z,.328,.122,.37)
    }
    if(i)box(weld,u-len/(2*n),191.454,z,.31,.97,1.726)
  }
}

function fence(d:Yard,s:number,a:number,b:number) {
  const {t,box,mid,fine}=d
  const z=centre+s*21.033, x=(a+b)/2, n=Math.max(2,Math.ceil((b-a)/(mid?10:22)))
  t.loft(rib,[[(a-b)/2,.705,1.02,.244],[(b-a)/2,.705,1.02,.244]],[x,191.496,z])
  box(d.lip,x,194.095,z,b-a,.466,.742)
  if(mid)box(weld,x,193.182,z+.114*s,b-a-.23,.271,.635)
  for(let i=0;i<=n;i++) {
    const k=a+.569+(b-a-1.138)*i/n
    box(i===0||i===n?safety:d.service,k,193.072,z,.801,2.417,.876)
    if(fine) {
      box(ink,k,192.27,z,1.173,.371,1.403)
      box(zinc,k,193.584,z-s*.456,.289,.577,.089)
    }
  }
}

export function alpineTransit(d:Yard) {
  lanes(d)
  for(const s of sides){
    const z=centre+s*17.61
    pad(d,midX,z,693.28,6.627,190.821,191.676,.841,walk,.134)
    for(const [a,b] of [[1271.3,1338.39],[1345.61,1892.39],[1899.61,1964.23]])curb(d,s,a,b)
    const l=s>0?1376:1682,r=s>0?1454:1836
    for(const [a,b] of [[1273,1337.78],[1346.4,l],[r,1891.4],[1900.4,1961]])
      fence(d,s,a,b)
    if(d.mid)for(let i=0;i<24;i++) {
      const x=1286.64+i*28.61
      paint(d,rib,x,191.714,z,.167,5.85)
      paint(d,stripe,x+5.671,191.73,z+s*1.59,10.243,.463)
    }
  }
  roadLocks(d)
  sorting(d)
}
