import type { Car } from '../../../urban/fleet/schedule'
import { iron, seal, sides, steel } from '../../../urban/fleet/schedule'
import { type V } from '../../../vessel/geometry'
import { monocoque, rib, type Frame } from '../motor/monocoque'
import { glasshouse, type Post } from '../motor/glasshouse'
import { press,roll } from '../motor/pressingDie'
import { flank, insert, pin } from '../heavy/form'
import { sheet } from '../motor/die'
import { cast,flint,paint,silver } from './marqueShell'
import { coal,scrub } from './shop'
import { micaRails,micaInk } from './micaPlan'
import { micaRoof, micaCell } from './micaRack'
import { micaEnds, micaMirror } from './micaEnds'
import { micaMotors } from './micaMotors'

// Narrow passenger cell between the flared front and rear wheel
// towers. The lower track of the curbside slider finishes ahead of
// the rear tyre. Its upper shoe runs back above the wheel housing.
const frame:Frame={
  rear:-1.893,front:1.51,arch:.469,welt:.033,
  ribs:[
    [-1.924,.257,.821,.854,.956,.79,1.005,0],
    [-1.893,.235,.849,.879,.979,.818,1.032,.007],
    [-1.81,.209,.881,.914,.988,.829,1.036,.009],
    [-1.53,.195,.905,.924,.994,.841,1.039,0],
    [-1.22,.195,.914,.929,.99,.844,1.033,0],
    [-.881,.19,.919,.924,.979,.841,1.02,0],
    [-.646,.188,.915,.931,.953,.842,1.001,.007],
    [-.526,.188,.91,.928,.948,.84,.999,.009],
    [-.042,.186,.906,.92,.934,.837,.982,.026],
    [.298,.185,.91,.922,.927,.836,.974,.023],
    [.574,.191,.917,.928,.926,.834,.972,.011],
    [.948,.193,.919,.933,.921,.833,.967,.002],
    [1.18,.197,.92,.939,.927,.83,.967,0],
    [1.353,.198,.915,.932,.919,.823,.966,0],
    [1.51,.206,.908,.919,.903,.808,.954,0],
    [1.701,.215,.889,.902,.859,.769,.919,0],
    [1.832,.24,.856,.869,.794,.71,.866,.004],
    [1.906,.261,.788,.818,.746,.662,.818,0],
  ],
}
const posts:Post[]=micaRails.map(([z,,,a,y,x])=>[z,a,x,y])
const ink=paint(micaInk,.292),stem=paint(0x284744,.294)

// A folded pinch seam running between the wheelhouses. The rail sits
// proud of the paint exactly at the weld. Both leaves return under it.
function split(b:Car,s:number,z:number){
  const [,,x,w,h,,,dip]=rib(frame,z)
  const track=[0,.524,.869,1].map((k,i)=>{
    const left=x+k*(w-x)+[0,-dip,-.121*dip+.0026,0][i]
    const p=(j:number,u:number):V=>[s*(left+j),b.r+(h-b.r)*k,z+u]
    return [p(-.027,-.013),p(.005,-.005),p(.006,.005),p(-.024,.014)]
  })
  press(b,seal,track,s,0,2)
  press(b,cast,track,s,2,3)
  const lower=track[0]
  for(let j=1;j<4;j++){
    const heel=(i:number):V=>[lower[i][0],.253,lower[i][2]]
    sheet(b,j===2?cast:seal,lower[j-1],lower[j],heel(j),heel(j-1),[s,0,0])
  }
}

function rocker(b:Car,s:number){
  const {t,mid,fine}=b
  const p=(z:number,x:number,y:number):V=>[s*x,y,z]
  const edge=(z:number,x:number)=>{
    const a=(u:number,y:number)=>p(z,x+u,y)
    return mid?[a(-.107,.332),a(.008,.316),a(.017,.302),a(.037,.271),
      a(.035,.219),a(.019,.185),a(-.023,.174),a(-.167,.203)]:
      [a(-.077,.332),a(.019,.308),a(.032,.21),a(-.076,.179)]
  }
  const rows=[edge(-.696,.875),edge(-.607,.903),edge(-.206,.907),edge(.474,.911),edge(.648,.889)]
  if(mid){
    press(b,cast,rows,s,0,2)
    press(b,iron,rows,s,2,4)
    press(b,seal,rows,s,4,7)
  }else press(b,iron,rows,s)
  for(const a of [0,rows.length-1])t.face(rows[a],iron,[0,0,a?1:-1])
  if(!mid)return
  // Replaceable bumper insert, short of the trolley route.
  t.beam(flint,p(-.602,.93,.271),p(.524,.934,.266),.039,.033)
  const axis=flank(s)
  if(fine){
    for(const z of [-.511,.431])pin(b,p(z,.949,.267),axis,.009,steel)
    scrub(b,p(.319,.949,.263),axis,.157,.023,s>0?77:13)
  }
}

function doors(b:Car,s:number){
  const {t,fine}=b
  const side=flank(s)
  const slider=s>0
  const w=(x:number,y:number,z:number):V=>[s*x,y,z]
  split(b,s,-.526)
  split(b,s,.58)
  // The pressed side door has a vertical hook for sliding, and a
  // pivot pull on the driver's side. Neither sits above the glass.
  const z=slider?.389:-.341, y=.751
  const at=(a:number,h:number,x:number)=>w(.937+x,y+h,z+a)
  if(slider){
    insert(b,flint,at(0,0,0),side,.116,.232,.026,.079,.008)
    insert(b,coal,at(0,-.002,.004),side,.088,.195,.017,.039,.006)
    for(const u of [-.071,.071])t.beam(steel,at(.021,u,-.014),at(-.012,u,.023),.023,.026)
    t.beam(stem,at(-.011,-.082,.021),at(-.011,.086,.021),.026,.033,fine?.005:0)
    // Guide channel over the arch, with a retained roller and stop.
    roll(b,seal,[[-1.733,.043,.021,.011,.889,1.042],
      [-1.543,.061,.033,.015,.89,1.041],[-.578,.062,.032,.012,.888,1.026],
      [-.361,.047,.024,.009,.886,1.019]],true)
    t.beam(steel,w(.936,1.044,-1.656),w(.939,1.023,-.451),.027,.016)
    insert(b,cast,w(.958,1.032,-.616),side,.122,.086,.018,.094,.007)
    if(fine){
      for(const k of [-1,1])pin(b,w(.96,1.032,-.616+k*.036),side,.008,steel)
      t.beam(iron,w(.94,1.028,-.568),w(.903,.938,-.453),.026,.034)
      pin(b,w(.931,1.044,-1.712),side,.011,stem)
    }
  }else{
    insert(b,seal,at(0,0,-.002),side,.201,.091,.026,.074,.009)
    insert(b,iron,at(0,0,.003),side,.177,.071,.021,.034,.005)
    t.beam(stem,at(-.046,.014,-.014),at(-.069,.02,.013),.022,.028)
    t.beam(stem,at(.061,.015,-.009),at(.077,.015,.013),.026,.031)
    t.beam(flint,at(-.075,.022,.011),at(.083,.018,.013),.017,.026,.003)
    if(fine)pin(b,at(.038,.02,.026),side,.007,silver)
  }
  // Small removable sill shield with a deep struck lower return.
  const crease=[[-.481,.911],[-.401,.919],[-.107,.903],[.292,.909],[.538,.923]]
  const folds=crease.map(([z,x])=>[w(x-.038,.57,z),w(x+.015,.543,z),w(x+.017,.493,z),w(x-.047,.471,z)])
  press(b,cast,folds,s)
  for(const j of [0,folds.length-1])t.face(folds[j],iron,[0,0,j?1:-1])
  if(fine){
    for(const z of [-.41,.469])pin(b,w(.935,.516,z),side,.008,flint)
    t.beam(iron,w(.918,.512,-.396),w(.921,.511,.455),.009,.016)
  }
}

// The two front and rear wheelhouses are pressings over the base
// frame. Their inner faces are visibly separate from the turning tyre.
// An open land above the axle carrier leaves room for suspension travel.
function liner(b:Car,s:number,z:number){
  const wall=b.track-b.halfTyre-.53*b.r
  const point=(x:number,y:number,u:number):V=>[s*x,y,z+u]
  const n:V=[s,0,0]
  const rear=z<0
  const stations=b.mid?16:8
  const rim:V[]=[]
  for(let i=0;i<=stations;i++){
    const phi=Math.PI*(i/stations-.5)
    const u=.483*Math.sin(phi)
    const h=.626+.28*Math.cos(phi)
    rim.push(point(.323+.145*Math.cos(phi),h,u))
  }
  // Carry a dark back up to the top of the wing. The central portion
  // stays inboard of the complete steering and rolling envelope.
  for(let i=1;i<rim.length;i++){
    const a=rim[i-1],c=rim[i]
    const d=point(.334,.603,a[2]-z),e=point(.334,.603,c[2]-z)
    sheet(b,seal,d,a,c,e,n)
    const bevel=(v:V):V=>point(wall+.013,Math.min(v[1]+.021,rear?.971:.9),v[2]-z)
    sheet(b,iron,a,c,bevel(c),bevel(a),[0,-1,0])
  }
}

export function mica(car:Car,panelsOnly=false){
  if(car.model!==1)throw Error('Mica requires 2.40 m courier running gear')
  const b={...car,sill:.186,ink,accent:stem,livery:silver}
  if(!panelsOnly)monocoque(b,frame)
  glasshouse(b,frame,posts,1,undefined,micaRoof)
  micaEnds(b)
  for(const s of sides){
    for(const z of b.axles)liner(b,s,z)
    rocker(b,s)
    micaMirror(b,s)
    micaCell(b,s)
    if(b.mid)doors(b,s)
  }
  if(!panelsOnly)micaMotors(b)
}
