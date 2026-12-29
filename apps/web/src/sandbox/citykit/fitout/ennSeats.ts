import { metal } from '../../port/metalwork'
import { type Coating } from '../../vessel/geometry'
import { pair } from '../tenants/workbench'
import { vertical } from '../merchants/diningRoom'
import type { Room } from './refectoryKit'

const iron=metal.satin(0x343d3b),steel=metal.turned(0x8e9491),bronze=metal.turned(0x997449)
const rubber=metal.elastic(0x252724),stock=metal.carbon(0x292d2c),grain=metal.grit(0x6a4934)
const timber=metal.grit(0x463126),honey=metal.grit(0x825e42),hide=metal.cord(0x613f32)
const saddle=metal.cord(0x755141),dye=metal.cord(0x434944),piping=metal.cord(0x94704e)
const plate=metal.ceramic(0xacac98),clay=metal.ceramic(0x774a30),ink=metal.ceramic(0x374947)
const linen=metal.cord(0xab9d7e),canvas=metal.cord(0x6d685b),binding=metal.grit(0x333b36)

// Two kinds of seating share the same clear width. The chairs pull
// away from a cast pedestal. The padded wall ends rise from a vented
// heater rather than putting feet across the hot-air return.
function seat(r:Room,x:number,z:number,s:number,fixed:boolean,high:boolean){
  const {box,at,t}=r
  const m=fixed?(r.dry?dye:saddle):r.ice?dye:hide
  const back=x+s*.196
  if(fixed){
    box(iron,x,.184,z,.388,.344,.45)
    box(timber,x,.269,z,.437,.192,.506)
    box(stock,x,.258,z+.248,.327,.117,.032)
    for(const j of pair)box(bronze,x,.254+.027*j,z+.267,.289,.011,.018)
    box(rubber,x,.053,z+.221,.361,.064,.073)
  }else{
    for(const k of pair)for(const j of pair) {
      const v=z+k*.172
      t.beam(iron,at(x+j*.196,.017,z+k*.207),at(x+j*.147,.391,v),.031,.035)
    }
    box(bronze,x,.218,z-.171,.359,.018,.039)
    for(const j of pair)box(timber,x+j*.157,.333,z,.041,.051,.392)
  }
  box(grain,x,.371,z,.468,.06,.493)
  t.loft(m,[[.393,.211,.226,.033],[.414,.236,.246,.038],
    [.461,.233,.245,.035],[.483,.188,.208,.043]],at(x,0,z),vertical)
  const rise=high?.995:.857
  for(const k of pair){
    const v=z+k*.179
    t.beam(fixed?grain:iron,at(back-s*.026,.348,v),at(back+s*.082,rise,v),.043,.04)
  }
  if(fixed){
    t.loft(m,[[.484,.038,.218,.024,-.041*s],[.532,.077,.24,.033,-.038*s],
      [rise-.064,.067,.231,.03,.041*s],[rise,.035,.195,.023,.052*s]],at(back,0,z),vertical)
    box(piping,back+.044*s,rise-.089,z+.226,.102,.013,.024)
  }else{
    const q=back+s*.05
    box(high?honey:grain,q,rise-.098,z,.065,.146,.436)
    box(timber,q-.014*s,rise-.237,z,.042,.054,.391)
    box(bronze,q+.013*s,rise-.107,z+.211,.031,.035,.019)
  }
}

// Dishes are open rings, with a foot, an interior and a rolled edge.
// A clean setting, a carafe and the cleared late table face the street.
function bowl(r:Room,x:number,z:number,y:number,finish:Coating){
  r.t.turn(finish,r.at(x,y,z),[[-.003,.041],[.011,.05],[.059,.107],[.072,.109],
    [.068,.101],[.019,.046],[.02,0]],10,vertical)
}
function settings(r:Room,x:number,z:number,code:number) {
  const {box,t,at}=r,y=.765
  const s=code===6?1:-1
  const q=x+s*.211
  box(code===2?canvas:linen,q,y+.004,z-.015,.283,.016,.367)
  box(linen,q-s*.101,y+.019,z-.019,.077,.021,.289)
  box(steel,q-s*.091,y+.031,z+.011,.014,.014,.18)
  if(code===3){
    bowl(r,q+.011,z+.023,y+.01,clay)
    bowl(r,x+.204,z-.013,y,plate)
    return
  }
  if(code===6){
    const u=x-.264
    t.turn(ink,at(u,y,z-.063),[[-.003,.069],[.023,.076],[.167,.079],
      [.208,.05],[.261,.047],[.267,.052],[.271,.04],[.188,.036]],10,vertical)
    t.pipe(timber,at(u,.993,z-.063),at(u,1.052,z-.063),.039,9,.048)
    box(canvas,x-.201,y+.007,z+.129,.213,.019,.112)
    box(linen,x-.219,y+.025,z+.117,.194,.024,.139)
  }else{
    bowl(r,x+.196,z+.066,y,ink)
    t.turn(clay,at(x+.185,y,z-.178),[[-.004,.031],[.073,.054],[.109,.026],[.114,0]],9,vertical)
  }
}

export function twoTop(r:Room,x:number,z:number,code:number){
  const {t,at,box}=r
  // Relief at the heel, a splayed cast leg and the spider under the top.
  t.turn(iron,at(x,0,z),[[.016,.217],[.037,.221],[.062,.136],[.093,.058],
    [.627,.038],[.682,.096]],10,vertical)
  box(iron,x,.69,z,.577,.059,.193)
  box(timber,x,.71,z,.802,.052,.525)
  box(bronze,x,.732,z,.85,.018,.582)
  box(code===3?grain:honey,x-.186,.75,z,.49,.034,.598)
  box(code===6?honey:grain,x+.253,.75,z,.356,.034,.598)
  box(timber,x+.067,.751,z,.016,.032,.6)
  r.wear(x,.762,z+.299,.776,.012,7,code)
  for(const s of pair){
    const pull=code===2&&s<0
    seat(r,x+s*(pull?.751:.643),z+(pull?.077:.008*s),s,
      code===3||code===6&&s<0,code===6||s>0)
  }
  settings(r,x,z,code)
}

// The back of the central settle faces the window. A single curled timber
// spine carries two leather rolls, a handhold and a narrow menu pocket.
// Leave the entire rail fixed to the original plinth and seat footprint.
export function windowSettle(r:Room,x:number,front:number){
  const {t,at,box}=r
  const z=front-.341
  const finish=r.dry?dye:hide
  box(iron,x,.108,z-.053,2.015,.189,.472)
  box(iron,x,.245,z-.067,2.104,.219,.466)
  box(stock,x+.066,.226,z+.162,1.714,.136,.039)
  for(let j=0;j<3;j++)
    box(steel,x+.063,.191+j*.035,z+.183,1.65,.014,.032)
  box(timber,x,.371,z,2.197,.094,.531)
  box(bronze,x,.382,z+.265,2.169,.027,.023)
  t.loft(timber,[[.351,1.097,.038,.021,0,-.182],[.649,1.143,.056,.023,0,-.22],
    [.973,1.148,.051,.026,0,-.286],[1.087,1.125,.036,.021,0,-.293]],at(x,0,z),vertical)
  for(const s of pair){
    const u=x+.539*s
    t.loft(finish,[[.394,.487,.209,.031],[.433,.533,.231,.041],
      [.499,.52,.226,.038],[.516,.491,.204,.047]],at(u,0,z-.051),vertical)
    t.loft(r.ice?saddle:finish,[[.462,.502,.059,.028,0,-.116],[.54,.534,.091,.044,0,-.114],
      [.876,.532,.073,.036,0,-.194],[1.042,.516,.071,.038,0,-.209],
      [1.105,.479,.042,.029,0,-.225]],at(u,0,z),vertical)
    const a=x+1.035*s
    box(bronze,a,.376,z+.212,.066,.123,.113)
    t.beam(iron,at(a,.369,z+.216),at(a,1.079,z+.354),.043,.087)
    box(bronze,a,1.043,z+.359,.059,.116,.084)
    t.pipe(steel,at(a,.466,z+.227),at(a,.466,z+.269),.015,6)
  }
  box(grain,x,1.083,z+.303,2.287,.061,.129)
  box(bronze,x,1.083,z+.365,2.203,.018,.016)
  r.wear(x+.048,1.103,z+.3675,1.987,.024,11,21)
  const p=x-.438
  box(binding,p,.626,z+.313,.718,.23,.129)
  box(honey,p,.642,z+.379,.687,.187,.032)
  for(const s of pair){
    const a=p+.147*s,h=.751-.035*s
    box(s>0?canvas:dye,a,h,z+.344,.268,.319,.033)
    box(linen,a-.006,h+.153,z+.348,.241,.016,.013)
  }
  // The inner tray is cantilevered off a separate steel foot. The raised
  // lip towards the cushions catches crockery on the return.
  box(iron,x,.064,z-.345,.412,.097,.443)
  box(steel,x,.361,z-.54,.083,.685,.084)
  box(iron,x,.66,z-.589,.57,.076,.144)
  box(grain,x,.711,z-.595,1.096,.07,.476)
  box(bronze,x,.749,z-.372,1.084,.025,.028)
  bowl(r,x+.254,z-.571,.745,plate)
}
