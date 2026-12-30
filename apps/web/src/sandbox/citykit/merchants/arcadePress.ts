import { metal, formedTube } from '../../port/metalwork'
import { type Stall, cabinet, register, up, pair, forward, green, tin, ash, walnut, glass,
  gold, brick, lead, char, cream, nickel, porcelain, silt, cold, skin, amber } from './arcadeKit'

const peel=metal.grit(0xc47b24),sour=metal.grit(0x868a3c),pith=metal.grit(0xe7c380)
const copper=metal.turned(0xaa6339),brine=metal.satin(0x324742),cell=metal.ceramic(0xd9922d)

// Pith and the cut radial face belong to the half on the board. Whole
// fruit is in the rinsing basket, at a plausible 76–108 mm diameter.
function halved(b:Stall,x:number,y:number,z:number){
  const {t,at}=b
  const c=at(x,y,z)
  t.turn(peel,c,[[-.002,0],[.004,.028],[.017,.048],[.034,.054],[.053,.056],[.053,0]],14,up)
  t.band(pith,c,.051,.056,.052,0,0,16,up)
  for(let i=0;i<8;i++){
    const a=.7854*i+.043
    t.turn(cell,c,[[.055,.007],[.055,.046],[.058,.046],[.058,.007]],3,up,a,a+.694)
  }
}

function prep(b:Stall){
  const {box,at,rod,t,detail,bead}=b
  const x=-3.833,z=.136,y=.936
  cabinet(b,-3.176,-.051,2.761,y,1.585,green,tin)
  if(!detail){
    box(lead,-3.192,1.736,-.742,2.561,1.633,.122)
    box(walnut,-3.206,2.46,-.451,2.627,.13,.79)
    box(tin,-3.239,1.011,-.627,2.512,.187,.181)
    t.band(nickel,at(x,y,z),-.015,.102,.446,.397,0,17,up)
    rod(nickel,[x,.922,-.467],[x,1.532,-.467],.042,12)
    box(ash,-2.399,.966,.212,.842,.087,.61)
    return
  }
  for(let i=0;i<11;i++){
    const u=-4.356+i*.231
    box(i===6?brine:green,u,1.753,-.679,.215,1.285,.035,.004)
  }
  box(cream,-3.209,2.39,-.152,2.23,.033,.102)
  rod(bead,[-4.437,2.179,-.612],[-1.985,2.179,-.612],.024,10)
  for(const u of [-4.385,-2.071])box(gold,u,2.226,-.603,.079,.384,.169)
  // Two punched stainless ladles and a strainer. Hang their eyes on
  // the rail, high enough not to foul the swivelling gooseneck tap.
  for(const [j,u] of [-4.151,-3.891,-2.263].entries()){
    const m=j===2?copper:tin,h=[1.799,1.897,1.741][j],d=j===2?.114:.061
    t.band(m,at(u,2.161,-.607),-.017,.017,.052,.036,0,11,forward)
    rod(m,[u,2.127,-.603],[u,h,-.551],.016,8)
    t.turn(m,at(u,h,-.554),[[-.062,0],[-.058,.022],[-.032,d*.88],[.011,d],
      [.018,d-.007],[-.018,d*.794],[-.047,0]],16,forward)
  }
  // Drained insert, standpipe, foot valve and hose return.
  t.band(brine,at(x,y,z),-.006,.021,.413,0,0,24,up)
  t.band(tin,at(x,y,z),.082,.112,.45,.388,.004,26,up)
  t.band(char,at(x,y,z),.018,.027,.108,0,0,14,up)
  t.band(nickel,at(x,y,z),.023,.035,.106,.081,0,14,up)
  formedTube(t,nickel,[at(x,1.443,-.467),at(x,1.762,-.467),
    at(x,1.762,.107),at(x,1.515,.107)],.028,.154,10)
  rod(lead,[x,1.563,.107],[x,1.472,.107],.043,11,.052)
  rod(copper,[x,1.318,-.469],[x-.134,1.318,-.469],.037,10)
  box(nickel,x-.117,1.356,-.468,.057,.134,.038,.009)
  const a=-3.112,v=.266,c=at(a,.941,v)
  t.turn(copper,c,[[.033,0],[.033,.059],[.211,.239],[.231,.241],[.232,.219],
    [.193,.206],[.051,.057],[.051,0]],17,up)
  t.band(tin,c,-.009,.041,.091,.039,0,14,up)
  // A pierced insert stands on the neck of the colander. Set a lower
  // ring on its flat and nest two more pieces in the interstices.
  t.turn(brine,c,[[.041,0],[.041,.052],[.121,.165],[.126,.167],[.126,0]],16,up)
  const citrus=[[0,0,.168],[-.095,-.008,.166],[-.036,-.087,.167],[.059,-.072,.168],
    [.096,.017,.166],[.037,.088,.169],[-.058,.071,.167],[-.045,-.033,.238],[.049,.032,.235]]
  for(const [i,[u,d,h]] of citrus.entries()){
    const r=.048+.0017*Math.sin(i*1.51)
    t.turn(i===1||i===6?sour:peel,at(a+u,.941+h,v+d),[[-r,0],[-.772*r,.706*r],
      [-r*.18,.989*r],[.419*r,.933*r],[r*.832,.612*r],[r,0]],11,up)
  }
  halved(b,-2.569,1.008,.296)
  halved(b,-2.362,1.008,.203)
  b.beam(nickel,[-2.744,1.017,.159],[-2.519,1.016,.031],.013,.044)
  b.beam(walnut,[-2.527,1.018,.037],[-2.391,1.018,-.048],.028,.038)
}

function squeezer(b:Stall){
  const {t,box,at,rod,beam,detail,field}=b
  const x=-.199,z=.281,c=at(x,0,z)
  if(!detail){
    box(lead,x,.961,.112,.611,.08,.76)
    rod(field,[x,.964,-.121],[x,1.917,-.121],.085,14,.069)
    box(lead,x,1.827,.068,.169,.114,.561)
    rod(nickel,[x,1.513,z],[x,2.049,z],.03,12)
    t.turn(field,c,[[1.456,.189],[1.483,.196],[1.564,.162],[1.615,.076],[1.645,.054],[1.645,0]],16,up)
    rod(nickel,[x,1.221,z],[x,1.381,z],.037,14,.172)
    rod(tin,[x,1.266,z],[x,1.266,-.129],.036,10)
    beam(copper,[x,1.981,z],[x+.504,2.193,z],.044,.052)
    return
  }
  t.band(gold,c,1.447,1.483,.199,.182,.004,22,up)
  t.turn(copper,c,[[1.365,0],[1.365,.17],[1.393,.185],[1.404,.183],
    [1.404,.164],[1.382,.122],[1.38,.068],[1.427,.041],[1.444,0]],18,up)
  for(let j=0;j<8;j++){
    const a=j*.785398
    rod(gold,[x+.079*Math.cos(a),1.379,z+.079*Math.sin(a)],
      [x+.022*Math.cos(a),1.442,z+.022*Math.sin(a)],.008,7,.005)
  }
  rod(char,[x+.446,2.166,z],[x+.691,2.268,z],.035,10,.041)
  for(const h of [1.269,1.833])t.band(iron,at(x,h,-.119),-.048,.049,.099,0,.007,14,up)
  t.band(nickel,c,1.805,1.917,.068,.018,.009,16,up)
  t.band(iron,c,.989,1.017,.144,0,0,16,up)
  t.turn(porcelain,c,[[1.015,0],[1.015,.041],[1.143,.062],[1.151,.062],
    [1.151,.054],[1.034,.037],[1.03,0]],16,up)
  // Spare cone on a drying cloth, not another appliance.
  box(silt,-.932,.937,.103,.479,.048,.401,.011)
  t.turn(nickel,at(-.969,.957,.098),[[0,0],[0,.098],[.027,.097],[.031,.056],[.113,.026],[.12,0]],14,up)
}
const iron=metal.turned(0x596668)

// Dual-wall vacuum brewer. Loose leaf is strained into the inner can,
// the sight tube and relief valve are on the customer side of the urn.
function brewer(b:Stall){
  const {box,t,rod,at,detail,bead}=b
  const x=2.426,c=at(x,1.192,-.161)
  if(!detail){
    box(lead,x,.978,.031,1.271,.13,1.116)
    box(green,x,1.194,-.245,.926,.362,.789)
    t.turn(copper,c,[[.069,0],[.069,.204],[.166,.331],[.238,.373],[.697,.373],
      [.784,.324],[.871,.227],[.894,.193],[.894,0]],22,up)
    rod(tin,[x,2.036,-.161],[x,2.172,-.161],.16,16)
    return
  }
  for(const h of [.245,.673])t.band(bead,c,h-.031,h+.02,.39,.359,.006,24,up)
  t.band(lead,c,.941,.987,.199,0,.009,22,up)
  rod(gold,[x,2.147,-.161],[x,2.217,-.161],.037,11,.069)
  t.band(tin,c,.137,.177,.349,.308,.003,18,up)
  for(const s of pair){
    const v=x+s*.343
    formedTube(t,iron,[at(v,1.784,-.151),at(x+s*.516,1.784,-.151),
      at(x+s*.516,1.594,-.151),at(v,1.594,-.151)],.021,.051,8)
    rod(walnut,[x+s*.516,1.738,-.151],[x+s*.516,1.629,-.151],.037,10)
  }
  box(lead,x,1.646,.213,.099,.458,.053,.009)
  box(glass,x,1.633,.236,.068,.382,.03)
  box(amber,x,1.588,.25,.019,.243,.012)
  for(let i=0;i<6;i++)box(nickel,x-.027,1.486+i*.057,.253,.024,.009,.011)
  formedTube(t,gold,[at(x,1.401,.131),at(x,1.401,.421),at(x,1.305,.421)],.025,.049,10)
  rod(iron,[x,1.393,.341],[x,1.508,.36],.022,10)
  rod(brick,[x-.068,1.518,.36],[x+.068,1.518,.36],.028,9)
  box(char,x,1.048,.373,.782,.032,.342,.005)
  for(let i=0;i<8;i++)box(nickel,x-.322+i*.092,1.066,.376,.038,.014,.308)
  rod(gold,[x-.276,1.171,.121],[x-.276,1.171,.17],.078,12)
  rod(porcelain,[x-.276,1.171,.163],[x-.276,1.171,.181],.068,12)
  b.beam(brick,[x-.29,1.156,.18],[x-.246,1.218,.18],.009)
  box(cold,x+.206,1.19,.149,.166,.028,.013)
}

// Service at the right end. Above it a removable tea cloth runs across
// the opening, carried on a cantilever with three deep folds. The far
// splay is left open so the operator can pass stock from behind.
function canopy(b:Stall){
  const {t,box,at,rod,field,detail}=b
  if(!detail){
    for(const x of [-1.353,3.654]){
      box(lead,x,1.903,-.48,.072,2.123,.085)
      box(tin,x,2.944,-.126,.076,.089,.924)
    }
    rod(gold,[-1.481,2.91,.281],[3.812,2.91,.281],.042,18)
    return
  }
  for(let i=0;i<3;i++){
    const u=1.29+i*.771,h=i===1?.641:.486
    // Hemmed split curtain, the brewing vessel remains fully visible.
    const c=at(u,2.931-h,0)
    t.loft(i===1?skin:field,[[0,.024,.352,0,.302],[h*.66,.027,.379,0,.258],
      [h,.056,.375,0,.283]],c,up)
    box(i===1?green:skin,u,2.971-h,.322,.669,.018,.024)
    if(i===1)t.band(field,at(u,2.619,.289),-.033,.032,.152,.128,0,19,forward)
  }
  const x=3.47
  box(lead,x,1.121,-.292,.421,.429,.481,.012)
  box(ash,x,1.331,-.283,.449,.049,.516,.007)
  for(const j of pair){
    const c=at(x+j*.107,1.348,-.279)
    t.turn(j===1?porcelain:silt,c,[[0,0],[0,.069],[.142,.091],[.161,.091],
      [.172,.084],[.172,.073],[.039,.057],[.028,0]],13,up)
    if(j===1)for(let i=0;i<3;i++){
      const a=x+.073+i*.023
      rod(i===1?brick:green,[a,1.366,-.268],[a+.022,1.556+i*.039,-.291],.007,7)
    }
  }
  box(lead,-.286,2.922,-.041,1.613,.131,.259,.021)
  box(cream,-.296,2.858,.021,1.518,.026,.084)
  b.g.lamp(at(-.296,2.836,.022),cream[0],.845,-1)
  b.beam(iron,[-1.363,2.934,-.129],[-1.042,2.93,-.083],.043,.037)
}

export function pressing(b:Stall){
  const {box,detail,bead,ice,field}=b
  prep(b)
  cabinet(b,1.393,.031,6.271,.926,1.431,field,ice?porcelain:ash)
  if(detail){
    // The press side is faced in reeded timber. Leave the chiller's
    // ventilation grilles and a low accessible handover counter clear.
    box(walnut,-.246,.523,.709,2.777,.641,.097)
    for(let i=0;i<22;i++)box(i%8?ash:bead,-1.556+i*.124,.513,.759,.082,.589,.049)
    box(lead,2.554,.377,.724,1.826,.279,.087)
    for(let j=0;j<4;j++)box(tin,2.54,.291+j*.058,.767,1.734,.027,.043)
  }
  squeezer(b)
  brewer(b)
  canopy(b)
  register(b,4.032,.924,.48)
}
