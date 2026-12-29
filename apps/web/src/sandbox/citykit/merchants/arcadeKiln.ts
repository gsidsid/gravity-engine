import { metal, formedTube } from '../../port/metalwork'
import type { Coating } from '../../vessel/geometry'
import { type Stall, cabinet, register, pair, up, forward, walnut, green, gold, tin, ash,
  nickel, lead, char, linen, cream, brick, porcelain, navy, glass } from './arcadeKit'

const biscuit=metal.grit(0xcb9264),mud=metal.grit(0x94705a)
const slip=metal.satin(0xbc9674),celadon=metal.ceramic(0x79a699),umabo=metal.ceramic(0x45241d)
const chalk=metal.grit(0xc3b39a),iron=metal.turned(0x534139)

// A wet turning, not finished stock. The bottom of the actual splash
// pan is below the spinning head, with the motor clear of its drain.
function kickwheel(b:Stall){
  const {box,rod,at,t,detail}=b
  const u=-1.373,z=.251,c=at(u,0,z)
  if(!detail){
    box(char,u,.069,.099,1.323,.138,1.251)
    box(green,u,.418,z-.134,.637,.599,.722)
    t.turn(tin,c,[[.668,0],[.668,.299],[.7,.438],[.795,.523],[.847,.523],
      [.864,.507],[.85,.487],[.778,.455],[.726,.378],[.726,0]],18,up)
    rod(nickel,[u,.715,z],[u,.838,z],.12,13)
    t.band(iron,c,.804,.874,.36,0,.003,16,up)
    t.turn(mud,c,[[.872,0],[.872,.174],[.895,.192],[.964,.149],[1.011,.153],
      [1.133,.232],[1.201,.243],[1.252,.222],[1.286,.181],[1.374,.11],
      [1.422,.097],[1.446,.102],[1.458,.113],[1.463,.082],[1.384,.073],[1.272,.154],[1.235,0]],20,up)
    return
  }
  t.band(nickel,c,.837,.861,.529,.491,.004,28,up)
  t.band(slip,c,.725,.733,.366,.192,0,17,up)
  t.band(biscuit,c,.862,.884,.315,.283,0,28,up)
  for(let j=0;j<4;j++){
    const h=1.138+j*.017
    t.band(slip,c,h,h+.004,.236+j*.0035,.221,0,22,up)
  }
  box(lead,u,.397,.488,.544,.322,.132,.023)
  for(let j=0;j<4;j++)box(char,u,.322+j*.048,.548,.396,.019,.038)
  box(iron,u+.51,.157,.614,.262,.111,.222,.019)
  b.beam(char,[u+.512,.228,.534],[u+.512,.182,.814],.073,.247)
  formedTube(t,char,[at(u+.281,.282,z),at(u+.439,.179,z),at(u+.475,.174,.59)],.017,.063,8)
  formedTube(t,iron,[at(u-.131,.538,z),at(u-.478,.539,z),at(u-.507,.739,z)],.043,.061,10)
}

function serving(b:Stall,x:number,y:number,z:number,glaze:Coating,w:number){
  const {at,t}=b
  // A turned, two-colour serving bowl with an exposed foot and hollow
  // interior. Leave the contact ring unglazed at the lower arris.
  const c=at(x,y,z)
  t.band(biscuit,c,-.003,.028,.074,.046,.005,16,up)
  t.turn(glaze,c,[[.021,0],[.021,.071],[.044,w*.61],[.093,w*.893],
    [.163,w],[.171,w-.001],[.173,w-.012],[.113,w*.876],[.065,w*.596],[.041,.067],[.041,0]],20,up)
  t.band(porcelain,c,.145,.157,w-.001,w-.014,0,20,up)
}

function carafe(b:Stall,x:number,y:number,z:number){
  const {at,t,ice,dry}=b
  const c=at(x,y,z),m=ice?celadon:dry?umabo:navy
  t.turn(m,c,[[-.003,0],[-.003,.083],[.021,.089],[.026,.087],[.079,.121],
    [.174,.129],[.241,.12],[.304,.083],[.352,.066],[.381,.074],[.39,.08],
    [.398,.078],[.398,.065],[.36,.056],[.271,.082],[.258,0]],21,up)
  t.band(chalk,c,.045,.063,.112,.089,0,20,up)
  formedTube(t,m,[at(x+.059,y+.328,z),at(x+.178,y+.35,z),at(x+.217,y+.284,z),
    at(x+.177,y+.181,z),at(x+.107,y+.135,z)],.016,.048,10)
  // Spout worked out of the lip, shorter than the handle.
  t.loft(m,[[0,.007,.019,0],[.035,.023,.033,0,-.006],[.076,.011,.046,0,.002]],at(x-.118,y+.394,z))
}

function bench(b:Stall){
  const {box,t,rod,at,detail,field,bead}=b
  // Counter and a single open niche. Most of the wall is occupied by
  // the test firing board, side rails and the packed commission case.
  cabinet(b,2.048,.103,4.983,.891,1.862,field,ash)
  if(!detail){
    box(walnut,1.938,1.817,-.705,4.481,1.918,.119)
    box(brick,.541,1.936,-.618,1.449,1.431,.114)
    box(ash,2.339,1.392,-.333,1.819,.078,.682)
    box(ash,2.341,2.102,-.343,1.832,.081,.664)
    box(lead,1.953,2.763,-.363,4.565,.165,.879)
    box(linen,2.897,.989,.43,1.408,.211,.739)
    box(linen,2.901,1.332,.094,1.403,.633,.088)
    return
  }
  box(cream,2.313,2.686,-.098,1.724,.041,.113)
  // Shallow brass hood in the return of the left hand cabinet. The
  // gauge board is recessed relative to the glazing samples below.
  box(iron,.493,2.671,-.272,1.478,.079,.406,.014)
  box(cream,.487,2.636,-.207,1.298,.029,.114)
  box(gold,.498,2.629,-.076,1.429,.063,.031)
  b.g.lamp(at(.492,2.584,-.197),cream[0],1.327,-1)
  for(const j of pair){
    const u=2.341+j*.88
    box(gold,u,1.784,-.429,.032,1.873,.051)
    for(const y of [1.36,2.071])b.beam(iron,[u,y-.134,-.666],[u,y-.009,-.114],.027)
    box(iron,.548+j*.661,1.926,-.554,.026,1.337,.044)
  }
  // Actual test coupons hanging off nails, in a partial set with bare
  // clay showing underneath a dipped edge. No row of duplicate vases.
  for(const [i,j,m] of [[0,0,celadon],[1,0,umabo],[3,0,porcelain],[0,1,navy],
    [2,1,green],[3,1,celadon],[1,2,biscuit],[2,2,brick]] as [number,number,Coating][]){
    const x=.088+i*.311,y=1.501+j*.407
    box(biscuit,x,y,-.557,.167,.267,.039,.013)
    box(m,x,y-.036,-.541,.174,.203,.036,.009)
    rod(gold,[x,y+.087,-.583],[x,y+.087,-.493],.015,9)
  }
  box(iron,3.74,1.839,-.634,.489,1.641,.07)
  for(let j=0;j<7;j++)box(ash,3.524+j*.072,1.841,-.583,.038,1.606,.08)
  box(cream,2.346,2.064,-.147,1.541,.024,.077)
  carafe(b,2.53,1.429,-.268)
  serving(b,1.816,1.43,-.283,celadon,.211)
  serving(b,2.192,2.14,-.303,navy,.238)
  // A fitted case in linen with a velvet well and two brass catches.
  box(navy,2.897,1.093,.446,1.269,.041,.577,.011)
  box(mud,2.911,1.367,.137,1.237,.451,.03)
  box(gold,2.897,1.394,.156,.268,.074,.017)
  for(const s of pair){
    box(iron,2.899+s*.49,1.039,.796,.095,.102,.031,.004)
    box(gold,2.899+s*.49,1.048,.815,.052,.041,.025)
  }
  carafe(b,2.616,1.111,.467)
  for(const [u,v] of [[3.098,.377],[3.29,.588]])t.turn(porcelain,at(u,1.112,v),
    [[-.003,0],[-.003,.049],[.041,.071],[.102,.081],[.11,.078],[.11,.068],[.032,.044],[.027,0]],14,up)
  // One slab of figured timber for wrapping commissions by hand.
  box(walnut,.644,.93,.247,1.642,.095,.887,.026)
  box(chalk,.586,.983,.219,1.353,.021,.706)
  serving(b,.486,.992,.286,umabo,.267)
  rod(bead,[1.271,.998,.008],[1.136,.999,.461],.024,9)
}

// A pivoting hood on a bench-clamped task light. Leads and tools sit
// behind the turner, leaving a clear reach from the back of the stall.
function hingeLamp(b:Stall){
  const {box,rod,t,at,detail}=b
  const c=at(-1.602,2.174,.048)
  if(!detail){
    box(lead,-2.681,1.097,-.086,.277,.119,.347)
    b.beam(iron,[-2.681,1.079,-.076],[-2.873,2.23,-.106],.051,.073)
    b.beam(iron,[-2.873,2.23,-.106],[-1.604,2.477,.052],.044,.066)
    rod(gold,[-1.602,2.498,.048],[-1.602,2.334,.048],.069,10)
    t.turn(green,c,[[0,.235],[.032,.229],[.163,.107],[.19,.101],[.19,0]],16,up)
    return
  }
  t.band(cream,c,-.007,.013,.23,0,0,18,up)
  t.band(iron,c,-.014,.026,.243,.222,.004,18,up)
  rod(nickel,[-2.865,2.227,-.186],[-2.865,2.227,-.033],.068,14)
  rod(gold,[-2.865,2.227,-.049],[-2.865,2.227,-.021],.034,8)
  formedTube(t,char,[at(-2.644,1.066,-.102),at(-2.795,2.188,-.125),at(-1.641,2.46,.054)],.012,.073,7)
  b.g.lamp(at(-1.602,2.127,.048),cream[0],1.347,-1)
}

export function thrower(b:Stall){
  const {box,rod,detail,t,at}=b
  cabinet(b,-3.531,.023,2.038,1.061,1.694,green,tin)
  kickwheel(b)
  bench(b)
  hingeLamp(b)
  register(b,-4.073,1.06,.436)
  if(!detail)return
  t.turn(mud,at(-3.138,1.058,.108),[[-.004,0],[-.004,.097],[.239,.124],
    [.256,.122],[.256,.106],[.06,.092],[.057,0]],16,up)
  for(let k=0;k<4;k++){
    const u=-3.269+k*.084,z=.121+.041*Math.cos(k*2),y=1.469+(k%3)*.053
    rod(k%2?ash:walnut,[-3.141+(k-2)*.032,1.107,.146],[u,y,z],.015,8,.023)
    rod(nickel,[u,y-.023,z],[u,y+.071,z],.009,7)
    if(k%2)t.band(iron,at(u,y+.1,z),-.005,.005,.036,.03,0,14,forward)
    else box(tin,u,y+.087,z,.055,.062,.018,.007)
  }
  box(glass,-3.536,1.079,-.228,.346,.067,.336,.017)
  for(const s of pair)box(biscuit,-3.506+.067*s,1.123,-.238,.102,.024,.187)
}
