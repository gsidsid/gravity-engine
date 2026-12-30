import { metal } from '../../port/metalwork'
import { Z } from '../../vessel/geometry'
import { station } from '../fitout/ballastKit'
import { type Yard, iron, seal, steel, nickel, sides } from './yard'

const brass=metal.satin(0x977c54),zinc=metal.satin(0x8f9690)
const liner=metal.enamel(0xaeccd0),pad=metal.elastic(0x303435)
const bronze=metal.turned(0x987260),rim=metal.enamel(0x905130)

// The same reader fits all three cabinets. Keep the two reader rails,
// the operator's recess, the anti-glare visor and its AC feed clear.
// The three return walls are part of the existing machine reservation.
export function rainCase(b:Yard,x:number,z:number){
  const {block,point,fold,nosing,nut,t}=station(b.t,[x,0,z],Z)
  if(b.ice){
    // A foam-filled enclosure leaves space for the supply elbow above
    // its removable right cheek. Thermal break at the base, anti-frost
    // slots over the knuckle-height warming rail, no exposed fasteners.
    for(const s of sides){
      const a=s*1.062,h=s<0?2.364:2.106
      block(b.frame,a,.57,.137,h,-.929,-.086)
      block(pad,a,.548,.074,.264,-.518,.038)
      fold(liner,a,.491,[[.216,-.113],[.216,.067],[.315,.166],[h-.132,.166],[h-.018,.052],[h-.018,-.113]],true)
      block(iron,a,.432,1.088,1.314,.141,.199)
      block(steel,a,.392,1.224,1.272,.176,.291)
      if(!b.fine)continue
      block(pad,a+s*.202,.026,.394,h-.176,.148,.187)
      for(const y of [1.114,1.154,1.194])block(zinc,a,.325,y-.009,y+.009,.183,.231)
      block(b.skin,a,.299,.507,.831,.153,.181)
      block(b.frame,a,.247,.771,.79,.176,.192)
      block(b.frame,a,.323,h-.434,h-.385,.152,.21)
    }
    return
  }
  if(b.dry){
    // The cash safe is shielded against trolley strikes. Flexible
    // couplings allow the worn rub strips to be changed in isolation.
    // The extractor sits behind an offset pair of sand baffles.
    block(b.frame,-1.139,.674,.196,2.315,-.936,-.124)
    block(rim,-1.128,.583,1.034,2.239,-.186,.078)
    block(seal,-1.116,.466,1.43,2.134,.053,.103)
    for(let j=0;j<5;j++){
      const y=1.519+j*.132
      fold(bronze,-1.115,.406,[[y-.053,.092],[y-.053,.201],[y+.012,.201],[y+.079,.092]],true)
    }
    block(iron,.999,.422,.144,1.612,-.948,-.046)
    block(steel,.997,.37,.451,1.529,-.092,.062)
    block(rim,.999,.309,.749,1.411,.032,.105)
    for(const s of sides){
      const u=s*1.033
      block(iron,u,.467,.194,.727,-.15,.161)
      block(pad,u,.423,.252,.645,.142,.228)
      nosing(b.paint,u,.503,.449,.202,.295,s<0?1:0)
      if(!b.fine)continue
      for(const j of sides)nut(steel,u+j*.136,.348,.228,.027)
    }
    if(!b.fine)return
    block(iron,-1.11,.416,1.19,1.283,.059,.128)
    block(steel,-1.093,.227,1.212,1.259,.106,.147)
    block(iron,.992,.178,1.142,1.275,.071,.142)
    nut(bronze,.994,1.193,.142,.049,.024)
    t.pipe(iron,point(1.252,.274,-.267),point(1.252,1.485,-.267),.051,9)
    for(const y of [.356,1.428])block(bronze,1.21,.174,y-.046,y+.046,-.34,-.167)
    return
  }
  // Range. Recessed wet shelf, stainless collector and brass waste
  // on the left; the other return protects a lockable pull-out
  // service drawer. All four screwed corners remain reachable.
  block(b.frame,-1.122,.675,.212,2.314,-.927,-.127)
  block(b.paint,-1.109,.562,1.494,2.183,-.206,.043)
  block(iron,-1.12,.584,1.082,1.478,-.157,-.064)
  fold(zinc,-1.145,.633,[[.902,-.145],[.902,.152],[.984,.234],[1.044,.234],[1.044,-.145]],true)
  block(seal,-1.174,.479,1.018,1.058,-.057,.16)
  block(iron,1.036,.522,.282,1.928,-.934,-.048)
  block(b.paint,1.047,.446,.659,1.864,-.086,.122)
  block(nickel,1.036,.312,1.292,1.374,.088,.176)
  if(!b.fine)return
  block(b.paint,-1.104,.529,.282,.847,-.184,-.048)
  block(iron,-1.103,.29,.113,.246,-.224,.117)
  t.pipe(brass,point(-1.111,.176,.034),point(-1.111,.927,.034),.049,10)
  for(const h of [.351,.773])block(steel,-1.111,.184,h-.043,h+.043,-.082,.102)
  for(let j=0;j<6;j++){
    const u=-1.36+j*.076
    block(brass,u,.033,1.046,1.063,-.018,.129)
  }
  block(iron,-1.103,.44,1.678,1.977,.029,.064)
  for(const h of [1.729,1.821,1.913])block(steel,-1.11,.396,h-.023,h+.023,.041,.113)
  for(const j of sides){
    nut(brass,1.048+j*.144,.738,.122,.024)
    nut(brass,1.048+j*.144,1.784,.122,.024)
  }
  block(seal,1.038,.194,1.177,1.253,.111,.146)
}
