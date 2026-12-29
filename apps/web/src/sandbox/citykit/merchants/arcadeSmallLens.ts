import { metal, formedTube } from '../../port/metalwork'
import { type V, add, along, mul, unit } from '../../vessel/geometry'
import { type Stall, cabinet, register, pair, up, forward, char, lead, tin, nickel,
  gold, walnut, cold, glass, reed, tan, navy } from './arcadeKit'

const rubber=metal.elastic(0x232624),anodised=metal.satin(0x48515a)
const antireflection=metal.glass(0x224858),specular=metal.glass(0x638d90)
const felt=metal.cord(0x515c55),brown=metal.grit(0x75472c)

function tripod(b:Stall){
  const {box,rod,t,at,detail}=b
  const x=.606,z=-.033
  // Folding centre spreader and three legs. The lower sliding sleeves
  // are polished. The dark fixed sections terminate in individual collets.
  for(const [u,v] of [[.185,-.306],[.719,.414],[1.024,-.242]]){
    const leg=(f:number):V=>[u+(x-u)*f,.89+.622*f,v+(z-v)*f]
    if(!detail){
      box(rubber,u,.893,v,.116,.041,.095)
      rod(tin,leg(0),leg(.454),.019,12)
      rod(char,leg(.388),leg(1),.033,14,.044)
    }else{
      rod(rubber,leg(.014),leg(.057),.036,9,.023)
      rod(anodised,leg(.357),leg(.43),.041,10)
      rod(gold,leg(.418),leg(.441),.039,11)
      rod(tin,leg(.312),[x,1.145,z],.013,8)
      rod(lead,leg(.288),leg(.34),.03,8)
    }
  }
  if(!detail){
    rod(lead,[x,1.365,z],[x,1.519,z],.076,16,.102)
    rod(nickel,[x,1.478,z],[x,1.615,z],.045,14)
    box(char,x,1.568,z,.206,.088,.154)
    return
  }
  rod(anodised,[x,1.117,z],[x,1.412,z],.026,10)
  rod(lead,[x,1.118,z],[x,1.162,z],.054,11)
  t.band(tin,at(x,1.443,z),.022,.054,.107,.069,0,14,up)
  rod(lead,[x,1.547,z],[x,1.547,z+.146],.051,14)
  rod(nickel,[x,1.547,z+.131],[x,1.547,z+.166],.044,12)
  rod(char,[x,1.547,z+.16],[x,1.547,z+.183],.032,9)
  rod(tin,[x+.054,1.58,z],[x+.262,1.45,z+.126],.014,7)
  rod(rubber,[x+.236,1.466,z+.109],[x+.399,1.365,z+.209],.026,10,.036)
}

function scope(b:Stall){
  const {t,at,detail,field}=b
  const center=at(.606,1.673,-.033),axis=unit([-.727,.189,.649])
  const axes=along(center,add(center,axis))
  if(!detail){
    t.turn(field,center,[[-.218,0],[-.218,.047],[-.1,.073],[.107,.073],
      [.205,.103],[.319,.103],[.319,0]],12,axes)
    t.turn(char,center,[[-.364,0],[-.364,.038],[-.296,.036],[-.234,.051],
      [-.204,.047],[-.204,0]],10,axes)
    t.band(rubber,center,.268,.415,.113,.097,0,14,axes)
    return
  }
  // Recess the convex objective behind a blackened sun hood. The first
  // reflection breaks around a small arc of the retaining ring.
  t.band(nickel,center,.323,.34,.105,.087,.003,21,axes)
  t.turn(antireflection,center,[[.312,.093],[.342,.093],[.346,.078],[.35,.044],
    [.352,0]],24,axes)
  t.turn(specular,center,[[.339,.091],[.347,.081],[.35,.071]],8,axes,.53,1.531)
  t.band(tin,center,.397,.411,.116,.106,0,22,axes)
  t.band(b.bead,center,.236,.256,.11,.096,.004,18,axes)
  t.band(char,center,-.057,.015,.088,.065,.005,16,axes)
  t.band(nickel,center,-.175,-.139,.069,.053,.004,18,axes)
  t.band(rubber,center,-.275,-.242,.055,.036,0,17,axes)
  t.band(tin,center,-.38,-.347,.042,.032,0,14,axes)
  // Milled focus grip. Its index marks sit on the fixed brass drum.
  t.band(gold,center,.043,.116,.082,.063,0,21,axes)
  for(let j=0;j<14;j++){
    const a=j*Math.PI/7
    t.turn(lead,center,[[.05,.08],[.051,.085],[.089,.085],[.093,.081]],2,axes,a,a+.193)
  }
  const top=add(center,mul(axes[1],.057))
  t.pipe(anodised,top,add(top,mul(axes[1],.071)),.028,13,.033)
  t.pipe(tin,add(top,mul(axes[1],.052)),add(top,mul(axes[1],.079)),.035,13)
}

function service(b:Stall){
  const {t,at,box,rod,detail,field}=b
  // Hinged field case. Only one pair is set out. The two objective bells
  // sit in one recessed felt pad with a narrow central focusing bridge.
  const x=-.216,z=.262
  if(!detail){
    box(brown,x,.907,z,.512,.077,.404)
    box(felt,x,.946,z,.473,.012,.348)
    b.plate(brown,x,1.093,.056,.509,.352,.048,.027)
    rod(anodised,[-.463,.869,-.401],[-.463,1.637,-.401],.024,12)
    box(lead,-.246,1.631,-.396,.489,.059,.084)
    box(field,-.055,1.626,-.199,.106,.07,.45)
    t.band(anodised,at(-.057,1.597,.114),0,.043,.17,.127,0,13,up)
    return
  }
  b.plate(reed,x,1.1,.081,.462,.295,.019,.029)
  box(tan,x,1.079,.091,.41,.061,.018)
  box(gold,x,.909,.47,.073,.041,.022)
  for(const k of pair){
    const u=x+k*.068
    box(nickel,x+k*.174,.958,.08,.053,.027,.072)
    box(brown,x+k*.238,.954,z,.019,.027,.414)
    const a=at(u,1.006,z)
    t.turn(rubber,a,[[-.079,0],[-.079,.027],[-.029,.039],[.057,.041],
      [.094,.049],[.114,.049],[.114,0]],12,forward)
    t.band(field,a,-.018,.047,.048,.033,0,13,forward)
    t.band(nickel,a,.093,.103,.051,.042,0,14,forward)
    t.turn(antireflection,a,[[.107,.037],[.12,.036],[.124,0]],14,forward)
    box(lead,u,.963,.289,.111,.029,.136,.006)
  }
  rod(tin,[x-.063,1.023,.237],[x+.063,1.023,.237],.015,10)
  rod(char,[x,1.026,.208],[x,1.026,.246],.027,11)
  // The open ring directs diffuse task lighting down onto the felt.
  t.band(cold,at(-.057,1.596,.114),-.006,.006,.164,.135,0,22,up)
  rod(tin,[-.463,.864,-.401],[-.463,.922,-.401],.073,13)
  rod(gold,[-.077,1.649,-.388],[-.077,1.685,-.388],.031,11)
  b.g.lamp(at(-.057,1.572,.259),cold[0],.523,-1)
}

function testing(b:Stall){
  const {box,at,t,rod,detail}=b
  const x=1.516
  if(!detail){
    box(felt,x,.891,-.016,.79,.054,.935)
    box(navy,x,1.041,-.294,.667,.278,.258)
    box(tin,x,1.181,-.313,.677,.031,.272)
    box(char,x,1.018,.199,.49,.217,.419)
    return
  }
  // Collimator and captive rack. Two guide rods aim the sliding lens
  // stand at a reticle under the backlight.
  b.plate(glass,x,1.053,-.165,.386,.193,.037,.017)
  for(const s of pair){
    rod(nickel,[x+s*.145,1.108,-.191],[x+s*.145,1.108,.384],.015,9)
    box(lead,x+s*.149,1.113,.331,.071,.057,.058,.011)
    rod(lead,[x+.257*s,1.064,-.171],[x+.257*s,1.064,-.109],.037,10)
  }
  box(cold,x,1.071,-.144,.006,.125,.011)
  box(cold,x,1.067,-.143,.132,.005,.01)
  box(tin,x,1.157,.194,.29,.071,.102)
  t.band(tin,at(x,1.258,.188),-.039,.042,.114,.092,.004,20,forward)
  t.turn(antireflection,at(x,1.258,.186),[[-.008,0],[-.008,.099],[.012,.098],[.024,0]],17,forward)
  formedTube(t,lead,[at(x-.188,1.042,.404),at(x-.188,1.05,.474),at(x+.177,1.05,.474),
    at(x+.177,1.042,.401)],.011,.038,7)
}

export function optics(b:Stall){
  cabinet(b,-1.359,-.033,1.361,.923,1.268,lead,walnut)
  cabinet(b,.701,-.009,2.652,.873,1.231,b.field,tin)
  register(b,-1.743,.922,.163)
  tripod(b)
  scope(b)
  service(b)
  testing(b)
}
