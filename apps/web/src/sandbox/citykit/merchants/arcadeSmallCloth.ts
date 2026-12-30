import { formedTube, metal } from '../../port/metalwork'
import { type V, X, Y, Z } from '../../vessel/geometry'
import { type Stall, cabinet, register, pair, up, forward, ash, walnut,
  linen, reed, tan, nickel, char, lead, tin, gold, porcelain, cold } from './arcadeKit'

const indigo=metal.cord(0x354665),wine=metal.cord(0x7e3640)
const wool=metal.cord(0xe1cf9a),clay=metal.cord(0xb36b46),palm=metal.cord(0x25605c)

// A broad woven sample runs over a cloth beam. Weave the contrasting
// border into its surface and carry the folds through to the weighted hem.
function sample(b:Stall){
  const {at,ice,dry,t,detail,rod,box}=b
  const body=ice?indigo:dry?clay:reed,trim=ice?wine:dry?palm:tan
  const x=-1.343
  const width=1.007,steps=18
  const point=(i:number,f:number,d=0):V=>{
    const u=i/steps
    const lift=.104*u*u-.047*Math.sin(u*Math.PI)+.013*Math.sin(14*u)
    const fold=.042*Math.sin(17*u+.6*f)+.014*Math.cos(34*u)
    return [x+width*(u-.5)+.012*(1-f)*Math.sin(17*u),
      2.096-(1-f)*(1.042-lift),-.219+(1-f)*(.234+fold)+d]
  }
  if(!detail){
    for(const k of pair){
      box(ash,x+k*.617,1.55,-.342,.054,1.452,.071)
      box(walnut,x+k*.617,2.222,-.195,.062,.055,.418)
    }
    rod(gold,[-2.031,2.069,-.332],[-.664,2.069,-.332],.027,12)
    rod(body,[-1.904,2.069,-.332],[-.788,2.069,-.332],.131,22)
    box(walnut,x,2.243,-.019,1.372,.079,.155)
    const rows=[0,.038,.071,.147,.183,.211,.674,1]
    const face=(a:V,c:V,d:V,e:V,out:V,ink=body)=>{
      const A=at(...a),B=at(...c),C=at(...d),D=at(...e)
      t.face([A,B,C],ink,out)
      t.face([C,D,A],ink,out)
    }
    for(let j=1;j<rows.length;j++)for(let i=0;i<steps;i++){
      const stripe=i===0||i===steps-1
      const edge=i===1||i===steps-2
      const ink=stripe||j===1||j===4?trim:edge||j===2||j===5?wool:body
      const l=rows[j-1],h=rows[j]
      const a=point(i,l),c=point(i+1,l),d=point(i+1,h),e=point(i,h)
      const A=point(i,l,-.009),C=point(i+1,l,-.009),D=point(i+1,h,-.009),E=point(i,h,-.009)
      face(a,c,d,e,Z,ink)
      face(A,C,D,E,[0,0,-1])
      if(!i)face(a,A,E,e,[-1,0,0],trim)
      if(i===steps-1)face(c,C,D,d,X,trim)
      if(j===1)face(a,A,C,c,[0,-1,0],trim)
      if(j===rows.length-1)face(e,E,D,d,Y)
    }
    return
  }
  box(cold,x,2.201,-.038,1.201,.018,.062)
  b.g.lamp(at(x,2.177,-.039),cold[0],.821,-1)
  for(const k of pair){
    rod(nickel,[x+.539*k,2.069,-.332],[x+.577*k,2.069,-.332],.135,13)
    box(nickel,x+.617*k,.863,-.34,.103,.059,.112)
  }
  for(let i=1;i<steps;i+=2){
    const [a,y,z]=point(i,0,-.005)
    rod(trim,[a,y+.012,z],[a-.002,y-.024,z+.003],.005,6,.013)
    rod(wool,[a-.002,y-.021,z+.003],[a+.006,y-.064-.007*(i%3),z+.006],.01,7,.018)
  }
}

function sewing(b:Stall){
  const {at,box,rod,t,detail,field}=b
  const x=.111,z=-.197
  if(!detail){
    // Split at the throat so a folded selvedge can pass the presser.
    box(lead,x,.865,z,.552,.067,.314)
    box(field,x+.155,1.051,z,.165,.313,.212)
    b.plate(field,x,1.201,z,.487,.144,.221,.043)
    box(field,x-.194,1.142,z,.098,.182,.144)
    rod(tin,[x+.202,1.184,z],[x+.298,1.184,z],.094,16)
    return
  }
  box(tin,x-.144,.898,z,.191,.008,.142)
  rod(nickel,[x-.198,1.073,z],[x-.198,.908,z],.006,7)
  box(char,x-.187,.907,z,.052,.015,.028)
  box(cold,x-.159,1.062,z+.03,.046,.017,.051)
  t.band(char,at(x+.253,1.184,z),-.008,.031,.1,.077,0,17)
  rod(gold,[x+.273,1.184,z],[x+.32,1.184,z],.032,10)
  rod(tin,[x+.124,1.25,z],[x+.124,1.382,z],.011,8)
  t.band(wine,at(x+.124,1.274,z),-.013,.077,.043,0,0,14,up)
  rod(nickel,[x+.124,1.345,z],[x+.124,1.36,z],.048,12)
  rod(tin,[x-.152,1.18,z+.101],[x-.152,1.18,z+.146],.038,11)
  rod(gold,[x-.152,1.18,z+.142],[x-.152,1.18,z+.161],.024,9)
  formedTube(t,linen,[at(x+.121,1.324,z+.038),at(x-.183,1.276,z+.095),
    at(x-.157,1.188,z+.133),at(x-.203,1.076,z+.073),
    at(x-.198,.937,z)],.0025,.013,6)
}

// Iron on a ribbed heatproof rest, insulated loop and strain relief.
function pressIron(b:Stall){
  const {at,box,rod,t,detail}=b
  const a=at(-.468,.866,.324)
  if(!detail){
    box(lead,-.468,.848,.324,.369,.032,.232)
    t.loft(nickel,[[-.147,.01,.006,0,0,.002],[-.047,.012,.066,0],
      [.129,.015,.071,0]],a)
    return
  }
  t.loft(porcelain,[[-.131,.011,.017,.006,.013],[-.047,.042,.061,.009,.046],
    [.118,.059,.068,.013,.059]],a)
  formedTube(t,walnut,[at(-.514,.933,.321),at(-.49,1.01,.32),at(-.354,1.019,.32),
    at(-.371,.971,.32)],.017,.028,9)
  rod(char,[-.448,.94,.318],[-.448,.974,.318],.031,11)
  for(const s of pair)box(tin,-.449,.864,.324+s*.087,.285,.012,.012)
  formedTube(t,char,[at(-.361,.939,.344),at(-.301,.95,.347),at(-.224,.844,.254),
    at(-.117,.841,.151),at(.233,.84,.128),at(.377,.829,.035)],.006,.027,6)
}

function bolts(b:Stall){
  const {box,rod,detail,t,at,ice,dry}=b
  const a=ice?wine:dry?palm:indigo
  if(!detail){
    // The bolt on the bench rolls across its width. A folded sample
    // sits on top of a wider piece at the short end of the counter.
    box(linen,-1.339,.852,.328,1.099,.038,.439)
    rod(a,[-1.865,.948,.246],[-1.105,.948,.246],.086,22)
    box(tan,.173,.86,.356,.541,.061,.326)
    box(wool,.129,.908,.333,.4,.052,.298)
    return
  }
  rod(ash,[-1.881,.948,.246],[-1.855,.948,.246],.033,10)
  t.band(wool,at(-1.322,.948,.246),-.48,-.446,.088,.078,0,13)
  t.band(wool,at(-1.322,.948,.246),.147,.182,.088,.076,0,13)
  t.band(ash,at(-1.105,.948,.246),-.007,.008,.045,.021,0,11)
  box(reed,.072,.948,.36,.352,.046,.249)
  box(a,.071,.944,.364,.091,.063,.264)
  // Narrow measuring strip and its longer interval marks.
  box(gold,-1.311,.871,.532,1.168,.024,.047)
  for(let j=0;j<21;j++)box(char,-1.811+.05*j,.883,.535,.004,.006,j%5?.016:.033)
  // A removable button card behind the pickup position.
  box(ash,1.143,.971,-.286,.685,.057,.264)
  b.plate(lead,1.147,1.144,-.313,.597,.318,.058,.018)
  for(let j=0;j<3;j++){
    const u=.957+.186*j,m=[linen,a,tan][j]
    b.plate(m,u,1.139,-.281,.164,.261,.014,.008)
    for(const s of pair){
      const q=at(u,1.138+.066*s,-.281)
      t.band(j===0?gold:porcelain,q,.005,.022,.026,.006,0,9,forward)
    }
  }
}

export function weaving(b:Stall){
  cabinet(b,-.784,-.018,2.525,.838,1.263,b.field,ash)
  cabinet(b,1.285,.006,1.435,.948,1.188,walnut,ash)
  register(b,1.738,.946,.191)
  sample(b)
  sewing(b)
  pressIron(b)
  bolts(b)
}
