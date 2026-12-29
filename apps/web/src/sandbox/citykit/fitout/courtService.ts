import { metal } from '../../port/metalwork'
import { X, Y, Z } from '../../vessel/geometry'
import { vertical } from '../merchants/diningRoom'
import { hands, brass, porcelain, nickel, seal, steel, oxide, gun, iron } from './supportsKit'
import type { Bay } from './courtBay'

const salt=metal.ceramic(0xd3bd99),ironstone=metal.ceramic(0xb8b296)
const walnut=metal.grit(0x624237),celadon=metal.enamel(0x506550)
const burnt=metal.turned(0x9e5636),char=metal.grit(0x373629)

// Reheated entrees wait below a vacuum rail. The spun crown sits
// in a stainless warming bed. Plates are nested in a slotted cradle.
function supper(r:Bay){
  const {box,t,at}=r
  box(gun,3.594,1.041,-.416,1.834,.106,.857)
  box(nickel,3.579,1.093,-.422,1.706,.024,.793)
  box(seal,3.571,1.106,-.417,1.587,.014,.732)
  t.turn(burnt,at(3.866,1.108,-.359),
    [[0,.291],[.014,.314],[.048,.314],[.147,.269],[.212,.163],[.229,0]],14,vertical)
  t.pipe(iron,at(3.866,1.313,-.359),at(3.866,1.392,-.359),.038,8,.066)
  box(steel,3.097,1.156,-.404,.48,.115,.593)
  box(iron,3.093,1.202,-.406,.405,.042,.542)
  // Folded handles land on the pan ends, leaving the grip open.
  for(const s of hands)box(brass,3.097+s*.241,1.19,-.398,.059,.024,.167)
  const u=1.249
  box(walnut,u,1.017,-.177,.519,.048,.619)
  for(const s of hands)box(brass,u+s*.195,1.102,-.199,.034,.201,.373)
  t.turn(salt,at(u,1.032,-.186),[
    [0,.111],[.051,.18],[.058,.155],[.096,.179],[.105,.154],
    [.144,.182],[.153,.173],[.138,.121],[.137,0]],11,vertical)
  box(walnut,1.679,1.077,-.261,.248,.192,.38)
  box(ironstone,1.657,1.185,-.26,.161,.069,.316)
  box(gun,1.705,1.199,-.113,.104,.073,.06)
}

function canopy(r:Bay){
  const {t,at,box,b}=r
  const x=3.072
  // Stainless hood and taper into the building's extraction chase.
  t.loft(b.ice?steel:b.dry?burnt:celadon,[
    [2.357,.64,2.856,.057,0,0],[2.517,.64,2.856,.057,0,0],
    [2.948,.372,2.641,.027,-.268,0],[3.29,.372,2.641,.027,-.268,0]],
    at(x,0,-.459),[Y,Z,X])
  box(brass,x,2.431,.176,5.732,.085,.053)
  box(gun,x-.323,2.773,-.023,3.281,.218,.141)
  for(let j=0;j<3;j++)box(b.dry?burnt:steel,x-.326,2.704+.069*j,.04,3.181,.029,.052)
  box(gun,5.311,2.591,.021,.528,.237,.18)
  box(nickel,5.34,2.563,.098,.291,.092,.054)
  box(char,5.331,2.574,.128,.206,.038,.016)
  // A stepped jamb anchors both the canopy and the guard along the
  // outgoing tray edge. The clear opening in between is 1.29 m high.
  for(const a of [.223,5.924]){
    box(gun,a,1.909,-.407,.177,2.798,1.146)
    box(b.ice?steel:walnut,a,1.881,.172,.112,2.774,.072)
    box(brass,a,1.156,.225,.096,.172,.062)
  }
  const plate=b.ice?iron:b.dry?oxide:gun
  box(plate,3.057,.712,-.482,5.763,.536,1.052)
  for(let j=0;j<3;j++){
    const u=1.209+1.848*j
    box(j===2?plate:celadon,u,.689,.054,1.805,.407,.051)
    box(brass,u,.806,.086,1.668,.041,.039)
  }
  r.shoe(salt,x,-.364,5.766,1.463,.936,1.005,.059)
  box(nickel,3.073,.974,.363,5.57,.042,.032)
  box(walnut,3.123,.949,.396,5.458,.101,.061)
  for(const u of [.673,2.426,5.526])box(iron,u,.882,.231,.086,.15,.384)
  // Rail-mounted hanging tickets are folds of bleached paper, with
  // no legible labels or repeated two-line menu glyphs.
  box(steel,3.997,1.965,-.986,2.249,.085,.242)
  for(const [a,h] of [[3.212,.194],[3.396,.258],[4.024,.178],[4.296,.222]]){
    box(porcelain,a,1.972-.5*h,-.86,.136,h,.014)
    box(gun,a-.004,1.956,-.847,.058,.064,.021)
  }
  supper(r)
}

// The narrow run to the left is a dish return, with a roller landing,
// a splash baffle and a raised shutter in two insulated guides.
function scullery(r:Bay){
  const {box,t,at,b}=r
  const x=-3.63
  box(gun,-2.99,.724,-.482,6.172,.574,1.051)
  box(iron,-3.044,.936,-.413,6.152,.095,1.299)
  box(steel,-3.131,.99,-.387,5.934,.073,1.369)
  box(b.dry?oxide:gun,-3.039,2.663,-.486,6.134,1.248,1.234)
  box(b.dry?brass:steel,-3.215,2.106,.115,5.693,.121,.104)
  box(seal,x,2.589,.113,3.356,.612,.083)
  for(let j=0;j<(b.dry?6:4);j++)
    box(b.ice?nickel:steel,x,2.339+j*(b.dry?.094:.153),.152,3.188,.057,.067)
  for(const s of hands){
    const u=x+s*1.614
    box(steel,u,1.517,-.387,.201,1.182,1.14)
    box(brass,u,1.541,.204,.117,1.129,.08)
    box(gun,u+s*(s<0?.434:.707),1.507,-.412,s<0?.741:1.282,1.203,1.037)
  }
  box(seal,x,1.058,-.403,2.863,.082,1.343)
  for(let i=0;i<8;i++){
    const z=.166-i*.153
    box(i%3?steel:nickel,x,1.097,z,2.723,.067,.094)
  }
  for(const s of hands)box(iron,x+s*1.417,1.12,-.376,.103,.171,1.311)
  // A split splash curtain seals the tunnel under the sliding gate.
  // The centre strips have a shorter hem to pass a loaded tray.
  box(iron,x,1.566,-1.074,2.837,.991,.113)
  for(let i=0;i<9;i++){
    const a=x-1.406+i*.312
    const y=i>1&&i<7?1.324+.017*(i%3):1.157
    const z=-.933-.012*(i%2)
    t.face([at(a,2.014,-1.034),at(a+.296,2.014,-1.034),
      at(a+.296,y,z),at(a,y,z)],i%3?seal:gun,Z)
  }
  box(gun,x-.37,1.155,-.376,.758,.076,.491)
  box(steel,x-.374,1.195,-.392,.721,.025,.423)
  box(brass,x-.593,1.224,-.381,.077,.051,.363)
  // Separated from the clean counter by a raised tile bulkhead and
  // a long damper arm. The rail keeps dish carts off the kick plate.
  box(walnut,-.594,1.803,-.452,1.322,2.733,1.19)
  box(b.ice?ironstone:celadon,-.562,1.942,.142,1.071,2.13,.058)
  for(const a of [-.886,-.307])box(brass,a,1.411,.197,.088,.137,.107)
  t.pipe(nickel,at(-.886,1.414,.232),at(-.293,1.414,.232),.029,7)
  for(const a of [-5.826,-3.072,-1.264])box(iron,a,.623,.194,.129,.176,.37)
  t.pipe(steel,at(-5.854,.655,.357),at(-.931,.655,.357),.048,8)
}

export function courtService(r:Bay){
  canopy(r)
  scullery(r)
}
