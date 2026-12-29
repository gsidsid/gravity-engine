import { type V, tau } from '../../../vessel/geometry'
import { type Car, iron, seal, steel, sides } from '../../../urban/fleet/schedule'
import { metal } from '../../../port/metalwork'
import { end, flank, pin, top } from '../heavy/form'
import { press } from '../motor/pressingDie'
import { sheet } from '../motor/die'
import { chalk, coal, dish, edge, hinge, nickel, signal, stove } from './shop'

const cable=metal.elastic(0x181c1e),valley=metal.elastic(0x101213)
const jacket=metal.elastic(0x232526),chain=metal.turned(0x9e7955)
const aged=metal.satin(0x676458),detent=metal.amber(0xc89136)
const graphite=metal.carbon(0x2c3436)

// The take-off layer is a continuous 70 mm line with just over five
// turns left on the drum. Its last tangent exits over the rollers at
// the cable landing. The exposed earlier layer runs back to the web.
export function winding(b:Car){
  const {t,fine,mid}=b
  const spindle:V=[0,1.55,-1.926]
  const near=fine?28:mid?16:12
  const axis=flank(1)
  if(mid){
    const base:[number,number][]=[[-.643,0]]
    for(let j=0;j<17;j++){
      const x=-.641+j*1.282/17
      base.push([x,.347],[x+.025,.373])
      if(fine)base.push([x+.052,.374])
    }
    base.push([.641,.347],[.643,0])
    t.turn(jacket,spindle,base,near,axis)
  }else{
    t.pipe(jacket,[-.643,1.55,-1.926],[.643,1.55,-1.926],.37,near)
    t.pipe(cable,[.169,1.55,-1.926],[.628,1.55,-1.926],.437,near)
    return
  }
  const loops=5.25,steps=near*loops
  const contour=Array.from({length:steps+1},(_,i)=>{
    const v=1-i/steps,theta=.276-tau*loops*v,x=.201+.389*v
    const point=(u:number,r:number):V=>[x+u,1.55+r*Math.cos(theta),-1.926-r*Math.sin(theta)]
    return fine?[point(-.025,.342),point(-.035,.414),point(-.019,.441),
      point(.011,.444),point(.034,.418),point(.027,.342)]:
      [point(-.026,.341),point(-.029,.433),point(.026,.435),point(.028,.341)]
  })
  const last=contour[0].length-1
  press(b,valley,contour,-1,0,1)
  press(b,cable,contour,-1,1,last-1)
  press(b,valley,contour,-1,last-1,last)
  for(const j of [0,steps]){
    const a=.276-(j?0:tau*loops)
    t.face(contour[j],cable,[0,(j?-1:1)*Math.sin(a),(j?-1:1)*Math.cos(a)])
  }
}

export function guides(b:Car){
  const {t,mid,fine}=b
  const face=end(-1)
  // Rigid carrier for the two spring-loaded line keepers over the
  // infeed side of the drum. It swings off on the left-hand catch.
  t.pipe(iron,[-.795,1.965,-1.601],[.795,1.965,-1.601],.024,mid?12:6)
  for(const s of sides){
    const p=(x:number,y:number,z:number):V=>[s*x,y,z]
    t.beam(iron,p(.8,1.45,-1.792),p(.8,1.968,-1.605),.058,.046)
    t.beam(steel,p(.8,1.925,-1.614),p(.8,1.171,-1.346),.042,.04)
    t.pipe(stove,p(.015,1.965,-1.601),p(.593,1.965,-1.601),.052,mid?16:7)
    if(!mid)continue
    t.pipe(nickel,p(.566,1.965,-1.601),p(.68,1.965,-1.601),.029,12)
    t.pipe(chain,p(.76,1.965,-1.601),p(.839,1.965,-1.601),.051,12)
    // The fairlead jaws are gusseted into their feet with a separate
    // bronze bearing and a folded sheet guarding the hydraulic return.
    const rail=(x:number,y:number):V=>p(x,y,-2.846)
    const plate=[rail(.586,1.172),rail(.832,1.172),rail(.832,1.213),rail(.59,1.439)]
    t.face(plate,aged,[0,0,-1])
    const foot=plate.map(([x,y,z]):V=>[x,y,z+.049])
    t.face(foot,iron,[0,0,1])
    for(let k=0;k<4;k++){
      const j=(k+1)%4
      const dx=plate[j][0]-plate[k][0],dy=plate[j][1]-plate[k][1]
      sheet(b,iron,plate[k],foot[k],foot[j],plate[j],[s*dy,-s*dx,0])
    }
    t.pipe(chain,p(.541,1.608,-2.845),p(.541,1.664,-2.845),.086,fine?18:10)
    t.beam(graphite,p(.806,1.156,-2.528),p(.588,1.634,-2.724),.057,.061)
    if(!fine)continue
    edge(b,p(.541,1.688,-2.934),face,graphite,.165,.059,.043,.012)
    for(const u of [.488,.594])pin(b,p(u,1.688,-2.934),face,.011,steel)
    pin(b,p(.704,1.246,-2.846),face,.013)
    t.pipe(iron,p(.734,1.55,-1.926),p(.868,1.55,-1.926),.171,18)
    t.pipe(steel,p(.855,1.55,-1.926),p(.903,1.55,-1.926),.162,18)
  }
  if(!mid)return
  // Two flats and a strain-relief boot mark the disconnected tail.
  t.pipe(aged,[.123,1.371,-3.066],[.123,1.371,-3.107],.053,10)
  t.pipe(valley,[.123,1.371,-3.099],[.123,1.371,-3.119],.04,10)
  t.beam(iron,[.105,1.353,-3.116],[.142,1.386,-3.12],.011,.017)
}

// Lifting rail and high-voltage isolator. The warning is a small
// pressed enamel triangle and bolt, independent of the fleet livery.
export function insulation(b:Car,s:number){
  const {mid,t,fine}=b
  const face=flank(s)
  const p=(x:number,y:number,z:number):V=>[s*x,y,z]
  edge(b,p(1.064,1.335,.29),face,iron,.751,.441,.11,.044)
  edge(b,p(1.074,1.337,.29),face,stove,.701,.389,.042,.025)
  edge(b,p(1.083,1.338,.203),face,b.accent,.421,.321,.031,.016)
  if(!mid)return
  const n:V=[s,0,0]
  const at=(h:number,u:number,v:number)=>p(h,1.347+v,.208+u*s)
  for(const [x,r,m] of [[1.09,.122,coal],[1.096,.1,detent]] as const){
    const a=at(x,0,r),c=at(x,-r,-r*.812),d=at(x,r,-r*.812)
    t.face([a,c,d],m,n)
    for(const [u,v] of [[a,c],[c,d],[d,a]]){
      const k:V=[s*1.069,u[1],u[2]],l:V=[s*1.069,v[1],v[2]]
      sheet(b,coal,k,l,v,u,[0,s*(v[2]-u[2]),s*(u[1]-v[1])])
    }
  }
  t.beam(coal,at(1.096,.012,.04),at(1.097,-.018,-.015),.014,.013)
  t.beam(coal,at(1.098,-.024,-.012),at(1.096,.021,-.021),.012,.015)
  t.beam(coal,at(1.097,.016,-.019),at(1.096,-.007,-.059),.009,.012)
  dish(b,p(1.099,1.337,.499),face,iron,.123,.248,.062,.012,coal,.023)
  t.beam(nickel,p(1.105,1.284,.498),p(1.105,1.394,.498),.019,.032)
  for(const k of sides)t.beam(iron,p(1.049,1.339+.052*k,.498),p(1.106,1.339+.052*k,.498),.038,.029)
  if(fine){
    for(const y of [1.239,1.441])hinge(b,p(1.09,y,.014),face)
    for(const z of [.184,.586])pin(b,p(1.062,1.545,z),face,.011)
  }
}

export function collector(b:Car){
  const {t,mid,fine}=b
  const face=flank(1)
  // Two pigment-matched access doors return under a common water
  // gutter. The original side inlet remains removable on its own.
  edge(b,[1.113,1.292,1.289],face,graphite,1.58,.53,.131,.038)
  edge(b,[1.119,1.297,1.292],face,b.accent,1.518,.476,.078,.033)
  edge(b,[1.117,1.296,2.654],face,iron,.348,.461,.231,.045)
  if(!mid)return
  edge(b,[1.126,1.29,.816],face,coal,.388,.32,.049,.024)
  edge(b,[1.135,1.29,.817],face,b.ink,.342,.274,.037,.021)
  t.beam(iron,[1.097,1.568,.49],[1.102,1.568,2.783],.032,.055)
  t.beam(steel,[1.1,1.574,.567],[1.105,1.574,2.722],.009,.077)
  t.pipe(graphite,[1.092,1.303,2.666],[1.133,1.303,2.666],.119,16)
  t.pipe(nickel,[1.123,1.303,2.666],[1.14,1.303,2.666],.108,18)
  t.pipe(coal,[1.138,1.303,2.666],[1.146,1.303,2.666],.09,18)
  t.beam(signal,[1.146,1.268,2.617],[1.147,1.338,2.712],.012,.012)
  t.pipe(steel,[1.145,1.302,2.665],[1.158,1.302,2.665],.019,10)
  for(const u of [.548,.858]){
    for(const [j,z] of [.047,2.278].entries()){
      t.pipe(aged,[u,1.709,z-.024],[u,1.709,z+.024],.104,14)
      if(!fine)continue
      t.pipe(chain,[u,1.709,z-.012],[u,1.709,z+.012],.106,14)
      pin(b,[u,1.813,z],top,.011)
      if(j)edge(b,[u,1.698,2.416],end(1),seal,.082,.05,.027,.006)
    }
  }
  if(!fine)return
  for(const z of [.679,.962])pin(b,[1.135,1.293,z],face,.011)
  edge(b,[1.141,1.305,.812],face,chalk,.197,.046,.017,.008)
  edge(b,[1.147,1.308,.812],face,stove,.179,.023,.013,.005)
}
