/** Low polar control blister. A single superelliptic pressure skin takes
 * both the driver's visor and aft service trunk. Heating fins follow the
 * actual laminate, and both rear flues stand clear of its opening radius. */
import { type V, type Coating, Y, add, sub, unit, cross, mul } from '../../../vessel/geometry.ts'
import { type Stock, front, line, signs, steel, oil, upright } from '../stock.ts'
import { bearing, braid, bronzePatina, clip, ferrule, grease, iron, scuff, side, slip, stamp, zinc } from '../precision.ts'
import { frostGlass, hem } from '../skins.ts'

type Profile=[y:number, halfWidth:number, halfDepth:number, center:number]
const sections:Profile[]=[
  [1.172,1.173,1.015,-.824],[1.338,1.298,1.169,-.81],
  [1.523,1.321,1.249,-.803],[1.623,1.309,1.267,-.808],
  [1.674,1.281,1.255,-.811],[1.737,1.254,1.243,-.813],
  [1.831,1.186,1.219,-.819],[2.073,1.131,1.165,-.843],
  [2.343,1.016,1.033,-.872],[2.613,.881,.905,-.899],
  [2.803,.697,.716,-.918],[2.949,.487,.537,-.938],
  [3.018,.361,.357,-.938],[3.048,.258,.271,-.947],
]
const pi=Math.PI
function point(i:number,theta:number,d=0):V {
  const [y,w,l,z]=sections[i]
  const rounded=(n:number)=>Math.sign(n)*Math.abs(n)**(.657+.261*i/(sections.length-1))
  return [(w+d)*rounded(Math.sin(theta)),y,z+(l+d)*rounded(Math.cos(theta))]
}

/** Closed seal around a level section. Sample the two neighbours across
 * the join so both ends share a single tangent and one welded ring. */
function seal(a:Stock,row:number,offset:number,r:number,stock:Coating) {
  const {g,fine}=a,n=fine?48:16,count=fine?7:5,first=g.pos.length/3
  const ring=(i:number)=>point(row,2*pi*((i+n)%n)/n,offset)
  for(let i=0;i<n;i++){
    const centre=ring(i),out=unit(cross(sub(ring(i+1),ring(i-1)),Y))
    for(let j=0;j<count;j++){
      const t=2*pi*j/count,normal=add(mul(Y,Math.cos(t)),mul(out,Math.sin(t)))
      g.vertex(add(centre,mul(normal,r)),normal,stock)
    }
  }
  for(let i=0;i<n;i++){
    const start=first+i*count,end=first+(i+1)%n*count
    for(let j=0;j<count;j++){
      const k=(j+1)%count
      g.idx.push(start+j,end+j,end+k,start+j,end+k,start+k)
    }
  }
}

function blister(a:Stock){
  const {g,m,fine}=a,n=fine?48:16
  const ring=(i:number)=>Array.from({length:n},(_,j)=>point(i,2*pi*j/n))
  const normal=(i:number,t:number)=> {
    const up=sub(point(Math.min(i+1,sections.length-1),t),point(Math.max(i-1,0),t))
    return unit(cross(sub(point(i,t+.04),point(i,t-.04)),up))
  }
  g.face(ring(0),oil,[0,-1,0])
  for(let i=0;i<sections.length-1;i++)for(let j=0;j<n;j++) {
    const x=2*pi*j/n,y=2*pi*(j+1)/n
    const band=i<2?m.inlay:i===2?m.panel:i===3?m.trim:i===4?grease:
      i===5?m.inlay:i>=11?frostGlass:Math.cos((x+y)*.5)>-.345?m.glass:m.panel
    const corners=[point(i,x),point(i,y),point(i+1,y),point(i+1,x)]
    const ns=[normal(i,x),normal(i,y),normal(i+1,y),normal(i+1,x)]
    const out=add(ns[0],ns[2])
    for(const t of [[0,1,2],[0,2,3]]) g.face(t.map(k=>corners[k]),band,out,t.map(k=>ns[k]))
  }
  g.face(ring(sections.length-1),m.frame,Y)
  seal(a,6,.011,.029,m.trim)
  seal(a,11,.008,.026,m.inlay)
  for(const s of signs) {
    // Aft seam carries the service rungs on both sides of the heated shell.
    for (const u of [1.924,2.379,2.851])
      braid(a,sections.slice(2).map((_,j)=>point(j+2,s*u,.024)),u===1.924?.049:.037,u===1.924?m.inlay:m.trim,fine?9:5)
    if(fine) {
      for(const t of [6,7,8,9,10]) {
        const p=point(t,s*2.051,.024)
        g.beam(zinc,p,point(t,s*2.709,.046),.042,.051,.007)
        g.pipe(slip,point(t,s*2.051,-.041),p,.043,8)
      }
      for(const i of [3,4,5])hem(a,u=>point(i,s*(.23+u*1.403),.013),21,.012,i===4?m.accent:m.trim)
      for(const theta of [.328,.367,1.573,1.615]) {
        const points=sections.slice(6,12).map((_,j)=>point(j+6,s*theta,.003))
        braid(a,points,.005,bronzePatina,6)
      }
    }
  }
}

export function snowCab(a:Stock) {
  const {g,m,fine}=a
  blister(a)
  const cap:V=[0,3.03,-.942]
  g.band(m.trim,cap,-.041,.058,.296,0,.013,fine?24:12,upright)
  g.turn(m.panel,cap,[[.034,.249],[.114,.217],[.138,.157],[.138,0]],fine?24:12,upright)
  g.band(m.signal,cap,.116,.137,.194,.139,0,16,upright)
  g.pipe(m.inlay,[-.039,3.145,-.912],[-.092,3.316,-1.134],.026,8,.018)
  for(const s of signs) {
    const p:V=[s*1.096,1.803,-.519]
    g.pipe(m.panel,p,[s*1.387,2.183,-.457],.056,10,.043)
    g.turn(m.trim,[s*1.379,2.168,-.453],[[-.111,0],[-.11,.071],[-.039,.109],[.109,.099],[.142,.075],[.142,0]],12,front)
    g.pipe(m.glass,[s*1.379,2.168,-.32],[s*1.379,2.168,-.292],.057,10)
    // Outboard heat exchangers fair the lower shell smoothly into the deck.
    const cover:V=[s*1.335,1.49,-.819],b=side(s)
    stamp(a,m.inlay,cover,b,clip(1.567,.326,[.036,.107,.117,.095]),.21,.023)
    if(fine) {
      for (let j=0;j<11;j++) {
        const z=-1.28+j*.094
        g.beam(scuff,[s*1.337,1.391,z],[s*1.337,1.572,z+.055],.021,.043)
      }
      const p:V=[s*1.331,1.524,-1.412]
      bearing(a,p,b,.085,iron)
      g.pipe(m.accent,[s*1.273,1.522,-.278],[s*1.364,1.522,-.278],.037,8)
      const point1=point(3,.911*s), point2=point(3,.746*s)
      line(a,steel,[point1,add(point1,[s*.113,0,.123]),add(point2,[s*.113,0,.123]),point2],.022,.061)
      ferrule(a,point1,[s,0,1],.027)
    }
  }
}
