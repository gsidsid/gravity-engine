import { formedTube, metal } from '../../port/metalwork'
import type { Bearing } from './supports'
import { cheek, forge, mica } from './pierSide'
import { brass, gun, hands, iron, nickel, seal, steel } from './supportsKit'
import { riserDie } from './riserDie'

const bronze=metal.satin(0x996544),jacket=metal.cord(0x2b3131)
const worn=metal.satin(0x928679),porcelain=metal.ceramic(0xb9b4a5)

// Copper. The cable shoe seats inside the plinth and above the traffic
// shield, never across a pedestrian opening. The raised end of the
// protected loop runs into the bottom of the actual control cabinet.
export function chase(a:Bearing,s:number,z:number,speaker:boolean){
  const {t,fine,corner}=a
  const {point:p,block,peel}=riserDie(a,s)
  const h=corner?.713:.524,q=z+.148
  block(iron,.447,(1.081+h)*.5,q,.209,1.114-h,.174)
  block(gun,.503,h+.072,q,.263,.106,.103)
  if(!fine||corner)return
  const x=speaker?.579:.561
  formedTube(t,speaker?bronze:jacket,[p(.463,.709,q),p(x,.709,q),p(x,1.203,q)],.033,.063,9)
  t.pipe(steel,p(x,1.047,q),p(x,1.095,q),.047,9)
  t.pipe(iron,p(x,1.084,q),p(x,1.173,q),.053,8)
  // The control lead has a smaller bend and its own compression gland.
  const e=z-.173
  block(iron,.364,.786,e,.138,.577,.145)
  formedTube(t,jacket,[p(.398,.657,e),p(.548,.657,e),p(.548,1.212,e)],.022,.051,8)
  t.pipe(worn,p(.548,1.097,e),p(.548,1.166,e),.033,8)
  block(steel,.529,.862,z-.007,.473,.056,.054)
  block(gun,.579,.863,z+.052,.285,.076,.102)
  block(worn,.57,.863,e,.083,.062,.076)
  peel(.63,.873,z+.038,.056,.118)
  // A covered desander is accessible from the shop return. Pressed ribs
  // are inset behind its dust-gasketed service cover on the reverse post.
  const reverse=cheek(a,-s)
  reverse.block(iron,.323,1.279,z,.441,.228,.064)
  for(const k of hands)reverse.block(worn,.367,1.279,z+k*.167,.021,.185,.036)
  reverse.block(seal,.356,1.239,z,.251,.052,.032)
}

// Public call unit. A split rain hood stands off a real black sound
// chamber. The hand position is separated from the pressure-test ports.
export function callPoint(a:Bearing,s:number,z:number){
  const {block,fold,turn,token,captive,peel}=riserDie(a,s)
  block(iron,.602,1.794,z,.492,.315,.036)
  block(seal,.621,1.793,z,.448,.271,.017)
  for(const k of hands){
    block(gun,.63,1.795,z+k*.236,.041,.362,.077)
    block(steel,.637,1.794+k*.152,z,.5,.035,.059)
    for(const m of hands)captive(.6685,1.795+k*.118,z+m*.234,.015)
  }
  for(let j=0;j<5;j++){
    const y=1.894-j*.05
    fold(j===1?worn:mica,.625,.665,y,z-.113,.198,.034)
    fold(j===4?steel:mica,.624,.658,y,z+.097,.19,.034)
  }
  block(worn,.645,1.797,z-.007,.023,.27,.045)
  block(steel,.623,1.59,z,.373,.024,.092)
  // A guard ring bears on the enclosure. Push cap and seal sit inside
  // the turned bore with a 6 mm lip and a drain slot beneath the button.
  const y=1.387
  turn(mica,y,z,[[.591,.138],[.615,.144],[.626,.133],[.626,.107]],12)
  turn(seal,y,z,[[.611,.119],[.672,.119],[.681,.11],[.681,.093],[.642,.093]],14)
  turn(bronze,y,z,[[.592,.083],[.659,.083],[.666,.076],[.666,0]],14)
  block(iron,.604,1.227,z,.139,.022,.034)
  for(const k of hands){
    const u=z+.202*k
    turn(steel,y,u,[[.591,.047],[.618,.047],[.621,.031],[.605,.031]],9)
    turn(jacket,y,u,[[.596,.028],[.605,.028],[.605,0]],8)
  }
  token(.5975,2.019,z-.129)
  peel(.5975,1.267,z-.192,.125,.12)
  peel(.5975,1.981,z+.147,.104,.154)
  peel(.5975,1.553,z+.184,.064,.128)
}

// Emergency hose point. The radial shoulders lie outside the open
// coupling, and the three pins are visible in the deep, non-emitting
// ceramic insert. The mass of the connector bears on a sealed backplate.
export function union(a:Bearing,s:number,z:number){
  const {block,cast,turn,boss,captive,peel,token}=riserDie(a,s)
  const y=1.624
  cast(iron,.592,1.646,z,.539,.755,.118,.038)
  turn(worn,y,z,[[.641,.202],[.681,.202],[.697,.186],[.697,.148],[.661,.148]],15)
  turn(seal,y,z,[[.646,.159],[.706,.159],[.716,.142],[.716,.119],[.672,.119]],14)
  turn(jacket,y,z,[[.646,.124],[.661,.124],[.661,0]],12)
  for(const k of hands){
    const u=z+.195*k
    block(forge,.696,y,u,.111,.107,.101)
    block(brass,.733,y,u,.058,.055,.043)
    captive(.7545,y,u,.019)
    for(const v of hands)captive(.651,y+.244*v,z+.192*k,.026)
  }
  for(const k of [-1,0,1]){
    const u=z+.052*k,h=y+(k===0?.06:-.026)
    boss(porcelain,.657,.675,h,u,.024,8)
    boss(nickel,.671,.69,h,u,.014,7)
  }
  token(.651,1.942,z+.007)
  peel(.5975,1.214,z-.112,.093,.166)
  peel(.651,1.337,z+.043,.081,.094)
}
