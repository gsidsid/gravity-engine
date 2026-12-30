import { metal } from '../../../port/metalwork'
import { type Rig, ahead, glass, nickel, pair, seal, steel, up } from './kit'
import { downlight } from './houseWash'
import { porchLamp, smoke } from './listeningLight'

const blue=metal.enamel(0x245967),aqua=metal.enamel(0x417c7c)
const ash=metal.grit(0xb8a57f),pewter=metal.enamel(0xacbcb9)
const ivory=metal.ceramic(0xe0ded0),cool=metal.optic(0x7cc7cc)

// Low composite drain shoe. Sealant and metal meet either side of a
// narrow timber thermal break instead of external speaker clamps.
function jamb(b:Rig,x:number,end:boolean){
  const {box,p,fine,t,at}=b,d=p.depth,w=end?.126:.098
  box(seal,x,1.622,d+.062,w,3.106,.104)
  box(ash,x,1.45,d+.113,w*.64,2.281,.053)
  t.loft(blue,[[.011,.119,.104,.017],[.145,.122,.095,.019],
    [.387,.094,.07,.013]],at(x,0,d+.081),up)
  box(pewter,x,2.617,d+.078,w+.046,.433,.174)
  if(fine){
    box(nickel,x,.409,d+.111,.086,.116,.088)
    b.bolt(x,.41,d+.155,.011)
  }
}

// The translucent strip curves around each end of the canopy, above
// the registration of the glass. The wiper recess sits under the sill.
function bay(b:Rig,x:number,width:number,i:number){
  const {box,p,t,at,plate,fine}=b,d=p.depth,w=width-.198
  const s=i===0?p.hand:-p.hand
  box(steel,x,.252,d+.04,w+.064,.351,.129)
  box(blue,x,.117,d+.109,w-.137,.062,.098)
  box(pewter,x,.284,d+.117,w-.07,.231,.121)
  box(nickel,x,.428,d+.073,w+.097,.052,.213)
  box(aqua,x+s*(w*.5-.304),.287,d+.178,.383,.134,.033)
  if(fine)box(seal,x+s*(w*.5-.301),.272,d+.196,.251,.029,.018)

  box(blue,x,2.882,d+.047,w+.139,.571,.138)
  const r=.131,a=w*.5-.292
  plate(aqua,x,2.889,d+.109,w-.067,.422,.121,.063)
  // U-shaped folded lens, pressed on a shallow white backplate.
  const y=2.83,origin=at(x,0,d)
  t.loft(ivory,[[.134,w*.5-.114,.216,.107,0,y+.049],[.191,w*.5-.143,.181,.083,0,y+.025]],origin,ahead)
  plate(blue,x,y+.013,d+.187,w-.396,.269,.043,.113)
  box(porchLamp,x,y+.065,d+.211,a*2-.024,.025,.021)
  for(const e of pair){
    const u=x+e*(a-.015)
    const angle=e*p.side>0?0:Math.PI*.5
    t.turn(porchLamp,at(u,y+.065-r,d+.211),[[-.008,r-.011],[-.009,r+.011],[.011,r+.011],[.01,r-.011]],
      fine?9:5,ahead,angle,angle+Math.PI*.5)
    if(fine)b.bolt(x+e*(w*.5-.082),2.886,d+.1695,.012)
  }
  box(ash,x,2.628,d+.091,w+.045,.054,.196)
  box(seal,x,2.619,d+.185,w-.077,.023,.042)
}

function crown(b:Rig){
  const {box,mid:x,span:w,p}=b,d=p.depth
  box(blue,x,3.14,d+.116,w+.024,.107,.178)
  box(nickel,x,3.171,d+.199,w+.064,.028,.047)
}

function entry(b:Rig,u:number){
  const {box,plate,p,t,rod,fine}=b
  const {depth:d,door:x,entry:e,hand:h}=p
  box(blue,x,2.806,d-.057,e+.019,.719,.332)
  plate(pewter,x,2.657,d+.115,e-.059,.335,.215,.077)
  box(smoke,x,2.473,d-.177,e-.212,.107,.709)
  box(porchLamp,x,2.414,d-.14,e-.341,.027,.118)
  for(const s of pair){
    const a=x+s*(e*.5-.11)
    box(steel,a,1.252,d-.107,.115,2.464,.497)
    box(seal,a,1.259,d-.325,.158,2.41,.174)
    box(aqua,a,1.387,d+.136,.15,2.399,.087)
    box(pewter,a,.24,d+.126,.182,.421,.159)
    box(nickel,a,1.163,d+.179,.074,1.358,.059)
    if(fine){
      box(cool,a,1.616,d+.207,.039,.201,.011)
      b.bolt(a,.609,d+.2085,.013)
    }
  }
  // A hooded record return with rubber rollers. The short open shelf
  // can support a stack while the glass receipt reader checks it in.
  const first=t.pos.length
  box(blue,u,1.592,d+.014,.686,3.134,.153)
  box(ash,u-h*.253,1.687,d+.091,.082,2.845,.056)
  const v=u+h*.052
  plate(ivory,v,1.164,d+.116,.529,1.893,.157,.101)
  plate(aqua,v,.641,d+.189,.424,.669,.062,.062)
  box(steel,v,1.126,d+.172,.479,.242,.103)
  box(seal,v,1.147,d+.22,.418,.109,.022)
  rod(nickel,[v-.195,1.108,d+.222],[v+.195,1.108,d+.222],.017,10)
  box(pewter,v,1.044,d+.183,.513,.051,.15)
  plate(blue,v,1.54,d+.188,.332,.311,.058,.041)
  box(glass,v,1.551,d+.214,.249,.132,.028)
  box(cool,v,1.529,d+.229,.107,.018,.009)
  plate(blue,v,1.839,d+.145,.467,.138,.223,.046)
  box(porchLamp,v,1.766,d+.221,.292,.023,.05)
  if(fine){
    box(nickel,v,.844,d+.222,.223,.044,.032)
    for(const s of pair)b.bolt(v+s*.128,1.43,d+.217,.01)
  }
  downlight(b,first,v,1.759,d+.242,.313)
}

export const runaFront={jamb,bay,crown,entry}
