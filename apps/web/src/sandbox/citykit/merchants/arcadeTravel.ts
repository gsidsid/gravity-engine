import { metal } from '../../port/metalwork'
import type { Coating } from '../../vessel/geometry'
import { type Stall, pair, forward, cabinet, register, up, ash, gold, char, slate, silt,
  walnut, tan, nickel, navy, glass, lead, linen, skin, reed, cold, cream, tin } from './arcadeKit'

const basin=metal.grit(0x365356),hill=metal.grit(0x78876b),trace=metal.grit(0x9f442d)
const burgundy=metal.cord(0x662e2c),heel=metal.elastic(0x251e1c)

// Relief cast to the shape of a coastline, under a brass register grid.
// The map shop is on the transfer hall, beside the public skyway.
function relief(b:Stall,x:number,z:number){
  const {at,box,t,beam,rod,detail,ice,dry}=b
  if(!detail){
    box(walnut,x,1.817,z,3.458,1.74,.229)
    box(skin,x,1.858,z+.113,3.333,1.476,.057)
    box(basin,x,1.877,z+.146,3.146,1.315,.026)
    return
  }
  for(let j=0;j<7;j++){
    const a=x-1.272+j*.417
    box(gold,a,1.873,z+.164,.008,1.268,.015)
  }
  for(let j=0;j<4;j++)box(gold,x,1.34+j*.343,z+.165,3.095,.008,.018)
  // The landward shore winds below the plotting line. Each station
  // has a raised dot and the harbour has two narrow approach marks.
  const m=dry?tan:ice?linen:hill
  const bars=ice?[.83,.66,.54,.71,.59,.39,.28,.57,.47,.33]:
    dry?[.47,.55,.82,.92,.81,.44,.52,.65,.23,.19]:[.29,.38,.72,.94,.67,.37,.53,.66,.51,.41]
  for(let j=0;j<bars.length-1;j++){
    const h=bars[j],k=bars[j+1]
    t.loft(m,[[0,h*.5,.02,0,h*.5],[.33,k*.5,.02,0,k*.5]],
      at(x-1.477+.327*j,1.269+.006*(j%2),z+.169+(j%2)*.003))
  }
  const p=[-1.249,-.832,-.238,.189,.653,1.29]
  for(let j=0;j<p.length;j++){
    const a=x+p[j],y=1.433+.131*j
    rod(gold,[a,y,z+.154],[a,y,z+.232],j===2?.049:.034,9)
    if(j)beam(trace,[x+p[j-1],y-.131,z+.194],[a,y,z+.197],.019,.021)
  }
  for(const j of pair){
    box(tin,x+j*1.674,1.887,z+.127,.047,1.279,.051)
    box(gold,x+j*1.417,1.097,z+.137,.225,.038,.049)
  }
}

export function chartHouse(b:Stall){
  const {at,t,box,rod,field,detail}=b
  cabinet(b,-2.237,.026,4.619,.983,1.848,walnut,ash)
  cabinet(b,2.328,.034,4.385,1.073,2.049,field,slate)
  relief(b,-2.583,-.521)
  register(b,.638,1.071,.543)
  // Blueprint files with inset porcelain slips. The working set
  // is rolled over a pair of pegs instead of piled on the aperture.
  if(!detail){
    box(lead,-2.238,.518,.916,4.381,.689,.112)
    box(ash,-2.488,1.028,.394,3.21,.124,.743)
    box(lead,3.446,1.247,-.026,1.652,.366,1.143)
    rod(linen,[-3.936,1.195,.478],[-1.409,1.195,.478],.138,12)
  }else{
    for(let j=0;j<4;j++){
      box(ash,-2.222,.267+j*.16,.981,4.217,.132,.052)
      for(const side of pair){
        const x=-2.225+side*1.278
        box(gold,x,.276+j*.16,1.007,.353,.074,.04)
        box(skin,x,.28+j*.16,1.027,.24,.052,.019)
      }
    }
    for(const j of pair){
      const u=-2.65+j*.893
      rod(tan,[u-.023,1.195,.478],[u+.022,1.195,.478],.148,12)
      rod(gold,[u,1.049,.677],[u,1.231,.677],.041,8)
    }
    for(let j=0;j<4;j++){
      const x=2.89+.376*j,y=1.94+.143*(j%3)
      rod(j%2?linen:skin,[x,1.381,-.137],[x,y,-.137],.129,11)
      rod(char,[x,y-.011,-.137],[x,y+.009,-.137],.067,9)
      rod(field,[x,y-.257,-.137],[x,y-.182,-.137],.139,11)
    }
  }
  const x=1.812
  if(!detail){
    rod(gold,[x,1.046,.243],[x,1.674,.243],.068,11)
    rod(walnut,[x,1.053,.243],[x,1.174,.243],.362,12,.293)
    return
  }
  // A gimballed survey compass over the leather case.
  const c=at(x,1.784,.254)
  t.band(gold,c,-.038,.033,.384,.331,0,22,forward)
  t.band(lead,c,-.071,.067,.324,.289,0,19,up)
  t.pipe(nickel,at(x,1.442,.24),at(x,2.14,.24),.019,7)
  t.pipe(nickel,at(x-.361,1.783,.239),at(x+.366,1.783,.239),.022,8)
  t.pipe(trace,at(x-.176,1.784,.113),at(x+.183,1.787,.389),.072,8,.004)
}

// Paired shells, fitted handle and replaceable brass corner catches.
function trunk(b:Stall,x:number,y:number,z:number,w:number,h:number,cover:Coating){
  const {plate,box,beam,detail}=b
  if(!detail){
    plate(cover,x,y+h*.5-.007,z,w,h,.538,.074)
    plate(heel,x,y+h*.516,z+.248,w-.051,h-.082,.124,.081)
    return
  }
  plate(cover,x,y+h*.516,z+.307,w-.132,h-.139,.042,.069)
  for(const s of pair){
    const u=x+s*w*.309
    box(tan,u,y+h*.503,z+.327,.059,h-.082,.03)
    box(gold,u,y+h*.663,z+.349,.111,.139,.035,.011)
    box(heel,u,y+h*.674,z+.367,.046,.068,.012)
    beam(char,[x+.132*s,y+h-.073,z],[x+.131*s,y+h+.117,z],.047,.053)
  }
  box(walnut,x,y+h+.087,z,.369,.068,.085,.017)
  box(skin,x-.126,y+h*.508,z+.335,.103,.179,.021)
  box(navy,x-.126,y+h*.53,z+.347,.085,.029,.013)
}

export function porters(b:Stall){
  const {box,rod,field,detail,beam}=b
  // The belt is low enough to load directly from the passenger side.
  // Both transfer rollers sit between, rather than above, the rails.
  cabinet(b,-3.557,-.012,2.011,.964,1.946,field,nickel)
  cabinet(b,2.715,.057,3.604,.738,1.98,reed,walnut)
  register(b,-3.612,.961,.547)
  const x=-.822
  if(!detail){
    box(lead,x,.204,.039,3.143,.408,1.742)
    box(heel,x,.408,.047,3.169,.13,1.862)
    for(const s of pair)box(tin,x+1.581*s,.42,.039,.161,.279,1.974)
    box(field,x,1.184,-.716,2.533,1.879,.264)
    box(nickel,x,1.925,-.539,1.687,.443,.144)
    box(glass,x,1.926,-.456,1.423,.332,.076)
    box(lead,2.679,1.882,-.473,3.14,.143,.836)
    for(const s of pair)box(tin,2.681+1.444*s,1.334,-.504,.099,1.276,.138)
  }else{
    for(let j=-5;j<=5;j++){
      const z=.076+j*.153
      rod(j%3?nickel:char,[x-1.489,.462,z],[x+1.489,.462,z],.058,9)
    }
    for(const s of pair){
      const u=x+s*1.579
      box(lead,u,.553,.113,.164,.061,1.463)
      box(cream,u,.576,.386,.114,.023,.718)
    }
    for(let j=0;j<8;j++)box(j<4?cold:slate,x+.133+.142*(j-4),1.922,-.417,.091,.161,.019)
    box(silt,x+.451,1.847,-.417,.178,.053,.025)
    beam(gold,[2.022,.731,.516],[2.023,1.892,-.739],.058)
  }
  trunk(b,x,.471,.033,1.045,.876,burgundy)
  trunk(b,1.688,.736,.364,.9,.847,navy)
  trunk(b,3.168,.736,.352,1.314,.641,tan)
  trunk(b,2.154,1.95,-.463,.938,.468,reed)
  trunk(b,3.419,1.95,-.464,.789,.623,burgundy)
}
