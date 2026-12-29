import { metal } from '../../port/metalwork'
import { type Stall, pair, up, nickel, lead, ash, cream, char, gold, tin,
  walnut, porcelain, brick, tan, green, reed, skin } from './arcadeKit'
import { blade, soft, bay, radial } from './arcadeNurseryLeaf'
import { specimen, fronds, bloomTray, vines } from './arcadeNurseryStock'

const peat=metal.grit(0x44352a),earth=metal.grit(0x392f23),cork=metal.grit(0x9d7852)
const moss=metal.grit(0x647043),clay=metal.grit(0xac643d),basalt=metal.grit(0x777064)
const straw=metal.cord(0xac8d59),opal=metal.optic(0xf3e4b7)
const shale=metal.grit(0x816451),chaff=metal.grit(0x74533b)

// Larger fragments of bark stay near the stems after watering. A
// gravel mulch replaces them in the free-draining desert bed.
function mulch(b:Stall,x:number,y:number,z:number,reach:number){
  const {t,dry,at}=b
  const scatter=[[-.121,.028,.029],[-.063,.071,.024],[-.084,.127,.033],
    [.013,.149,.017],[.039,.064,.04],[.063,-.047,.03],[.122,-.083,.02]]
  for(const [i,[u,v,w]] of scatter.entries()){
    const m=dry?(i%2?shale:basalt):i%3?chaff:earth
    const a=w*reach,d=a*(i%2?.475:1.155)
    t.loft(m,[[-.004,d,a,0],[a*.318,d*.592,a*.722,0,a*.267,a*Math.cos(i)*.343]],
      at(x+u*reach,y,z+v*reach),up)
  }
}

// A broad root box rests on packing skids. Each timber cheek bears
// against two continuous steel corners and a folded drain underneath.
export function rootBox(b:Stall){
  const {box,t,rod,at,detail,field,dry}=b
  const x=-3.734
  if(!detail){
    for(const s of pair)box(walnut,x+.532*s,.062,.023,.167,.124,1.481)
    box(lead,x,.131,.022,1.434,.099,1.393)
    t.loft(dry?basalt:field,[[.146,.587,.646,.084],[.545,.715,.739,.076]],
      at(x,0,.012),up)
    box(dry?cork:earth,x,.546,.021,1.278,.068,1.237)
    for(const s of pair){
      box(ash,x,.544,.013+s*.678,1.514,.123,.116)
      box(walnut,x+.708*s,.552,.012,.109,.121,1.336)
    }
  }else{
    for(const [i,y] of [.218,.329,.437].entries()){
      box(i===1?walnut:ash,x,y,.618+.034*i,1.259,.093,.063)
    }
    for(const s of pair){
      const u=x+s*.552
      b.beam(lead,[u,.175,.637],[u,.546,.756],.023,.073)
      for(const [j,y] of [.242,.445].entries()){
        const z=.65+.066*j
        rod(gold,[u,y,z-.021],[u,y,z+.03],.015,8)
      }
      box(tin,x+.676*s,.549,.722,.093,.143,.062)
    }
    box(char,x,.11,.706,.591,.051,.041)
    box(nickel,x,.131,.73,.486,.016,.036)
    // A low ground cover interrupts the straight soil line.
    for(const [u,z,w] of [[-.413,-.253,.137],[-.251,.027,.127],[.274,.247,.139],
      [.499,.468,.093],[.419,-.23,.107],[-.544,.412,.06]])
      t.loft(dry?basalt:moss,[[-.011,w*.81,w,.024],[.027,w*.71,w*.93,.031,.007],
        [.042,w*.437,w*.614,.023,-.016,.011]],at(x+u,.579,z),up)
    mulch(b,x,.58,-.049,1.377)
    mulch(b,x-.405,.58,.191,.914)
    b.plate(tan,x+.223,.548,.741,.234,.111,.031,.017)
    b.plate(skin,x+.227,.553,.755,.181,.075,.016,.008)
    for(let i=0;i<3;i++)box(char,x+.21,.533+i*.019,.764,.103-i*.021,.006,.005)
  }
  specimen(b)
}

// An open bench faces the walk. The crew can slide a return crate in
// from behind without moving the display or unlatching the light frame.
function bench(b:Stall){
  const {box,rod,detail,field}=b
  const x=-1.387
  if(!detail){
    for(const s of pair)for(const d of pair){
      const u=x+1.233*s,z=.061+.683*d
      box(char,u,.034,z,.129,.068,.127)
      box(tin,u,.396,z,.093,.723,.092)
    }
    box(lead,x,.73,.054,2.672,.108,1.529)
    box(ash,x,.796,.042,2.799,.076,1.683)
    box(field,x,.176,-.031,2.529,.064,1.221)
    box(walnut,-1.992,.361,.066,1.173,.328,.791)
    box(char,-.812,.322,.066,.891,.258,.683)
    return
  }
  box(gold,x,.786,.884,2.751,.021,.014)
  box(char,-1.992,.406,.467,.28,.056,.037)
  box(nickel,-1.998,.428,.483,.221,.021,.02)
  for(const k of pair){
    box(ash,-1.994,.527,.064+.369*k,1.211,.079,.069)
    box(lead,-.813,.434,.329*k+.062,.917,.066,.058)
    b.beam(tin,[x+1.228*k,.48,.742],[x+.985*k,.741,.742],.032)
  }
  box(straw,-.837,.471,.115,.673,.079,.441)
  box(reed,-.739,.539,.093,.526,.084,.381)
  rod(tan,[-.832,.548,-.114],[-.832,.548,.291],.074,13)
}

function carrier(b:Stall){
  const {detail,box,rod,t,at,ice,dry}=b
  const x=-.634,y=1.612,z=.048
  if(!detail){
    // Buff stoneware with a visible return at the lip. The three hangers
    // triangulate to a single clevis on the outer end of the light frame.
    t.turn(ice?porcelain:dry?clay:green,at(x,y,z),
      [[0,0],[0,.105],[.027,.13],[.061,.169],[.157,.214],[.222,.23],
        [.23,.223],[.222,.204],[.195,.2],[.179,0]],14,up)
    t.band(peat,at(x,y,z),.171,.207,.212,0,0,15,up)
    for(let j=0;j<3;j++){
      const theta=.289+j*2*Math.PI/3
      rod(tan,[x+.215*Math.cos(theta),y+.191,z+.215*Math.sin(theta)],
        [x,2.341,z],.008,12)
    }
    box(lead,x,2.345,z,.068,.12,.041)
  }else{
    t.band(brass,at(x,y,z),.132,.151,.216,.19,0,22,up)
    t.band(walnut,at(x,y,z),.017,.041,.157,.112,0,17,up)
    rod(gold,[x,2.312,z-.032],[x,2.312,z+.037],.018,9)
  }
  vines(b,x,y+.207,z)
}
const brass=metal.satin(0xba9457)

function armature(b:Stall){
  const {box,rod,detail,field,at,ice,dry}=b
  // A high rear supply bar and a short, lower light above the work
  // surface leave open air between the canopy and the hanging stock.
  if(!detail){
    for(const [u,y] of [[-2.641,2.371],[-.177,2.44]]){
      box(lead,u,(y+.8)*.5,-.614,.084,y-.8,.111)
      b.beam(tin,[u,y,-.618],[u,2.391,.143],.063,.068)
    }
    box(field,-1.42,2.409,.116,2.611,.129,.294)
    box(walnut,-2.217,1.794,-.381,1.096,.065,.334)
    box(lead,-2.623,1.737,-.401,.124,.247,.489)
    box(tin,-1.411,2.287,-.639,2.489,.121,.094)
    return
  }
  const luminaire=dry?cream:ice?opal:b.rim
  box(nickel,-1.393,2.357,.265,2.537,.031,.02)
  box(luminaire,-1.549,2.339,.168,1.952,.021,.076)
  box(lead,-2.249,1.762,-.254,.942,.041,.121)
  box(opal,-2.21,1.74,-.248,.814,.016,.062)
  rod(brass,[-2.629,2.24,-.549],[-.169,2.24,-.549],.024,9)
  for(const [i,x] of [-2.301,-1.587,-.54].entries()){
    rod(tin,[x,2.239,-.563],[x,2.112,-.538],.012,8,.018)
    rod(i===2?gold:brass,[x,2.126,-.542],[x,2.084,-.537],.021,8,.032)
  }
  b.beam(lead,[-2.632,1.924,-.575],[-2.641,2.389,.066],.034,.038)
  box(b.bead,-.178,1.476,-.593,.106,.295,.099)
  box(lead,-.176,1.492,-.541,.078,.141,.029)
  box(cream,-.182,1.511,-.524,.033,.019,.008)
  b.g.lamp(at(-1.539,2.311,.17),luminaire[0],.91,-1)
  b.g.lamp(at(-2.211,1.718,-.247),opal[0],.453,-1)
}

function trays(b:Stall){
  const {box,detail,ice}=b
  if(!detail){
    box(tin,-1.973,.868,.23,1.456,.083,.857)
    box(peat,-1.969,.929,.234,1.355,.089,.756)
    box(ash,-.689,.883,.379,.789,.141,.679)
    box(earth,-.678,.954,.384,.691,.049,.569)
  }else{
    for(const j of pair){
      box(lead,-1.981,.924,.222+j*.415,1.468,.113,.036)
      box(lead,-1.968+.695*j,.925,.232,.039,.116,.808)
      box(walnut,-.69,.931,.382+j*.301,.768,.107,.063)
    }
    box(nickel,-1.774,.939,.238,.024,.112,.747)
    mulch(b,-2.265,.9735,.268,.911)
    mulch(b,-1.518,.9735,.208,.886)
    mulch(b,-.744,.9785,.349,.742)
    // A removable tally is clipped to the front of the mixed tray.
    b.plate(lead,-1.517,.922,.663,.228,.093,.023,.009)
    b.plate(ice?porcelain:skin,-1.524,.924,.675,.191,.069,.017,.006)
    box(brick,-1.577,.928,.685,.046,.038,.009)
    box(char,-1.487,.929,.684,.074,.009,.008)
  }
  fronds(b,[-2.256,.966,.207])
  bloomTray(b,-1.515,.964,.249)
  for(const [j,[x,z]] of [[-.828,.524],[-.535,.38],[-.82,.209]].entries()){
    if(!detail&&j>0)continue
    for(let k=detail&&j===0?3:0;k<(detail?6:3);k++){
      const a=k*2.401+j*.671
      blade(b,[x,.972,z],radial(a,.129,.047+.019*k),.038,.024,k%3?bay:soft,.281,'lance')
    }
  }
}

export function nurseryBench(b:Stall){
  bench(b)
  armature(b)
  carrier(b)
  trays(b)
}
