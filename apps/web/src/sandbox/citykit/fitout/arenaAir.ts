import type { District } from '../../urban/strata/station'
import { metal } from '../../port/metalwork'
import { type V, Y, Z } from '../../vessel/geometry'
import { type Bench, bench, brass, felt, gun, hands, iron, nickel, seal, steel } from './supportsKit'

const lake=metal.enamel(0x245147),alloy=metal.satin(0x86938e)
const dark=metal.carbon(0x182629),brake=metal.satin(0x8d6b42)
const weather=metal.grit(0x45453c),grate=metal.grate(0x384242)

// The cold-air inlet stands on the west sill, separated from the
// higher smoke outlet by the centre admission doors. The window
// cleaner and its stops finish beyond x = -10.1. The new brackets
// take their load at the slab edges. Nothing hangs on the glass.
export function arenaAir(b:District){
  const a=bench(b.t,b.theme,'North stand purge gallery',0,b.v-1.777,b.fine)
  const top=b.plinth-1.21
  const bottom=Math.min(9.774,b.plinth*.612)
  intake(a,bottom+.696,top)
  highBank(a,top)
  scupper(a,bottom)
}

// Folded extrusions, not stacked flat plates. The upper bend catches
// daylight, with the hem rolled back into the shadow underneath.
// The side rails close both ends and leave a free drainage path.
function blade(a:Bench,x:number,y:number,w:number,z:number,d:number,h:number){
  const {t,at,fine}=a
  const pair=(v:number,q:number):[V,V]=>[at(x-w*.5,y+v,z+q),at(x+w*.5,y+v,z+q)]
  const root=pair(h,0),toe=pair(-h*.64,d*.85),edge=pair(-h*.64,d),lip=pair(-h,d)
  const fold=(l:[V,V],r:[V,V],m:typeof steel,n:V)=>t.face([l[0],l[1],r[1],r[0]],m,n)
  fold(root,toe,gun,[0,d*.85,h*1.64])
  fold(toe,edge,alloy,Y)
  fold(edge,lip,lake,Z)
  if(fine){
    const seam=pair(-h,d-.067),bend=pair(-h*.88,d*.78)
    fold(lip,seam,iron,[0,-1,0])
    fold(seam,bend,dark,[0,-1,0])
    fold(bend,root,iron,[0,-d*.78,-h*1.88])
  }else fold(lip,root,iron,[0,-d,-2*h])
}

function intake(a:Bench,floor:number,cap:number) {
  const {box,t,at,stud,fine}=a
  const x=-7.534
  const low=floor+1.866,high=cap-.418,h=high-low,y=(high+low)*.5
  box(felt,x,y,.175,3.837,h,.272)
  box(dark,x,y,.329,3.67,h-.228,.146)
  // A short plenum below the stack drains through a separate sole.
  box(gun,x,low-.138,.461,4.183,.408,.868)
  box(lake,x,high+.16,.534,4.219,.534,1.031)
  box(alloy,x,high-.082,.96,4.109,.103,.355)
  box(seal,x,high-.159,.927,3.86,.084,.284)
  const pitch=(h-.431)/14
  for(let i=0;i<14;i++){
    const v=low+.214+pitch*(i+.5)
    if(i===5) {
      box(lake,x,v,.736,3.952,.415,.911)
      box(brake,x,v+.109,1.186,3.799,.112,.098)
    }else blade(a,x,v,3.874,.363,.552,.164)
  }
  for(const k of hands){
    const u=x+1.947*k
    box(lake,u,y,.583,.208,h+.147,1.091)
    box(steel,u-.079*k,y-.114,1.132,.079,h-.274,.123)
    box(iron,u,floor+.921,.297,.334,1.869,.438)
    box(weather,u,floor+.068,.428,.571,.191,.885)
    if(!fine)continue
    for(const v of [low+.306,low+pitch*5.5+.247,high-.527]){
      box(iron,u,v,1.085,.293,.31,.221)
      stud(brass,u,v,1.196,.065)
    }
    box(brake,u,floor+.736,.421,.421,.279,.349)
    box(dark,u,floor+1.319,.94,.199,.243,1.472)
  }
  // Small standing platform. The access is at the right end, next
  // to the clear bay. It faces the remaining 1.46 m wide roof walk.
  const stand=floor+1.469
  box(grate,x+.126,stand-.103,.845,4.817,.217,1.599)
  box(iron,x+.104,stand-.139,1.578,4.896,.319,.214)
  box(lake,x+.073,stand+.042,1.631,4.921,.173,.132)
  for(const u of [-9.726,-7.483,-5.291])
    box(gun,u,stand+.519,1.559,.107,1.197,.108)
  for(const v of [.586,1.116])t.pipe(v>.8?nickel:iron,at(-9.783,stand+v,1.56),at(-5.241,stand+v,1.56),v>.8?.054:.039,fine?8:5)
  for(const k of hands){
    const z=.849+k*.372
    box(gun,-4.879,floor+1.252,z,.094,2.589,.082)
    box(iron,-5.013,stand-.123,z,.387,.168,.132)
    box(brake,-4.889,floor+.046,z,.277,.156,.182)
  }
  for(let i=1;i<5;i++)box(i===1?lake:steel,-4.869,floor+i*.295,.851,.127,.067,.75)
  if(!fine)return
  box(steel,x,floor+1.078,.383,3.631,.222,.211)
  for(let i=0;i<5;i++){
    const u=x+.619*(i-2)
    box(iron,u,low-.123,.922,.143,.264,.124)
    stud(nickel,u,low-.116,.985,.04)
  }
}

function highBank(a:Bench,cap:number){
  const {box,t,at,fine,stud}=a
  const low=cap-3.733
  // The outlet is carried from above. The fan rail is in three
  // demountable sections, with one narrow inspection bay at the end.
  box(dark,9.048,cap-1.925,.206,12.197,3.412,.279)
  box(iron,9.058,cap-.107,.641,12.477,.282,1.233)
  box(lake,9.063,low+.092,.671,12.498,.229,1.189)
  box(brake,9.161,low-.055,1.161,12.184,.081,.274)
  const piers=[3.114,6.811,10.508,14.205]
  for(let j=0;j<piers.length;j++){
    const x=piers[j]
    box(gun,x,cap-1.944,.79,.244,3.559,1.076)
    box(steel,x,cap-.201,1.21,.497,.481,.489)
    if(j<3){
      const u=x+1.849
      for(let k=0;k<6;k++)blade(a,u,low+.535+.527*k,3.595,.306,.761,.196)
      if(fine)box(lake,u,cap-1.934,.51,.119,3.46,.442)
    }
    if(!fine)continue
    box(iron,x,low+.218,1.296,.319,.467,.21)
    stud(nickel,x,low+.254,1.399,.081)
    stud(gun,x,cap-.222,1.469,.064)
    t.beam(iron,at(x-.173,cap-.167,1.178),at(x-.173,cap-1.134,.389),.123,.099)
  }
  box(lake,14.696,cap-1.994,.687,.832,3.543,.833)
  box(steel,14.729,cap-2.063,1.119,.614,2.966,.127)
  box(gun,14.727,cap-1.504,1.184,.476,1.622,.093)
  box(brake,14.737,cap-1.449,1.25,.338,.577,.142)
  if(!fine)return
  for(const y of [cap-.816,cap-2.062]){
    box(iron,14.918,y,1.217,.224,.129,.17)
    stud(steel,14.925,y,1.308,.039)
  }
  box(gun,14.734,cap-2.876,1.168,.407,.808,.183)
  for(let j=0;j<5;j++)box(iron,14.727,cap-2.587-.144*j,1.257,.429,.072,.105)
}

function scupper(a:Bench,h:number){
  const {box,t,at,fine,stud}=a
  // The two channels discharge over the public lintel. They stop at
  // a real expansion joint beside the west stack.
  for(const [x,w] of [[-7.221,5.438],[5.828,20.461]]){
    box(dark,x,h+.396,1.447,w,.286,.167)
    box(iron,x,h+.246,1.531,w-.083,.163,.204)
    box(lake,x,h+.537,1.545,w-.036,.078,.196)
    if(fine)box(steel,x,h+.199,1.581,w-.216,.035,.177)
  }
  box(iron,-4.455,h+.353,1.469,.611,.579,.459)
  box(brake,-4.449,h+.391,1.697,.41,.319,.071)
  // Overhead duct follows the internal transom clear of the title,
  // signs and rear doors. The west side gets a removable cleanout.
  box(iron,3.034,h-.158,.948,23.811,.401,.559)
  box(gun,3.042,h-.371,1.079,23.784,.213,.516)
  box(seal,3.034,h-.454,1.214,23.689,.121,.325)
  for(const x of [-8.587,-4.426,3.219,10.523,14.773]){
    box(gun,x,h-.118,-1.388,.226,.307,4.986)
    box(lake,x,h-.322,.955,.339,.568,.862)
    if(!fine)continue
    box(steel,x,h-.546,1.143,.418,.101,.685)
    stud(brass,x,h-.292,1.38,.075)
    box(weather,x,h-.143,-3.553,.389,.379,.571)
    box(iron,x,h-.229,-1.479,.338,.133,3.871)
  }
  box(grate,-6.377,h-.211,-1.21,3.133,.461,2.48)
  box(lake,-6.341,h-.443,-1.196,3.321,.193,2.577)
  box(dark,-6.391,h-.52,-1.217,3.074,.139,2.302)
  if(!fine)return
  for(let j=0;j<7;j++)box(alloy,-6.389,h-.595,-2.134+j*.311,2.942,.078,.077)
  for(const k of hands){
    const x=-6.371+k*1.605
    box(gun,x,h-.373,-1.201,.161,.319,2.778)
    t.pipe(nickel,at(x,h-.503,-1.393),at(x,h-.503,-.928),.094,8)
  }
}
