import { metal } from '../../port/metalwork'
import { X } from '../../vessel/geometry'
import { vertical } from '../merchants/diningRoom'
import { hands, brass, steel, nickel, iron, oxide, seal } from './supportsKit'
import type { Bay } from './courtBay'
import { gratin, pressedBread } from './passServe'

const cast=metal.carbon(0x333936),ironstone=metal.ceramic(0xc4b596)
const ash=metal.grit(0x7b5133),char=metal.grit(0x302624)
const bay=metal.enamel(0x446155),burnt=metal.turned(0xa36846),slate=metal.satin(0x666f71)
const jacket=metal.enamel(0x496474),rubber=metal.elastic(0x363a37)

// Range. A counterweighted salamander and a rolled-edge gratin
// dish slide in opposite directions on insulated guides. The back
// rail is unbroken so the hot pan cannot drop into the extraction slot.
export function fireBridge(r:Bay){
  const {at,t,box}=r,x=3.942
  for(const s of hands){
    const u=x+s*.773
    box(iron,u,1.518,-.642,.141,.636,.273)
    box(steel,u,1.568,-.496,.072,.648,.041)
    box(brass,u,1.769,-.491,.116,.147,.073)
    box(slate,u,1.28,-.274,.142,.172,.763)
    box(cast,x+s*.439,1.229,-.219,.046,.057,.798)
  }
  r.shoe(iron,x,-.227,1.496,.821,1.669,1.789,.063)
  r.shoe(bay,x,-.238,1.522,.827,1.749,1.851,.069)
  box(cast,x,1.797,.173,1.297,.107,.047)
  for(const y of [1.769,1.807])box(slate,x,y,.199,1.166,.014,.021)
  box(steel,x,1.688,.176,1.374,.06,.058)
  // Quartz banks are recessed in a ceramic liner. The heat control
  // handle straddles a shadow joint in the front of the bridge.
  box(ironstone,x,1.663,-.227,1.31,.044,.678)
  for(let j=0;j<4;j++){
    const z=-.448+j*.143
    t.pipe(j===2?oxide:burnt,at(x-.628,1.638,z),at(x+.628,1.638,z),.022,7)
  }
  for(const s of hands)box(brass,x+.333*s,1.702,.232,.041,.081,.16)
  t.pipe(ash,at(x-.381,1.716,.303),at(x+.381,1.716,.303),.033,10)
  box(steel,x,1.257,-.683,1.346,.092,.107)
  r.shoe(slate,x,-.154,1.174,.676,1.233,1.299,.039)
  box(cast,x,1.289,-.153,1.051,.064,.581)
  const z=-.117
  r.shoe(ironstone,x,z,.984,.512,1.31,1.369,.049)
  r.shoe(char,x,z,.903,.451,1.356,1.379,.038)
  gratin(r,x,z)
  for(const s of hands){
    box(nickel,x+s*.525,1.343,z,.132,.035,.199)
    box(ash,x+s*.577,1.356,z,.067,.054,.176)
  }
  box(iron,x-.343,1.288,.195,.437,.049,.052)
  box(ash,x-.347,1.287,.265,.359,.063,.118)
}

// Frost. A double-skinned insulated soup boiler. The shoulder band
// compresses the lid into the body beneath a continuous safety bridge.
// The opposite side carries a visible level tube and return to the riser.
export function steamUrn(r:Bay){
  const {t,at,box}=r,x=4.163,z=-.39
  t.turn(iron,at(x,1.192,z),[
    [0,.239],[.033,.342],[.108,.353],[.152,.304]
  ],22,vertical)
  t.turn(jacket,at(x,1.283,z),[
    [0,.28],[.046,.349],[.081,.363],[.544,.363],[.578,.339],[.586,.292],
  ],26,vertical)
  t.turn(nickel,at(x,1.825,z),[[0,.36],[.016,.374],[.043,.374],[.057,.335]],24,vertical)
  t.turn(rubber,at(x,1.876,z),[[0,.299],[.012,.338],[.046,.338],[.046,.275]],24,vertical)
  t.turn(slate,at(x,1.905,z),[[0,.281],[.022,.321],[.084,.301],[.102,.244],[.11,.0]],24,vertical)
  t.pipe(brass,at(x,2.009,z),at(x,2.122,z),.049,10,.036)
  t.pipe(iron,at(x,2.083,z),at(x,2.129,z),.061,10)
  for(const s of hands){
    const a=x+s*.379
    box(steel,a,1.849,z,.108,.184,.134)
    box(iron,a,1.788,z,.117,.058,.17)
    t.beam(steel,at(a,1.901,z),at(x+.214*s,2.077,z),.057,.066)
  }
  box(steel,x,2.077,z,.504,.067,.084)
  // Stemmed delivery valve with detachable ceramic nozzle.
  t.pipe(cast,at(x,1.53,-.105),at(x,1.53,.163),.052,13)
  t.pipe(nickel,at(x,1.53,-.081),at(x,1.53,.024),.081,14)
  t.pipe(brass,at(x,1.41,.139),at(x,1.629,.139),.042,12)
  t.pipe(ironstone,at(x,1.419,.139),at(x,1.38,.139),.036,12,.029)
  t.beam(oxide,at(x,1.619,.14),at(x-.087,1.733,.196),.044,.056)
  box(rubber,x-.114,1.735,.197,.138,.052,.072)
  // The splash receiver and drip screen return into a covered drain.
  box(iron,x,1.224,.093,.574,.048,.285)
  for(let j=0;j<6;j++)box(steel,x-.224+j*.089,1.25,.097,.038,.021,.221)
  t.turn(ironstone,at(x,1.25,.122),[[0,.057],[.034,.079],[.088,.087],[.1,.082],[.093,.073],[.02,.058],[.018,0]],13,vertical)
  // The cup's glaze changes at the rolled lip. Recess the surface
  // of the broth below the rim, over the drip grating.
  t.pipe(metal.ceramic(0x7a492d),at(x,1.326,.122),at(x,1.331,.122),.072,15)
  const handle=metal.ceramic(0xb7a27e)
  const p=at(x+.075,1.334,.122),q=at(x+.122,1.338,.122)
  const u=at(x+.124,1.292,.122),v=at(x+.072,1.279,.122)
  t.pipe(handle,p,q,.011,7)
  t.pipe(handle,q,u,.012,7)
  t.pipe(handle,u,v,.01,7)
  // Copper-coloured clamps at the bands are actual catches. The
  // delivery tube has a calibration strip proud of its shield.
  for(const s of hands){
    const u=x+.241*s
    box(slate,u,1.843,-.121,.076,.144,.062)
    box(iron,u,1.822,-.087,.092,.055,.042)
    box(brass,u,1.788,-.066,.042,.118,.021)
    r.stud(nickel,u,1.819,-.054,.014)
  }
  const pillar=3.342
  box(jacket,pillar,1.561,-.465,.341,.723,.403)
  r.panel(steel,pillar,1.544,-.253,.268,.582,.082,.025)
  box(seal,pillar,1.552,-.208,.133,.453,.036)
  t.pipe(ironstone,at(pillar,1.342,-.184),at(pillar,1.764,-.184),.022,8)
  t.pipe(brass,at(pillar,1.328,-.181),at(pillar,1.499,-.181),.031,9)
  for(const y of [1.339,1.762])box(nickel,pillar,y,-.188,.132,.049,.112)
  for(let i=0;i<=8;i++){
    const w=i%4===0?.058:.031
    box(i===8?oxide:nickel,pillar+.099-w*.5,1.401+.037*i,-.211,w,.007,.014)
  }
  t.pipe(brass,at(pillar,1.698,-.384),at(x-.309,1.698,-.384),.034,10)
  t.pipe(slate,at(pillar,1.33,-.446),at(x-.204,1.33,-.446),.043,10)
  t.pipe(iron,at(pillar,1.838,-.443),at(pillar,1.838,-1.021),.044,8)
  box(oxide,pillar,1.846,-.439,.382,.087,.448)
}

// Copper. A high-pressure sandwich press with its iron lid parked
// open. The torsion beam, crank and return lever share one hinge shaft.
export function platen(r:Bay){
  const {t,at,box}=r,x=3.973,y=1.356,z=-.643
  r.shoe(cast,x,-.236,1.38,.791,1.207,1.303,.043)
  for(let i=0;i<11;i++)box(i===2?burnt:slate,x-.552+.113*i,1.312,-.214,.042,.029,.636)
  const angle=.951,v=Math.cos(angle),u=Math.sin(angle)
  const normal:[number,number,number]=[0,v,-u]
  const long:[number,number,number]=[0,u,v]
  const atDeck=(a:number,d:number,h:number)=>at(x+a,y+d*u+h*v,z+d*v-h*u)
  t.box(burnt,atDeck(0,.427,.0),[1.401,.132,.822],.038,[X,normal,long])
  t.box(cast,atDeck(0,.443,-.077),[1.296,.062,.734],0,[X,normal,long])
  for(let i=0;i<6;i++)
    t.box(slate,atDeck(0,.14+.11*i,-.112),[1.165,.037,.042],0,[X,normal,long])
  t.pipe(iron,at(x-.864,y,z),at(x+.864,y,z),.082,13)
  for(const s of hands){
    const a=s*.767
    box(oxide,x+a,1.286,z,.124,.199,.23)
    t.pipe(brass,at(x+a-.105,y,z),at(x+a+.104,y,z),.097,12)
    t.beam(iron,atDeck(s*.646,.55,.063),atDeck(s*.59,.961,.037),.069,.082)
  }
  t.pipe(ash,atDeck(-.624,.955,.042),atDeck(.624,.955,.042),.047,14)
  pressedBread(r,x)
}
