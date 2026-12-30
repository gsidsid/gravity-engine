import { metal } from '../../port/metalwork'
import { Z } from '../../vessel/geometry'
import { station, type Station } from '../fitout/ballastKit'
import { type Yard, iron, seal, steel, nickel, sides } from './yard'

const bronze=metal.turned(0x957354),shoe=metal.satin(0x797970)
const frost=metal.enamel(0xa0b8c1),lava=metal.grit(0x7a4f3b)
const mica=metal.enamel(0x3d494a),ember=metal.enamel(0xa25831)

// Water runs along the cover over the two control heads, away from
// the pivot joints and the row counter. The narrow panel is hinged
// separately so a mechanic can reach the brake without opening both.
function receiver(b:Yard,{block,fold,nut,point,t}:Station){
  block(iron,-.019,6.594,6.629,8.137,-.027,.047)
  for(const [x,w] of [[-1.277,3.907],[2.012,2.538]]){
    fold(b.frame,x,w,[[6.766,.018],[6.766,.088],[6.824,.146],[7.769,.146],[7.847,.068],[7.847,.018]],true)
    block(mica,x,w-.143,6.871,7.051,.134,.162)
    if(!b.fine)continue
    for(const s of sides){
      const p=x+s*(w*.5-.271)
      block(steel,p,.211,7.658,7.819,.092,.179)
      t.pipe(iron,point(p-.073,7.748,.186),point(p+.073,7.748,.186),.035,7)
      nut(nickel,p,6.955,.162,.029)
    }
  }
  block(seal,2.487,1.101,7.162,7.526,.114,.176)
  fold(shoe,-.01,6.863,[[7.909,-.025],[7.909,.211],[7.975,.211],[8.075,.082],[8.075,-.025]],true)
  if(!b.fine)return
  for(const h of [7.24,7.345,7.45])
    block(steel,2.499,1.012,h-.019,h+.019,.167,.213)
  block(b.paint,-1.894,1.989,7.167,7.564,.126,.166)
  block(iron,-1.925,1.684,7.246,7.422,.154,.187)
  block(steel,-1.924,1.532,7.263,7.292,.173,.197)
  t.pipe(bronze,point(-3.408,6.553,.051),point(-3.408,7.934,.051),.076,10)
  for(const h of [6.707,7.764])block(iron,-3.384,.191,h-.055,h+.055,-.04,.139)
}

// Frost uses an insulated drive cover above the freeze line and a
// heated inspection window. The lower compression rail is removable,
// with a recessed gasket between the matching ceramic leaves.
function winter(b:Yard,{block,fold,nut}:Station){
  block(iron,-.067,6.781,6.624,8.328,-.033,.081)
  block(b.frame,-2.851,1.042,6.738,8.226,.035,.116)
  for(const [x,w] of [[-.596,3.273],[2.159,2.066]]){
    fold(frost,x,w,[[6.978,.056],[6.978,.104],[7.045,.171],[8.068,.171],[8.164,.075],[8.164,.056]],true)
    if(!b.fine)continue
    for(const s of sides){
      const u=x+s*(w*.5-.136)
      block(shoe,u,.088,6.876,7.158,.087,.197)
      nut(iron,u,7.086,.197,.028,.012)
    }
  }
  block(b.skin,.506,5.518,6.723,6.932,.057,.157)
  block(seal,-2.847,.826,7.033,7.906,.092,.152)
  for(let i=0;i<3;i++)block(steel,-2.845,.744,7.111+.257*i,7.224+.257*i,.141,.194)
  block(mica,-.957,1.616,7.432,7.757,.139,.203)
  if(!b.fine)return
  block(b.frame,-.963,1.384,7.494,7.699,.198,.213)
  block(nickel,-.956,1.472,7.451,7.503,.188,.216)
  block(steel,-.06,6.872,8.246,8.353,-.015,.148)
  block(b.paint,-2.981,.462,6.807,6.908,.085,.143)
  for(const x of [-3.029,-1.354,.669,2.393])nut(shoe,x,8.302,.148,.037,.021)
}

// The dry installation keeps the shutter brake in a sand-tight
// reduction housing. A manual cross shaft and two pillow blocks sit
// in the protected gap between the housing and the inspection plates.
function reducer(b:Yard,{block,point,t,nut,fold}:Station){
  const q=2.179
  block(iron,-.044,6.935,7.858,8.263,-.062,.094)
  block(lava,-.806,4.98,6.824,7.447,-.054,.052)
  block(b.frame,q,1.785,6.686,7.976,-.027,.127)
  t.pipe(shoe,point(-3.278,7.633,.071),point(1.47,7.633,.071),.074,b.fine?10:6)
  for(const p of [-3.133,.893]){
    block(ember,p,.248,7.293,8.051,-.019,.164)
    block(steel,p,.172,7.534,7.739,.151,.187)
    if(b.fine)nut(iron,p,7.635,.187,.041)
  }
  t.pipe(shoe,point(q,7.286,.119),point(q,7.286,.187),.419,b.fine?18:12)
  block(iron,-1.334,2.658,6.935,7.359,.025,.084)
  fold(b.frame,-.008,7.016,[[8.139,-.027],[8.139,.172],[8.212,.172],[8.313,.071],[8.313,-.027]],true)
  if(!b.fine)return
  t.pipe(iron,point(q,7.286,.158),point(q,7.286,.223),.176,10)
  nut(bronze,q,7.286,.223,.098,.016)
  for(let j=0;j<6;j++){
    const a=j*Math.PI/3
    nut(iron,q+.339*Math.cos(a),7.286+.339*Math.sin(a),.187,.034)
  }
  for(const i of [-1,1]){
    const p=-1.294+i*.636
    block(b.frame,p,1.236,6.987,7.306,.06,.128)
    block(steel,p,.704,7.073,7.122,.113,.155)
  }
  for(const x of [-2.256,-.557,.316])block(shoe,x,.067,7.649,7.993,.033,.157)
  block(iron,.179,.527,7.481,7.786,.029,.149)
  block(steel,.186,.384,7.582,7.668,.107,.168)
  for(const s of sides)nut(nickel,q+s*.691,6.817,.127,.044)
}

// All service work mounts on the existing lintel face above the
// vacancy display. No part protrudes beyond the lot frontage.
export function driveAccess(b:Yard,x:number){
  const a=station(b.t,[x,0,b.v-.2765],Z)
  if(b.ice)winter(b,a)
  else if(b.dry)reducer(b,a)
  else receiver(b,a)
}
