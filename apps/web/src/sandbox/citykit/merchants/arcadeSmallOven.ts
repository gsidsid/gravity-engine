import { metal } from '../../port/metalwork'
import { type Stall, cabinet, register, pair, up, forward, ash, walnut, tan,
  gold, nickel, lead, char, tin, porcelain, brick, cream, amber, skin } from './arcadeKit'
import { loaf } from './arcadeSmallLoaves'

const soot=metal.glass(0x332522),brown=metal.enamel(0x693427)
const maple=metal.grit(0xc49360),paper=metal.grit(0xb58c5e),embers=metal.optic(0xff8a31)

// Insulated twin deck finisher, 865 mm wide. Air circulates under each
// hearth. The off-side service panel carries independent thermostats.
function finisher(b:Stall){
  const {box,plate,rod,detail,field,ice}=b
  const x=-1.533
  if(!detail){
    box(lead,x,.949,-.088,.819,.104,.77)
    box(ice?field:brown,x,1.321,-.113,.865,.678,.826)
    box(tin,x,1.666,-.108,.877,.054,.844)
    box(char,x+.336,1.322,.301,.137,.62,.031)
    for(const y of [1.19,1.464])plate(char,x-.071,y,.31,.667,.244,.064,.028)
    return
  }
  box(tin,x+.327,1.329,.318,.117,.612,.018)
  for(const [y,i] of [[1.19,0],[1.464,1]]){
    plate(soot,x-.07,y-.009,.342,.568,.137,.026,.018)
    // The bottom chamber is on. Show its refractory bed through the seal.
    box(i?tin:embers,x-.068,y-.054,.355,.511,.009,.006)
    box(nickel,x-.073,y-.109,.349,.601,.021,.033)
    for(const s of pair){
      box(lead,x-.074+s*.222,y+.081,.378,.029,.04,.114)
      rod(tin,[x-.074+s*.222,y-.109,.351],[x-.074+s*.222,y-.088,.351],.013,7)
    }
    rod(nickel,[x-.331,y+.078,.427],[x+.184,y+.078,.427],.014,10)
    const q=x+.334
    rod(char,[q,y+.026,.319],[q,y+.026,.353],.043,14,.038)
    rod(tin,[q,y+.026,.347],[q,y+.026,.367],.032,12)
    b.beam(char,[q,y+.026,.367],[q+(i?.016:-.01),y+.051,.368],.004,.005)
    box(i?brick:amber,q,y-.054,.328,.03,.014,.007)
    for(let j=0;j<3;j++)box(lead,q,y+.087+.011*j,.329,.075,.005,.006)
  }
  for(let i=0;i<9;i++)box(char,x-.304+i*.076,1.023,.302,.058,.014,.011)
  // Heatproof glove and a wrapped pull below the warming tray.
  box(char,x,1.716,-.041,.648,.048,.589,.008)
  box(tan,x-.087,1.753,.017,.301,.036,.407,.011)
  box(ash,x+.142,1.748,-.027,.161,.031,.401,.009)
}

function rack(b:Stall){
  const {box,rod,at,detail,field,ice,dry}=b
  const x=-.422
  if(!detail){
    for(const j of pair){
      box(walnut,x+j*.533,1.312,-.414,.046,.829,.063)
      box(ash,x+j*.531,1.707,-.161,.058,.06,.573)
    }
    box(field,x,1.728,.068,1.182,.096,.264)
    box(ash,x,1.282,-.089,1.134,.047,.704)
    box(maple,x,.931,.063,1.178,.052,.879)
    // Two recognisable silhouettes remain when seen across the arcade.
    loaf(b,-.585,.957,.347,.143,.592,.087,.089,1,4)
    loaf(b,-.636,1.3055,.073,-.148,.283,.18,.137,ice?0:2,2)
    return
  }
  box(cream,x,1.677,.142,1.042,.017,.068)
  box(gold,x,1.706,.202,1.104,.013,.011)
  box(cream,x,1.257,.172,.953,.014,.036)
  box(walnut,x,1.319,.259,1.099,.042,.022)
  box(walnut,x,.971,.497,1.162,.061,.021)
  for(const j of pair){
    const u=x+j*.537
    rod(gold,[u,1.126,-.399],[u,1.276,.127],.012,7)
    box(ash,u,1.33,-.095,.024,.068,.661)
    box(ash,x+j*.567,.97,.042,.024,.065,.853)
  }
  // Loose stock varies with local grain. The cut half turns the fresh
  // face out towards the customer. The long pieces sit lower, in reach.
  loaf(b,-.238,1.3055,.027,.692,.294,.153,.13,dry?1:0,2,true)
  loaf(b,-.492,1.3055,-.253,-.086,.477,.122,.114,2,3)
  loaf(b,-.293,.957,.111,-.243,.467,.108,.102,1,3)
  loaf(b,-.754,.957,-.076,.064,.31,.184,.122,ice?0:2,2)
  loaf(b,.009,.957,.327,.961,.2,.136,.127,dry?1:2,1,true)
  // Two spring blades resting on the board. A pin keeps their ends
  // together and the pressed loops form the gripping jaws.
  for(const i of pair){
    const h=.968+i*.0055
    b.beam(nickel,[-.382,h,-.22],[-.107,h,-.202+i*.038],.011,.009)
    box(lead,-.087,h+.003,-.203+i*.039,.067,.019,.033,.006)
  }
  rod(gold,[-.381,.951,-.22],[-.381,.982,-.22],.014,9)
  b.g.lamp(at(x,1.662,.142),cream[0],.638,-1)
}

function weighing(b:Stall){
  const {box,t,rod,at,detail,field}=b
  const x=.714
  if(!detail){
    box(lead,x,.869,-.229,.426,.066,.392)
    box(field,x,.991,-.213,.267,.206,.274)
    rod(lead,[x,1.002,-.199],[x,1.002,-.034],.124,16)
    t.turn(tin,at(x,1.078,-.233),[[0,0],[0,.09],[.063,.217],[.08,.217],[.08,0]],12,up)
    return
  }
  t.turn(ash,at(x,1.153,-.233),[[0,0],[0,.197],[.019,.206],[.022,0]],16,up)
  t.band(nickel,at(x,1.002,-.037),-.008,.025,.115,.09,.003,19,forward)
  rod(porcelain,[x,1.002,-.039],[x,1.002,-.019],.095,19)
  for(let j=0;j<=10;j++){
    const a=.384*j-.349
    const X=Math.cos(a),Y=Math.sin(a),r=j%5?.071:.062
    b.beam(lead,[x+X*r,1.002+Y*r,-.019],[x+X*.081,1.002+Y*.081,-.018],.004,.005)
  }
  b.beam(brick,[x+.012,.996,-.019],[x-.047,1.061,-.015],.006,.009)
  rod(char,[x,1.002,-.022],[x,1.002,-.006],.012,8)
  // A partly used stack of flat paper sleeves behind the wrapping space.
  for(let j=0;j<3;j++){
    box(j===1?paper:skin,1.203+j*.012,.856+j*.027,-.262-j*.017,.318,.033,.437)
    box(tan,1.185+j*.011,.861+j*.027,-.046-j*.017,.222,.009,.016)
  }
}

export function bakery(b:Stall){
  cabinet(b,-.863,-.025,2.369,.911,1.218,walnut,ash)
  cabinet(b,1.19,.014,1.681,.845,1.197,b.field,maple)
  register(b,1.714,.843,.184)
  finisher(b)
  rack(b)
  weighing(b)
}
