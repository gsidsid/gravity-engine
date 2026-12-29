import { metal } from '../../port/metalwork'
import { type Coating, X, Y, Z } from '../../vessel/geometry'
import { carrier, docket } from './passCarrier'
import { steamUrn, fireBridge, platen } from './passFire'
import { hands, brass, nickel, seal, steel, iron, oxide, gun } from './supportsKit'
import type { Bay } from './courtBay'

const slate=metal.satin(0x535957),lake=metal.enamel(0x3d635c)
const fire=metal.optic(0xea792c),live=metal.optic(0x96cead)
const ash=metal.grit(0x97643f),screen=metal.carbon(0x202523)
const board=metal.satin(0x7c766a),pearl=metal.ceramic(0xcac3a5)

// Blackened backstand in the recess behind the appliance. Each drip
// strip, baffle pack and thermal channel has a continuous bearing.
function stand(r:Bay){
  const {t,b,box,at}=r
  const x=3.943
  box(slate,4.311,1.671,-1.063,2.976,1.272,.119)
  for(const s of hands){
    box(b.ice?steel:board,x+s*.521,1.636,-1.011,1.026,1.247,.072)
    box(gun,x+s*.952,1.605,-.961,.066,1.189,.132)
    box(nickel,x+s*.979,1.651,-.9,.025,1.244,.05)
  }
  box(seal,x,2.077,-.967,1.795,.337,.143)
  for(let i=0;i<5;i++)box(i===4?brass:slate,x,1.954+.061*i,-.882,1.717,.025,.064)
  box(steel,x,1.902,-.867,1.829,.057,.146)
  box(iron,x,1.216,-.931,1.816,.382,.148)
  // Steam supply and capping collars on the service strip.
  for(const [u,w,m] of [[5.046,.024,brass],[5.141,.033,nickel]] as const){
    t.pipe(m,at(u,1.092,-.898),at(u,2.171,-.898),w,9)
    for(const y of [1.209,2.125])box(iron,u,y,-.939,w*2+.029,.074,.182)
  }
}

// A pressure inset at the operator's right hand carries a real needle
// and an illuminated strip. Immediately below, forks reach into a
// sterilising sleeve. One handle is turned outward for collection.
function controls(r:Bay){
  const {t,at,b,box}=r
  const x=5.487
  box(gun,x,1.935,-.843,.524,.554,.376)
  r.panel(b.ice?steel:b.dry?oxide:lake,x,1.948,-.648,.472,.451,.092,.027)
  t.turn(iron,at(x-.037,1.983,-.608),[[0,.153],[.049,.153],[.061,.138],[.061,.111],[.039,.111]],20,[Z,X,Y])
  t.pipe(pearl,at(x-.037,1.983,-.619),at(x-.037,1.983,-.561),.117,18)
  const cx=x-.037
  const tip=b.ice?-.066:b.dry?.014:.059
  t.beam(oxide,at(cx-tip*.16,1.948,-.552),at(cx+tip,2.058,-.552),.014,.016)
  r.stud(gun,cx,1.966,-.555,.019)
  // Fused enamel scale behind the pointer; the last two lines
  // are in oxide. Tilt each stroke back to the glass at its foot.
  for(let i=0;i<=12;i++){
    const a=(i-6)*.35,c=Math.cos(a),s=Math.sin(a)
    const tip=(rad:number,w:number,z:number)=>at(cx+rad*s+w*c,1.983+rad*c-w*s,z)
    const span=i%3?.0029:.0047,step=i%3?.089:.078
    t.face([tip(step,-span,-.5614),tip(step,span,-.5614),
      tip(.102,span,-.5581),tip(.102,-span,-.5581)],i>10?oxide:iron,Z)
  }
  box(screen,x,1.779,-.583,.361,.047,.067)
  lens(r,b.ice?live:fire,x-.021,1.779,-.5495,.234)
  box(slate,x,1.311,-.839,.492,.489,.405)
  box(iron,x,1.388,-.629,.454,.312,.064)
  box(steel,x,1.534,-.538,.439,.092,.208)
  for(const k of hands){
    const u=x+k*.102
    t.beam(nickel,at(u,1.333,-.556),at(u+k*.019,1.536,-.478),.035,.034)
    box(k<0?ash:gun,u,1.278,-.559,.067,.236,.071)
    box(brass,u,1.368,-.554,.075,.041,.08)
  }
  box(iron,x,1.147,-.59,.504,.118,.179)
  // A pressed, folded return at the toe holds a towel roll clear of
  // the full-width pass.
  box(board,x,1.038,-.129,.494,.087,.623)
  box(seal,x,1.073,-.133,.404,.062,.494)
  for(const s of hands)box(nickel,x+s*.173,1.146,-.108,.05,.168,.457)
  t.pipe(iron,at(x-.186,1.193,-.119),at(x+.186,1.193,-.119),.034,9)
  t.turn(pearl,at(x,1.193,-.119),[
    [-.159,.095],[-.138,.109],[.117,.109],[.14,.088],[.14,.053],
  ],12,[X,Y,Z])
}

// Only these two bevelled slots emit light. Their lower edges sit
// behind the front of the sleeve. They add no scene lights.
function lens(b:Bay,m:Coating,x:number,y:number,z:number,width:number){
  const {at,t}=b
  const l=x-width*.5,h=x+width*.5
  t.face([at(l,y-.012,z-.002),at(h,y-.012,z-.002),
    at(h,y+.012,z+.009),at(l,y+.012,z+.009)],m,Z)
}

export function hotCounter(r:Bay){
  const {b,box}=r
  stand(r)
  carrier(r)
  docket(r)
  controls(r)
  const x=3.941
  // All three appliances bear on the stone counter. The shadow line
  // at the rear is a separate grommet rail for the supply hoses.
  box(iron,x,1.043,-.274,2.075,.094,1.122)
  r.shoe(b.ice?steel:b.dry?oxide:lake,x,-.252,2.163,1.108,1.074,1.193,.045)
  box(nickel,x,1.188,-.264,2.079,.053,1.024)
  box(screen,x,1.126,.299,1.47,.082,.032)
  box(gun,x+.268,1.139,.319,.515,.045,.026)
  lens(r,b.dry?fire:live,x+.238,1.139,.332,.322)
  // Drag lever and inlaid scale in the shadow under the worktop.
  // The side of the heel is broad enough to operate with gloves.
  box(slate,x-.356,1.122,.317,.631,.048,.017)
  box(seal,x-.329,1.126,.326,.556,.017,.011)
  const handle=x-(b.ice?.481:b.dry?.316:.172)
  box(nickel,handle,1.123,.343,.043,.026,.039)
  r.panel(b.ice?lake:oxide,handle,1.121,.36,.094,.056,.035,.008)
  box(brass,handle,1.135,.377,.009,.022,.008)
  for(let j=0;j<7;j++){
    box(j===6?brass:nickel,x-.588+.086*j,1.154,.314,.012,.014,.006)
  }
  for(const s of hands){
    box(steel,x+s*.898,1.143,.299,.186,.051,.044)
    r.stud(gun,x+s*.897,1.143,.318,.021)
  }
  if(b.ice)steamUrn(r)
  else if(b.dry)platen(r)
  else fireBridge(r)
}
