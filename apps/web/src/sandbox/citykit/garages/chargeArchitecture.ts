import { indoors } from '../merchants/shelter'
import { chargeReturn } from './chargeReturn'
import { metal, press } from '../../port/metalwork'
import { type V, X, Y, Z } from '../../vessel/geometry'
import { fastCharge } from '../mobility/marques/registry'
import { type Yard, iron, seal, steel, nickel, sides } from './yard'
import type { Equipment } from './portEquipment'

const port=metal.enamel(0x3e181f),wine=metal.enamel(0x622734),brass=metal.turned(0xb68864)
const walnut=metal.grit(0x5b4036),pewter=metal.satin(0x71665c),cream=metal.optic(0xffdfb1)
const teal=metal.ceramic(0x0b5358),fern=metal.enamel(0x308c86),porcelain=metal.ceramic(0xd4d7c4)
const opal=metal.optic(0xb4eddb),reed=metal.glass(0x20363c),jade=metal.satin(0x426561)
const lift=metal.carbon(0x292a2c),ironstone=metal.enamel(0x995132),sun=metal.amber(0xd49832)
const signal=metal.optic(0xffca62),ash=metal.grit(0x61564c),duct=metal.satin(0x464446)

// A pair of compression walls under the parking deck. The outer leaf
// toward the grade can take up to 135 mm of ventilated cladding. The
// opposite pier is split by the accessible door to the common passage.
export function chargeArchitecture(b:Yard){
  const {box,v,family,theme}=b
  const who=fastCharge(theme,family)
  box(b.earth,-7.023,1.85,v-11.477,7.284,3.661,.467)
  box(seal,-7.017,.159,v-11.164,7.269,.285,.322)
  box(b.frame,-10.605,1.85,v-5.723,.127,3.697,11.348)
  indoors(b.g,()=>chargeReturn(b))
  box(iron,-3.555,1.825,v-.481,.336,3.628,.523)
  box(b.frame,-3.647,3.201,v-1.923,.519,.933,2.946)
  if(who==='ROTHE')salon(b)
  else if(who==='SEN')airlock(b)
  else gantry(b)
}

// A deep stepped return in cast bronze turns down the principal post.
// The service cabinet sits on the short, independently braced leg.
function salon(b:Yard){
  const {box,lid,mid,fine,v,t,ev}=b
  const x=ev.bay[0]
  box(port,-7.015,4.367,v-.386,6.788,1.376,.55,.041)
  box(pewter,-7.042,3.702,v-.388,6.844,.243,.536,.022)
  box(wine,-3.737,1.886,v-.378,.523,3.747,.599,.046)
  box(brass,-3.72,3.711,v-.402,.634,.291,.683,.029)
  box(walnut,-10.509,1.885,v-5.687,.115,3.612,11.207)
  box(port,x,1.95,v-11.185,5.973,3.351,.174)
  if(!mid)return
  box(seal,-6.966,3.929,v-.157,6.502,.218,.134)
  for(const s of sides){
    box(brass,-7.024,3.894+s*.075,v-.103,6.609,.038,.081)
    const u=-3.742+s*.17
    box(brass,u,1.942,v-.084,.054,3.256,.072,.01)
    const a=x+s*2.335
    box(wine,a,1.855,v-11.099,.816,3.306,.139,.025)
    box(brass,a,1.919,v-11.041,.613,2.986,.037)
    box(port,a,1.874,v-11.026,.524,2.804,.027)
    box(cream,a,2.017,v-11.016,.042,2.174,.019)
    box(iron,a,.531,v-11.118,.942,.488,.201,.036)
    if(fine){
      for(const hand of sides)box(pewter,a+hand*.188,1.972,v-11.012,.048,2.158,.018)
      for(const y of [.431,.628])box(seal,a,y,v-11.021,.812,.083,.034,.008)
    }
  }
  box(pewter,-3.747,.259,v-.382,.527,.437,.649,.049)
  lid(brass,-3.746,1.421,v-.064,.232,.992,.092,.041)
  lid(port,-3.746,1.44,v-.049,.171,.912,.063,.024)
  box(cream,-3.746,1.51,v-.051,.031,.545,.029)
  box(pewter,-3.914,3.098,v-1.99,.101,.62,2.574,.022)
  box(port,-3.966,3.08,v-1.972,.058,.412,2.363)
  box(cream,-4.001,2.927,v-1.972,.022,.036,2.148)
  // Upholstered rub pads below the lacquer panels. The welt at the
  // leading edge hides the ends of the inner leaf and plate fixings.
  const n=5
  for(let j=0;j<n;j++){
    const z=v-1.281-j*2.164
    box(j===0?port:wine,-10.447,2.104,z,.049,2.798,2.128,.016)
    box(seal,-10.443,.527,z,.059,.344,2.111)
    box(brass,-10.422,2.166,z+.989,.031,2.578,.034)
    if(fine){
      box(brass,-10.419,1.074,z,.027,.029,1.947)
      box(port,-10.417,1.964,z-.843,.022,1.545,.232)
      box(cream,-10.411,2.082,z-.821,.016,1.211,.047)
      box(pewter,-10.416,.548,z,.024,.116,1.949)
    }
  }
  // A single suspended light well over the indexing table. An open
  // centre and a second, smaller brass annulus reveal the return above.
  const c:V=[x,3.623,v-7.66],steps=fine?40:20
  t.band(pewter,c,-.041,.053,1.846,1.506,0,steps,[Y,Z,X])
  t.band(cream,c,-.052,-.018,1.769,1.608,0,steps,[Y,Z,X])
  t.band(brass,c,-.044,.039,1.323,1.262,0,steps,[Y,Z,X])
  for(const s of sides){
    const q=x+s*1.686
    box(port,q,3.617,v-3.114,.354,.089,4.569)
    box(brass,q,3.591,v-3.111,.277,.052,4.459)
    box(cream,q,3.573,v-3.071,.118,.021,4.279)
    if(fine)for(let j=0;j<4;j++){
      const a=Math.PI*(.118+j*.247)
      const u=c[0]+s*1.771*Math.cos(a),z=c[2]+s*1.771*Math.sin(a)
      t.pipe(brass,[u,3.568,z],[u,3.62,z],.034,9)
    }
  }
  if(fine)b.g.lamp([x,3.398,v-7.612],cream[0],2.67,-1)
}

// A split ceramic lintel covers the air curtains. It returns around
// the underside as two boxes with a deep gap between their exhausts.
function airlock(b:Yard){
  const {box,mid,fine,t,v,ev}=b
  const x=ev.bay[0]
  box(jade,-6.985,4.213,v-.382,6.713,1.229,.534,.036)
  box(teal,-3.691,1.861,v-.384,.571,3.654,.642,.088)
  box(porcelain,-10.507,1.814,v-5.78,.138,3.618,11.073)
  box(teal,-7.068,1.876,v-11.16,6.604,3.303,.195)
  if(!mid)return
  press(t,porcelain,[-6.957,4.291,v-.083],[
    [-.389,6.762,1.427,.282],[-.043,6.725,1.378,.294],
    [0,6.621,1.267,.245],[-.007,6.281,1.021,.197,teal],
  ],fine?5:2)
  // The opal stripe runs down the hinged side of the casing and
  // returns horizontally over the passenger connection.
  b.lid(porcelain,-3.744,1.89,v-.056,.493,3.598,.292,.165)
  b.lid(reed,-3.744,1.954,v-.033,.311,2.926,.137,.135)
  b.lid(opal,-3.743,2.192,v-.019,.073,2.063,.077,.029)
  box(jade,-3.688,.326,v-.388,.588,.512,.669,.071)
  box(porcelain,-3.932,3.171,v-1.94,.151,.796,2.661,.034)
  box(fern,-3.995,3.131,v-1.884,.038,.297,2.137)
  box(opal,-3.998,2.871,v-1.883,.033,.107,2.076)
  box(fern,-3.981,1.672,v-9.711,.059,3.158,2.673)
  for(const s of sides){
    const z=v-1.567+s*.406
    box(steel,x,3.622,z,5.938,.082,.643)
    box(teal,x,3.599,z,5.694,.062,.499)
    box(reed,x,3.574,z,5.443,.019,.313)
    if(fine)for(let i=-5;i<=5;i++)
      box(nickel,x+i*.461,3.569,z,.049,.021,.379)
  }
  // Modular air source at the back. A wide, translucent diffuser is
  // carried by the ceramic side towers and read from the driver seat.
  for(const s of sides){
    const u=x+s*2.419
    b.lid(porcelain,u,1.919,v-11.038,.735,3.247,.127,.184)
    b.lid(jade,u,1.816,v-11.026,.524,2.614,.083,.134)
    b.lid(opal,u,2.24,v-11.008,.123,1.447,.087,.052)
    if(fine)for(let j=0;j<7;j++)box(teal,u,.758+j*.067,v-11.021,.342,.034,.022)
  }
  for(let j=0;j<4;j++){
    const z=v-1.569-j*2.673
    box(fern,-10.436,1.967,z,.042,3.011,2.592)
    box(porcelain,-10.425,2.011,z,.032,2.543,2.269)
    box(jade,-10.421,.449,z,.04,.216,2.574)
    if(!fine)continue
    box(steel,-10.419,1.623,z-.836,.027,.633,.319)
    box(teal,-10.412,1.623,z-.836,.022,.523,.199)
    for(let i=0;i<4;i++)box(opal,-10.408,2.831-i*.11,z+.841,.015,.041,.211)
  }
  // Broad transverse luminous coves over the table, clear of the
  // feeder swivel on the passenger side.
  for(const z of [v-5.116,v-7.226,v-9.336]){
    box(teal,x,3.635,z,5.919,.128,1.074)
    box(nickel,x-.121,3.586,z,5.287,.042,.911)
    box(opal,x-.09,3.571,z,5.067,.033,.589)
    if(fine)for(const s of sides)box(steel,x+.103,3.567,z+s*.341,5.03,.046,.038)
  }
  if(fine)b.g.lamp([x,3.38,v-5.064],opal[0],2.571,-1)
}

// The freight concession uses paired channel beams with replaceable
// chocks and pinned cheek plates. The west wall carries a bus duct
// above its kick rail. An exhaust bank rises beside each tyre stop.
function gantry(b:Yard){
  const {t,ev,v,mid,fine,box}=b
  const x=ev.bay[0]
  box(lift,-7.004,4.246,v-.387,6.807,1.209,.411)
  for(const y of [3.714,4.889])box(ironstone,-7.063,y,v-.359,6.826,.221,.528,.024)
  box(duct,-3.731,1.842,v-.41,.469,3.654,.519)
  box(ironstone,-10.523,1.821,v-5.814,.119,3.611,10.93)
  box(ash,-7.093,1.884,v-11.202,6.477,3.31,.187)
  if(!mid)return
  for(const s of sides){
    const u=-3.705+s*.204
    box(ironstone,u,1.912,v-.376,.147,3.741,.617,.016)
    box(sun,u,1.081,v-.076,.108,1.471,.081)
    box(lift,u,.351,v-.356,.189,.55,.639,.021)
    box(duct,u,3.527,v-.368,.207,.548,.7)
    const a=x+s*2.288
    box(ironstone,a,1.923,v-11.105,1.073,3.156,.124)
    box(lift,a,2.026,v-11.059,.899,2.404,.06)
    box(seal,a,.567,v-11.069,.93,.407,.109)
    box(sun,a,.684,v-11.022,.753,.061,.026)
    for(let j=0;j<(fine?11:5);j++){
      const y=1.067+j*(fine?.192:.434)
      box(duct,a,y,v-11.031,.826,fine?.091:.219,.049)
      if(fine)box(steel,a,y+.044,v-11.013,.777,.021,.019)
    }
    if(fine)for(const y of [.329,3.41,3.664]){
      t.pipe(nickel,[u,y,v-.067],[u,y,v-.009],.042,6)
    }
  }
  box(ironstone,-3.942,3.318,v-1.973,.127,.549,2.532)
  box(lift,-3.926,2.945,v-2.018,.111,.272,2.45)
  box(sun,-3.984,2.892,v-2.013,.059,.134,2.377)
  box(lift,-3.958,1.624,v-9.772,.091,3.047,2.462)
  for(const y of [.316,.849,2.884])box(lift,-10.466,y,v-5.793,.118,.214,10.93)
  for(let j=0;j<6;j++){
    const z=v-.739-1.991*j
    box(duct,-10.454,1.866,z,.092,3.507,.279)
    box(sun,-10.428,1.129,z,.047,.681,.193)
    if(fine){
      for(const y of [.573,2.47,3.297])
        t.pipe(nickel,[-10.49,y,z],[-10.401,y,z],.046,6)
      if(j>0)for(let i=0;i<2;i++){
        const y=2.36-i*.206
        t.pipe(i===0?ironstone:steel,[-10.46,y,z],[-10.46,y,z+1.982],.056,9)
      }
    }
  }
  // Short maintenance bridge recessed into the underside of the deck.
  for(const s of sides){
    const u=x+s*2.534
    box(duct,u,3.641,v-6.039,.493,.112,9.763)
    box(sun,u,3.592,v-6.022,.207,.042,9.598)
  }
  for(const z of [v-2.022,v-6.775,v-10.007]){
    box(lift,x,3.621,z,6.306,.086,.633)
    for(const s of sides){
      const u=x+s*1.481
      box(ironstone,u,3.593,z,1.782,.103,.577,.036)
      box(signal,u,3.545,z,1.521,.039,.394)
      if(fine)for(let j=-2;j<=2;j++)box(steel,u+.271*j,3.537,z,.031,.067,.432)
    }
  }
  if(fine)b.g.lamp([x+1.46,3.352,v-6.789],signal[0],2.472,-1)
}

// A1 has a drive-through shed, with the inboard hand of the roof over
// the receiving lane. Repeat the concession's structural detail there
// without enclosing the lane or repeating the directory on the roof.
export function motorValance(b:Equipment){
  if(b.ice)airCurtain(b)
  else if(b.dust)hoist(b)
  else lantern(b)
}

// The rain deck bears the ring from four independent brass pendants.
// Face glazing ends before the slotted scupper above the lane.
function lantern(b:Equipment){
  const {box,t,mid,fine,nut}=b
  const x=6.5
  box(port,x,6.144,7.752,8.728,.583,.567,.083)
  box(brass,x,5.886,7.708,8.544,.146,.693,.043)
  if(!mid)return
  const c:V=[x,5.457,1.73],n=fine?44:24
  t.band(pewter,c,-.088,.103,2.482,2.146,0,n,[Y,Z,X])
  t.band(cream,c,-.112,-.067,2.403,2.236,0,n,[Y,Z,X])
  for(const s of sides){
    for(const k of sides){
      const a=x+s*1.72,z=c[2]+k*1.53
      t.pipe(brass,[a,5.493,z],[a,k>0?6.091:6.667,z],.09,fine?13:8)
      box(iron,a,5.615,z,.271,.193,.248,.019)
      nut(a,5.615,z+.122,.063)
    }
    const u=x+s*3.771
    box(wine,u,6.149,7.972,.518,.478,.217,.034)
    box(cream,u,6.118,8.075,.373,.074,.059)
  }
  for(let i=-3;i<=3;i++){
    const u=x+i*.936
    box(iron,u,6.164,8.039,.867,.187,.042)
    box(brass,u,6.143,8.048,.739,.037,.041)
    if(fine)for(const s of sides)nut(u+.373*s,6.164,8.058,.052)
  }
}

// Two rows of directed air slots, service collars and a protected
// porcelain throat below the existing defroster. Keep the jet clear
// of the raised cable arm. A separate idle light marks each nozzle.
function airCurtain(b:Equipment){
  const {box,panel,mid,fine}=b
  const x=6.491
  panel(porcelain,x,5.596,8.199,8.94,.838,.677,.206)
  box(teal,x,5.348,7.263,8.781,.462,.879,.063)
  if(!mid)return
  panel(jade,x,5.621,8.227,8.19,.518,.267,.147)
  for(let j=0;j<4;j++){
    const u=x+(j-1.5)*1.981
    panel(teal,u,5.616,8.252,1.861,.407,.117,.099)
    panel(opal,u,5.577,8.271,1.334,.114,.056,.042)
    for(const s of sides){
      const z=7.261+s*.193
      box(steel,u,5.122,z,1.924,.097,.291)
      box(reed,u,5.069,z,1.797,.078,.219)
      if(fine)for(let i=-2;i<=2;i++)
        box(nickel,u+i*.327,5.039,z,.074,.093,.242,.007)
    }
  }
}

// Dust shed: carriers on the underside of the louvred roof suspend a
// double rail for retrieving the cable reel. The exposed pin and its
// keeper are reached from the end of the carrier. No hook in the lane.
function hoist(b:Equipment){
  const {box,panel,t,mid,fine,nut}=b
  const x=6.501
  box(lift,x,6.016,7.084,8.774,.391,.791,.026)
  panel(ironstone,x,6.028,7.553,8.592,.294,.368,.049)
  for(const s of sides){
    const a=x+1.763*s
    box(ironstone,a,6.481,1.507,.403,.633,10.573,.048)
    for(const z of [-3.154,1.445,5.708]){
      box(duct,a,7.082,z,.242,1.139,1.231,.033)
      if(mid)box(sun,a,6.624,z,.453,.122,.653,.011)
    }
    if(mid){
      box(lift,a,6.163,1.485,.556,.193,10.738)
      box(signal,a,6.072,1.484,.141,.041,9.64)
      const u=x+3.758*s
      const c:V=[u,6.029,7.533]
      t.band(steel,c,-.059,.097,.178,0,0,fine?19:8,[Z,X,Y])
      t.band(sun,c,.062,.144,.134,0,0,fine?14:8,[Z,X,Y])
      nut(u,6.029,7.673,.14)
    }
  }
  if(!mid)return
  box(lift,x,6.107,4.614,3.918,.365,.69,.033)
  box(signal,x,5.912,4.607,2.073,.075,.44)
  for(let j=-3;j<=3;j++)panel(j%3?duct:signal,x+j*.873,6.017,7.609,.781,.121,.119)
  if(fine)for(let j=-3;j<=3;j++)
    box(steel,x+.271*j,5.909,4.607,.047,.103,.521)
}
