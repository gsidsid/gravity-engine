import { formedTube, gland, metal } from '../../port/metalwork'
import { type Yard, ink, rib, zinc, bronze, silver } from '../../urban/admiralty/works'
import { type V, type Coating, X, Y, Z } from '../../vessel/geometry'
import { castText } from '../letterpress/cast'
import { apronPoint, apronSource } from './apronPlan'
import { pockets } from './apronMarkings'
import { apronSkid } from './apronSkid'

const back:V=[0,0,-1]
const light=metal.stripe(0xe5dfc9),ochre=metal.enamel(0xc08534)
const rubber=metal.elastic(0x222a2c),red=metal.enamel(0x973522)
const braid=metal.cord(0x3d403c)

/** Recess beneath the crew guard. Grid bearings are flush with the
 * surrounding deck. The contrasting cables are visible through the
 * openings; the road axle line crosses a solid removable cover. */
function ducts({t,fine,mid,service}:Yard){
  for(const u of pockets){
    const p=(x:number,h:number,z:number)=>apronPoint(u+x,h,z-5.123)
    const bed=(a:number,b:number,r:number):V=>p(.153*a,r,.361*b)
    t.face([bed(-1,-1,-.176),bed(1,-1,-.176),bed(1,1,-.176),bed(-1,1,-.176)],ink,Y)
    for(const s of [-1,1]){
      t.face([bed(s,-1,0),bed(s,1,0),bed(s,1,-.176),bed(s,-1,-.176)],rib,[-s,0,0])
      t.face([bed(-1,s,0),bed(1,s,0),bed(1,s,-.176),bed(-1,s,-.176)],rib,[0,0,-s])
      t.pipe(s<0?service:ochre,p(-.154,-.111,s*.089),p(.154,-.111,s*.089),.046,mid?10:6)
    }
    const n=fine?8:mid?6:4
    for(let i=0;i<n;i++){
      const z=-.361+(i+.5)*.722/n
      t.box(i===0||i===n-1?zinc:rib,p(0,-.0195,z),[.306,.039,.287/n])
    }
  }
}

// Compact supply reel fixed to the aircraft stand. The
// retracting guide sits behind a captive dry-break plug and a separate
// ground lead. Both are below the height of the baggage containers.
function socket(d:Yard){
  const {box,t,mid,fine,ice,dry,service,feature,alum,lip,hull}=d
  const [x,,z]=apronSource
  const p=(u:number,y:number,v:number)=>apronPoint(x+u,y,z+v)
  const block=(m:Coating,a:number,b:number,c:number,w:number,h:number,k:number,cut=0)=>
    box(m,...p(a,b,c),w,h,k,fine?cut:0)
  const word=(text:string,a:number,b:number,c:number,w:number,h:number,m=light)=>
    castText(t,'flight',text,w,h,m,back,(u,v,d)=>p(a-u,b+v,c-d),0,m,true)
  const n=fine?24:mid?12:8
  block(rib,-.072,.098,1.127,1.369,.196,3.046,.067)
  block(service,-.081,.293,1.133,1.262,.278,2.884,.062)
  block(hull,.004,1.067,.134,1.19,1.532,.638,.048)
  block(rubber,.009,1.201,-.196,1.057,1.061,.102,.039)
  block(feature,.004,1.775,.021,1.292,.233,.842,.027)
  block(rib,.013,1.758,-.401,1.181,.172,.064,.023)
  word('U1  DC',.031,1.759,-.436,.927,.127)
  for(const s of [-1,1]){
    const a=.481*s
    block(lip,a,1.235,.516,.149,1.777,.178,.032)
    block(alum,a,2.113,.409,.181,.127,.44,.028)
    if(mid)t.beam(lip,p(a,1.691,.56),p(a,.337,1.198),.142,.124,.019)
  }
  block(service,.005,2.118,.132,1.28,.172,.836,.033)
  block(d.light,0,2.031,-.214,.981,.057,.089,.009)
  // Measured contact point at (+.245,1.16,-.497). The outside ring
  // protects the connector nose without making the release inaccessible.
  const centre=p(.245,1.16,0)
  t.turn(ink,centre,[[-.31,0],[-.31,.211],[-.276,.231],[-.209,.231],[-.209,0]],n,[Z,X,Y])
  t.turn(zinc,centre,[[-.374,.14],[-.374,.171],[-.338,.195],[-.28,.195]],n,[Z,X,Y])
  t.turn(feature,centre,[[-.497,0],[-.497,.061],[-.453,.108],[-.426,.111],[-.399,.129],
    [-.352,.141],[-.299,.141],[-.299,0]],n,[Z,X,Y])
  t.beam(feature,p(.245,1.111,-.384),p(.243,.892,-.49),.123,.117,.017)
  t.beam(rubber,p(.244,1.06,-.413),p(.243,.947,-.481),.137,.124,.018)
  if(mid){
    block(ink,-.253,1.408,-.256,.358,.334,.088,.036)
    block(d.light,-.251,1.438,-.304,.292,.127,.026,.009)
    block(ink,-.252,1.322,-.304,.278,.039,.022)
    t.pipe(ochre,p(-.252,1.035,-.227),p(-.252,1.035,-.313),.133,n)
    t.pipe(red,p(-.252,1.035,-.296),p(-.252,1.035,-.386),.09,n)
    if(fine){
      block(light,-.252,.826,-.251,.364,.081,.019)
      word('TRIP',-.252,.826,-.263,.257,.054,ink)
      for(const k of [-1,1])for(const v of [.773,1.618])
        t.pipe(zinc,p(k*.457,v,-.228),p(k*.457,v,-.274),.029,7)
    }
  }
  // Lateral spool on two bearings, pressure-loaded spring carrier,
  // fairlead roller, strain relief and the jacket to the parked plug.
  const drum=p(-.002,1.021,1.682)
  t.pipe(rib,p(-.65,1.021,1.682),p(.654,1.021,1.682),.129,n)
  t.turn(braid,drum,[[-.409,0],[-.409,.461],[.411,.461],[.411,0]],n)
  for(const s of [-1,1]){
    const u=s*.587
    block(lip,u,.733,1.681,.161,.838,.592,.044)
    block(service,u,.988,1.681,.186,.372,.408,.051)
    t.pipe(dry?bronze:alum,p(s*.391,1.021,1.682),p(s*.462,1.021,1.682),.56,n)
    t.pipe(zinc,p(s*.621,1.021,1.682),p(s*.71,1.021,1.682),.172,n)
    if(fine)for(let j=0;j<8;j++){
      const a=Math.PI*j/4,y=1.021+.376*Math.cos(a),k=1.682+.376*Math.sin(a)
      t.pipe(rib,p(s*.433,y,k),p(s*.482,y,k),.052,8)
    }
  }
  if(mid){
    for(let j=0;j<(fine?11:5);j++){
      const a=-.363+j*(fine?.072:.177)
      t.pipe(j%3===0?rubber:ink,p(a,1.021,1.682),p(a+.046,1.021,1.682),.481,n)
    }
    formedTube(t,braid,[p(.265,1.46,1.746),p(.513,1.538,1.202),p(.669,1.47,.322),
      p(.669,.736,-.197),p(.558,.643,-.499),p(.344,.654,-.514),p(.245,.942,-.512)],
      ice?.049:.041,.111,fine?11:7)
    block(ink,.634,1.241,.161,.189,.261,.258,.047)
    t.pipe(zinc,p(.588,1.182,.021),p(.765,1.182,.021),.071,n)
    if(fine){
      gland(t,p(.244,.914,-.509),Y,.049,10)
      block(bronze,.247,1.268,-.427,.041,.058,.084,.009)
    }
  }
  if(ice){
    block(alum,-.032,1.725,1.593,1.409,.239,1.894,.064)
    block(service,-.029,1.652,2.45,1.347,.319,.237,.044)
    for(const s of [-1,1])block(hull,s*.548,1.063,2.443,.152,1.421,.168,.036)
  }else if(dry){
    for(const s of [-1,1])t.beam(bronze,p(s*.514,.416,2.472),p(s*.514,1.052,1.681),.133,.118)
    if(mid)for(let i=0;i<4;i++)block(rib,(i-1.5)*.274,.496,2.38,.123,.261,.297)
  }else{
    t.pipe(hull,p(-.673,.532,2.408),p(.668,.532,2.408),.114,n)
    t.pipe(zinc,p(-.46,.511,2.405),p(.466,.511,2.405),.141,n)
  }
  // Separate replaceable collision posts. The release lies between
  // them and the handle returns within the protected rectangle.
  for(const a of [-.873,.655]){
    const foot=(y:number)=>p(a,y,-.644)
    t.pipe(rib,foot(0),foot(.146),.183,8)
    t.pipe(feature,foot(.124),foot(.923),.117,10)
    for(const h of [.438,.703])t.pipe(rubber,foot(h),foot(h+.117),.132,10)
    if(mid)t.pipe(silver,foot(.903),foot(.946),.121,12,.105)
  }
}

export function apronCoupling(d:Yard){
  const fit=()=>{
    ducts(d)
    socket(d)
    apronSkid(d)
  }
  if(d.ice)d.g.heatedFloor(fit)
  else fit()
}
