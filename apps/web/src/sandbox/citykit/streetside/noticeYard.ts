import { type Patch, cord, edging, felt, lime, ochre, oxidized, sheet, sides, trench } from './vergeKit.ts'
import { formedTube, metal } from '../../port/metalwork'
import { X, Y, Z } from '../../vessel/geometry'
import { mark, print, linen, stencil } from './noticePaper.ts'
import { alloy, bolt, grease, heading, iron, light, nickel, ox, oxide, rearKit,
  runoff, serviceHub } from './noticeHardware.ts'
import { wallPaper } from './noticePrint.ts'

const foundry=metal.enamel(0x4d5559),ochreStone=metal.grit(0x927053)
const scale=metal.grit(0x644535),fibre=metal.grit(0x917356)
const brass=metal.turned(0xb48c5b)

// Copper's shift wall shares the cast head of an existing yard feeder.
// The exposed pressure cabinet stays on the same side as the incoming
// conduits. The smaller panel receives the end of the shade girder.
export function yardNotice(p:Patch){
  const {t,box,edition:k,fine}=p
  const s=k===1?-1:1,x=-s*.327,u=1.143*s
  const end=-1.38*s
  t.loft(ochreStone,[[0,.391,.171,.036],[.212,.376,.171,.031]],
    [end,0,-.024],[Y,Z,X])
  box(iron,end,.264,-.02,.289,.209,.623)
  box(oxidized,end,1.303,-.07,.136,2.142,.493)
  box(oxide,end,1.348,.16,.231,2.039,.097)
  box(foundry,end,1.326,-.305,.202,2.127,.108)
  box(iron,x,.28,-.089,2.307,.132,.451)
  box(oxidized,x,.367,.026,2.178,.321,.419)
  box(trench,x,1.246,-.062,2.177,1.528,.21)
  box(k===1?scale:fibre,x,1.229,.054,2.087,1.392,.062)
  wallPaper(p,x,1.222,.085,1.944,1.255)
  box(ochre,x,.51,.181,2.149,.084,.157)
  box(iron,x,1.929,.115,2.216,.095,.357)
  box(foundry,x,2.145,.013,2.287,.371,.373)
  heading(p,x,2.151,.232,2.107)
  light(p,x+s*.235,1.915,.289,1.128)
  rearKit(p,x,-.167,2.147,1.858)
  feeder(p,u,s)
  sunshade(p,x,s,end)
  if(k===2)mark(print(p,x+.037,.359,.2355,1.119,.251,.015))
  if(!fine)return
  for(const hand of sides){
    const q=x+hand*1.024
    box(iron,q,1.237,.071,.066,1.298,.105)
    for(const y of [.654,1.248,1.778])bolt(p,q,y,.125,.018)
    const a=x+hand*.827
    runoff(p,a,.354,.2355,.347,.256,5,29+hand)
    box(steel,a,.332,.231,.124,.162,.047)
    bolt(p,a,.337,.258,.025)
  }
  for(const y of [.456,1.197,2.04]){
    box(iron,end,y,.078,.273,.147,.299)
    box(foundry,end,y,.207,.149,.116,.066)
    bolt(p,end,y,.239,.031)
  }
  for(const q of [-.108,.107])
    t.pipe(nickel,[end+q,.125,.264],[end+q,.218,.264],.034,6)
  // A raised conduit clears the dry side of the steel frame.
  const v=u-s*.413
  formedTube(t,cord,[[v,.282,.027],[v,.291,.194],[v,2.184,.194],[u,2.186,.114]],.03,.094,7)
  for(const y of [.643,1.592]){
    box(iron,v,y,.139,.093,.106,.162)
    t.pipe(brass,[v,y-.031,.194],[v,y+.031,.194],.051,7)
  }
}
const steel=metal.satin(0x837464)

function sunshade(p:Patch,x:number,s:number,end:number){
  const {box,t,fine,edition:k}=p
  const mast=x+s*1.096
  box(iron,x,2.365,-.163,2.379,.138,.277)
  for(const q of [end,mast]){
    box(oxide,q,2.361,-.027,.145,.131,.717)
    box(ochre,q,2.307,.231,.166,.119,.286)
    bolt(p,q,2.311,.374,.029)
  }
  box(oxidized,x,2.376,.282,2.414,.121,.131)
  const slots=k===1?5:4
  const pitch=.717/slots
  for(let j=0;j<slots;j++){
    if(k===2&&j===1)continue
    const z=-.329+pitch*(j+.5)
    t.loft(j===slots-1?oxide:foundry,
      [[-1.178,.017,pitch*.478,0],[1.178,.017,pitch*.478,0]],
      [x,2.451,z],[X,[0,.965926,-.258819],[0,.258819,.965926]])
  }
  if(!fine)return
  for(const q of [x-.653,x+.55]){
    box(alloy,q,2.409,.012,.062,.058,.716)
    box(iron,q,2.366,.304,.084,.123,.117)
    bolt(p,q,2.379,.362,.013)
  }
  if(k!==2){
    for(const d of [-.851,.934])
      t.beam(iron,[x+d,2.192,-.147],[x+d,2.348,-.303],.051,.074)
  }else{
    // A broken sun blade remains held by a single keeper on the rear
    // of the channel. Its sheared end dips towards the empty socket.
    t.beam(steel,[end,2.451,-.059],[end+s*.371,2.379,-.023],.023,.087)
  }
}

function feeder(p:Patch,x:number,s:number){
  const {box,t,fine,edition}=p
  const casework=edition===1?foundry:ox
  t.loft(scale,[[0,.41,.397,.063],[.142,.41,.397,.063],[.207,.357,.347,.051]],
    [x,0,-.012],[Y,Z,X])
  box(iron,x,.263,-.011,.738,.186,.698)
  box(casework,x,1.414,-.046,.654,2.314,.576)
  box(iron,x,2.531,-.033,.743,.137,.732)
  box(ochre,x,2.487,.26,.691,.046,.161)
  box(oxidized,x,.526,.217,.62,.443,.218)
  box(trench,x,1.189,.245,.573,.806,.108)
  box(foundry,x,1.182,.295,.516,.725,.067)
  serviceHub(p,x,1.202,.328)
  box(iron,x,1.958,.244,.619,.591,.155)
  box(ochre,x,2.321,.241,.551,.159,.116)
  const stamp=print(p,x,2.321,.299,.55,.155)
  if(fine)stamp.type('450 V',0,.013,.759,.516,stencil,true,.0037)
  else stamp.bar(-.046,.054,.57,.128,stencil)
  const blades=fine?6:3
  for(let j=0;j<blades;j++){
    const y=1.764+j*.413/(blades-1)
    box(j===1?steel:oxide,x,y,.348,.522,fine?.037:.063,.103)
  }
  for(const k of sides){
    const q=x+k*.294
    box(iron,q,.923,-.316,.112,1.332,.122)
    if(!fine)continue
    t.pipe(k===s?brass:cord,[q,.328,-.376],[q,2.486,-.376],.039,8)
    for(const y of [.431,1.381,2.323])box(oxidized,q,y,-.351,.136,.088,.154)
    for(const y of [.899,1.476])bolt(p,x+k*.205,y,.327,.018)
    bolt(p,q,2.491,.34,.017)
  }
  if(!fine)return
  const tab=x-.167*s
  box(iron,tab,1.702,.321,.131,.074,.067)
  box(lime,tab,1.702,.349,.062,.039,.039)
  box(trench,x,.579,.329,.411,.163,.03)
  const hazard=print(p,x,.574,.344,.386,.153)
  hazard.type('FEED',0,.039,.793,.434,linen)
  runoff(p,x,.42,.326,.521,.124,7,259)
  for(const q of sides)bolt(p,x+q*.258,.559,.326,.023)
  for(let j=0;j<4;j++){
    const y=.443+j*.408
    box(oxidized,x+s*.313,y,-.057,.077,.237,.443)
    box(iron,x+s*.349,y,-.099,.042,.143,.339)
    box(edging,x+s*.355,y+.037,-.116,.047,.044,.271)
  }
  box(felt,x,.968,.323,.249,.052,.067)
  box(grease,x,.968,.353,.157,.027,.028)
}

