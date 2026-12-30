import { formedTube, metal } from '../../port/metalwork'
import { pair, seal, soot } from '../tenants/workbench'
import { ash, brass, chalk, coal, elm, flax, jade, nickel,
  olive, paper, rust, steel, tea, vertical } from '../merchants/diningRoom'
import { type Room, gun, opal, pearl, slate, task } from './refectoryKit'
import { fold, warmer } from './galleyLight'

const glass = metal.ceramic(0x72918b),honey = metal.ceramic(0xdca45f)
const cloth = metal.cord(0xe0ccaa),bronze=metal.turned(0x916245)
const glaze=metal.ceramic(0x727e73),salt=metal.ceramic(0x968875)
const scrub=metal.satin(0x777973), enamel=metal.enamel(0x334342)
const hickory=metal.grit(0x55392a),claret=metal.enamel(0x4e332d)

// Worktop is open over a deep drawn sink. Its sides are folded into the
// return below the drainboard, with a pillar mixer over the empty bowl.
export function scullery(r:Room,x:number,house:boolean){
  const {box,t,at,dry,ice}=r
  const m=house?(ice?metal.satin(0x455556):dry?claret:olive):r.field,pipe=dry?brass:nickel
  box(soot,x,.121,.39,1.231,.216,.541)
  box(steel,x,.439,.411,1.341,.581,.668)
  box(slate,x,.717,.443,1.4,.081,.672)
  box(gun,x,.434,.733,1.321,.518,.078)
  for(const s of pair){
    const u=x+s*.329
    box(m,u,.439,.768,.639,.48,.053)
    fold(r,house?scrub:bronze,u,.232,.7945,.581,.022,.006)
    fold(r,house?enamel:hickory,u,.399,.7945,.536,.244,.008)
    box(steel,u,.589,.798,.336,.057,.038)
    box(pipe,u,.607,.827,.276,.025,.047)
  }
  // Raised drip edge, substrate, rear splash rail, and ribbed shoulder.
  const a=x-.206
  box(steel,x,.845,.216,1.413,.238,.184)
  box(nickel,x,.847,.749,1.417,.231,.125)
  box(nickel,x-.637,.842,.49,.144,.236,.429)
  box(steel,x+.435,.834,.487,.538,.249,.423)
  box(steel,a,.739,.497,.766,.054,.457)
  t.pipe(seal,at(a,.759,.476),at(a,.771,.476),.063,8)
  box(pipe,x,.963,.783,1.419,.038,.067)
  for(let j=0;j<5;j++)box(pipe,x+.253+.082*j,.962,.49,.034,.027,.307)
  box(gun,x,1.318,.136,1.391,.804,.114)
  // Overlapping fired faces in steel channels behind the tap. Long
  // horizontal drain tiles at the grill, upright green tiles in ENN.
  const columns=house?4:8, rows=house?5:2
  for(let j=0;j<columns;j++)for(let i=0;i<rows;i++){
    const u=x+((j+.5)/columns-.5)*1.36
    const tile=house?i===3?glaze:salt:j%4===0?jade:glass
    fold(r,tile,u,.974+(i+.5)*.711/rows,.193,1.36/columns-.008,.711/rows-.007,.01)
  }
  box(house?steel:bronze,x,1.652,.197,1.339,.029,.034)
  formedTube(t,pipe,[at(a,.944,.253),at(a,1.479,.253),
    at(a,1.479,.534),at(a,1.312,.534)],.022,.081,7)
  t.pipe(steel,at(a,.926,.253),at(a,1.08,.253),.047,8)
  t.pipe(nickel,at(a,1.287,.534),at(a,1.356,.534),.034,8)
  for(const s of pair){
    const u=a+.174*s
    t.pipe(pipe,at(u,.933,.245),at(u,1.059,.245),.03,7)
    box(s===1?rust:tea,u,1.068,.247,.113,.039,.041)
  }
  const u=x+.489
  box(tea,u,1.075,.302,.147,.221,.159)
  box(pearl,u,1.088,.379,.088,.102,.021)
  t.pipe(gun,at(u,1.165,.302),at(u,1.237,.302),.031,7)
  box(nickel,u-.044,1.231,.302,.142,.031,.033)
  // Shallow drying cupboard and open rail. The lamp is recessed in the
  // pan directly above the spout, with a visible lower lip.
  box(house?gun:ash,x,2.058,.267,1.366,.734,.429)
  box(house?seal:m,x,2.182,.459,1.393,.422,.141)
  box(coal,x,1.842,.446,1.334,.253,.103)
  if(house) {
    // One sliding metal screen over a recessed dish shelf. Both rollers
    // land on the same bearing; part of the shelf stays open for towels.
    box(scrub,x,2.407,.484,1.394,.063,.189)
    box(m,x-.21,2.18,.526,.863,.386,.101)
    box(steel,x+.147,2.178,.581,.038,.223,.049)
    for(let i=0;i<4;i++)fold(r,seal,x-.323,2.046+i*.039,.5765,.426,.014,.011)
    for(const s of pair)box(nickel,x-.21+s*.288,2.361,.564,.056,.09,.047)
    box(steel,x+.434,2.031,.538,.439,.038,.185)
    box(cloth,x+.451,2.083,.52,.308,.072,.146)
    box(glaze,x+.425,2.147,.531,.327,.068,.127)
    r.wear(x-.012,2.271,.5765,.166,.057,7,1)
  } else {
    for(const s of pair){
      const u=x+s*.336
      box(hickory,u,2.186,.523,.654,.367,.072)
      fold(r,elm,u,2.188,.559,.557,.291,.014)
      fold(r,bronze,u,2.323,.572,.532,.014,.004)
      box(bronze,x+s*.109,2.129,.574,.026,.134,.05)
    }
    box(bronze,x,1.962,.521,1.377,.039,.104)
    box(tea,x,1.876,.509,1.283,.124,.049)
    fold(r,brass,x,1.894,.5335,.941,.026,.008)
  }
  box(steel,x,1.748,.514,1.392,.103,.153)
  box(house?task:opal,x,1.704,.506,1.197,.043,.099)
  r.light(x,1.676,.578,.749,1.254,house,.384)
  if(!house)return
  // Slotted tray runner, shallow return pans and a short towel.
  box(pipe,x,1.798,.52,1.244,.041,.157)
  box(steel,x-.298,1.858,.519,.516,.091,.148)
  fold(r,seal,x-.299,1.866,.593,.467,.053,.008)
  box(nickel,x-.276,1.91,.531,.537,.031,.166)
  box(flax,x+.245,1.856,.502,.403,.081,.099)
  t.pipe(steel,at(x+.147,.799,.829),at(x+.627,.799,.829),.029,7)
  box(cloth,x+.381,.652,.856,.284,.377,.036)
  box(m,x+.383,.522,.877,.267,.034,.015)
}

// Shelved pass: ticket spring and uneven dockets underneath, one hot
// plate on the warmed landing, water pot and ribbed handle tray.
export function passShelf(r:Room,x:number,z:number,house:boolean){
  const {box,t,at}=r
  if(!house) {
    warmer(r,x,z)
    const u=x-.234
    t.turn(pearl,at(u,1.005,z+.047),[[0,0],[.003,.097],[.061,.157],[.063,.132],
      [.043,.099],[.04,0]],12,vertical)
    t.pipe(honey,at(u,1.041,z+.051),at(u,1.076,z+.051),.094,9)
    t.turn(r.ice?chalk:jade,at(x-.656,1.004,z+.094),[[0,0],[0,.074],
      [.157,.095],[.234,.046],[.249,.042],[.251,0]],10,vertical)
    return
  }
  const a=x-.352,w=1.781,m=steel
  for(const s of pair){
    const u=a+s*(w*.5-.082)
    box(m,u,1.363,z-.063,.051,.764,.053)
    box(gun,u,1.033,z-.061,.143,.062,.135)
    box(m,u,1.642,z-.07,.067,.062,.416)
  }
  box(m,a,1.684,z-.051,w,.097,.493)
  box(gun,a,1.62,z-.061,w-.16,.073,.229)
  box(opal,a,1.588,z-.039,w-.324,.054,.173)
  r.light(a,1.551,z+.03,.539,1.186,false,w*.274)
  box(enamel,a,1.677,z+.193,w-.052,.076,.057)
  box(nickel,a-.005,1.715,z+.218,w-.066,.017,.031)
  for(const [j,offset] of [-.588,-.421].entries()){
    const len=j===1?.144:.11
    box(paper,a+offset,1.632-len*.5,z+.203,.128,len,.009)
    for(let i=0;i<3;i++)fold(r,i?gun:rust,a+offset-.009,1.608-.024*i,z+.2075,i===1?.055:.087,.007,.002)
    box(m,a+offset,1.64,z+.214,.099,.032,.022)
  }
  const b=a+.113
  t.turn(pearl,at(b,1.005,z+.047),[[0,0],[.003,.097],[.061,.157],[.063,.132],
    [.043,.099],[.04,0]],12,vertical)
  t.pipe(honey,at(b,1.041,z+.051),at(b,1.076,z+.051),.094,9)
  const q=a-.317
  const u=x+.483
  // Dented pourer with a black bakelite loop; the pass is only stocked
  // over one end so a serving tray can be handed across the opening.
  t.turn(steel,at(q,1.007,z+.074),[[0,0],[0,.074],[.159,.082],
    [.19,.056],[.195,.047],[.135,.046],[.128,0]],9,vertical)
  t.beam(gun,at(q-.068,1.153,z+.082),at(q-.121,1.17,z+.082),.026,.024)
  t.beam(hickory,at(q-.116,1.164,z+.082),at(q-.103,1.058,z+.082),.021,.022)
  box(hickory,u,1.028,z+.057,.452,.048,.289)
  box(coal,u,1.056,z+.047,.434,.027,.251)
  for(const [j,v] of [-.132,-.009,.124].entries()){
    box(hickory,u+v,1.101,z+.063,.107,.082,.186)
    box(j===2?claret:j===1?steel:gun,u+v+.006,1.176,z+.05,.067,j===2?.216:.164,.076)
    if(j<2)box(nickel,u+v+.006,1.251,z+.048,.071,.029,.078)
  }
  box(cloth,u-.004,1.149,z+.167,.142,.112,.031)
  // Leave part of the rail empty for collection. A hinge and cash
  // drawer key the card reader at the opposite end.
  box(m,x+.998,1.009,z-.026,.456,.034,.277)
  box(steel,x+.998,1.145,z-.113,.113,.078,.121)
  box(gun,x+.991,1.103,z-.042,.361,.149,.233)
  box(nickel,x+.975,1.119,z+.073,.243,.022,.026)
  box(seal,x+.966,1.041,z+.099,.127,.04,.119)
  box(chalk,x+.973,1.059,z+.167,.109,.046,.037)
}
