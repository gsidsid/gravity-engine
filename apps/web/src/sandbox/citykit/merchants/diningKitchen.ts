import { formedTube } from '../../port/metalwork'
import { type Bench, edge, pair, seal, soot, zinc } from '../tenants/workbench'
import { ash, brass, chalk, clay, coal, elm, jade, milk, nickel, olive,
  paper, rust, steel, tea, vertical, warm } from './diningRoom'

// A working hot line, 2.50 m wide. Keep everything clear of the cook's
// standing line at z=.75. The cassette can also sit in a courtyard bay.
export function kitchen(b:Bench,x:number,scheme:number,h:number,width=2.506){
  const {t,at,lod,fine,dry,ice,box,pan,bolt,view}=b
  const metal=dry?brass:ice?steel:scheme===2?ash:tea
  const skin=dry?clay:ice?chalk:scheme===2?elm:olive
  const n=fine?16:lod?10:7
  const a=width*.5
  box(soot,x,.106,.336,width-.094,.198,.509)
  box(metal,x,.493,.306,width,.741,.576)
  box(steel,x,.883,.34,width+.037,.092,.615)
  box(ash,x,.818,.617,width-.029,.061,.041)
  const ovens=scheme===2||dry
  const hot=ice||scheme===3
  // Keep a clear line from the service rail to the window. The duct
  // is tied into the wall chase and terminates in a sloped filter bank.
  pan(steel,x,2.192,.378,width+.026,.227,.712,.053)
  t.loft(metal,[[2.253,a-.022,.328,.019],[2.376,a-.109,.266,.027],
    [2.518,a*.57,.172,.036]],at(x,0,.353),vertical)
  box(steel,x,(2.449+h)*.5,.304,a*.674,h-2.423,.345)
  box(soot,x,2.18,.726,width-.113,.162,.037)
  box(nickel,x,2.061,.619,width-.066,.066,.193)
  box(warm,x,2.03,.613,width-.223,.028,.123)
  box(steel,x,1.499,.111,width-.047,1.19,.099)
  if(lod){
    const slots=fine?14:7
    for(let i=0;i<slots;i++){
      const u=x+(i-(slots-1)*.5)*(width-.251)/slots
      box(i%3===0?zinc:steel,u,2.191,.745,(width-.347)/slots-.021,.104,.018)
      if(fine)box(coal,u,2.186,.751,(width-.407)/slots-.044,.016,.012)
    }
    box(brass,x,2.311,.53,width*.642,.041,.076)
    b.wear(x,.914,.6475,width-.282,.017,7,scheme)
  }
  // Dishes and hot holding share the rail but have independent doors.
  for(const s of pair){
    const u=x+s*a*.491
    pan(skin,u,.478,.593,a-.058,.586,.063,.029)
    box(seal,u,.643,.628,a-.206,.107,.049)
    box(nickel,u,.649,.665,a-.284,.041,.066)
    if(lod){
      box(soot,u,.362,.631,a-.183,.247,.024)
      if(fine)for(let j=-1;j<=1;j++)box(steel,u,.357+j*.053,.643,a-.261,.024,.009)
      bolt(u-a*.337,.736,.6245,.014)
    }
  }
  const z=x-a*.386
  if(ovens){
    // The refractory lining is visible between the two raised loading
    // lips. Retain a dark opening instead of glowing retail bulbs.
    pan(ash,z,1.331,.355,a+.043,.818,.516,.082)
    pan(steel,z,1.338,.611,a-.057,.673,.059,.056)
    box(seal,z,1.377,.644,a-.144,.39,.029)
    box(rust,z,1.391,.663,a-.223,.184,.027)
    box(soot,z,1.376,.679,a-.276,.132,.019)
    box(warm,z,1.301,.678,a-.323,.028,.026)
    box(nickel,z,1.17,.658,a-.064,.055,.169)
    box(coal,z,1.657,.637,a-.096,.036,.042)
    if(lod){
      for(const s of pair)t.pipe(brass,at(z+a*.306*s,1.061,.594),at(z+a*.306*s,1.061,.688),.054,n)
      if(fine)for(let j=-3;j<=3;j++)box(ash,z+.091*j,1.356,.689,.054,.016,.008)
    }
  }else if(hot){
    // Copper jacket and split lid. Both valve seats meet the supply
    // riser, leaving enough space underneath for a serving bowl.
    const u=z-.036
    t.turn(metal,at(u,.904,.408),[[0,0],[0,.158],[.077,.238],[.606,.238],
      [.667,.216],[.715,.108],[.715,0]],n,vertical)
    for(const d of [1.021,1.462])t.pipe(brass,at(u,d,.408),at(u,d+.047,.408),.246,n)
    box(soot,u,1.304,.635,.318,.152,.039)
    box(chalk,u,1.312,.651,.186,.073,.026)
    t.pipe(steel,at(u,1.597,.408),at(u,1.731,.408),.071,n)
    formedTube(t,brass,[at(u,1.704,.408),at(u+.481,1.704,.408),
      at(u+.481,1.218,.408)],.026,.082,n)
    t.pipe(coal,at(u+.481,1.298,.408),at(u+.481,1.193,.408),.053,n)
    t.turn(chalk,at(u+.481,.922,.406),[[0,0],[0,.071],[.132,.109],[.139,.082],[.022,.069],[.022,0]],n,vertical)
  }else{
    // Two group heads, a removable tray and an offset bean hopper.
    pan(metal,z,1.333,.29,a-.047,.809,.407,.061)
    pan(nickel,z,1.611,.417,a+.043,.239,.417,.058)
    box(soot,z,1.568,.626,a-.076,.092,.023)
    box(steel,z,.993,.423,a-.116,.144,.413)
    for(const s of pair){
      const u=z+s*.209
      t.pipe(coal,at(u,1.388,.545),at(u,1.511,.545),.087,n)
      t.pipe(nickel,at(u,1.366,.545),at(u,1.409,.545),.054,n)
      box(nickel,u,1.58,.633,.141,.032,.027)
      if(s===-1)t.turn(chalk,at(u,1.061,.533),[[0,0],[0,.048],[.107,.073],[.118,.064],
        [.079,.051],[.024,.042],[.024,0]],n,vertical)
      if(lod)t.pipe(soot,at(u,1.434,.587),at(u+.121*s,1.434,.682),.022,8)
    }
    if(lod)for(let j=-3;j<=3;j++)box(soot,z+.084*j,.988,.63,.051,.02,.017)
  }
  const q=x+a*.606
  box(rail,q,1.26,.277,.429,.672,.409)
  box(skin,q,1.483,.38,.497,.281,.344)
  box(nickel,q,1.338,.493,.352,.047,.181)
  box(soot,q,1.463,.55,.391,.101,.031)
  t.turn(scheme%2?tea:jade,at(q,1.599,.367),
    [[0,.109],[.181,.208],[.306,.208],[.318,.174],[.318,0]],n,vertical)
  t.pipe(nickel,at(q,1.891,.367),at(q,1.963,.367),.217,n)
  // The service dial and two small task lamps are visible at shop range.
  t.pipe(zinc,at(q,1.196,.417),at(q,1.196,.534),.099,n)
  t.band(chalk,at(q,1.196,0),.527,.538,.085,0,0,n,view)
  if(lod){
    t.beam(seal,at(q,1.196,.539),at(q-.042,1.239,.539),.009,.012)
    for(const s of pair)box(s<0?milk:rust,q+.107*s,1.46,.566,.124,.033,.013)
    box(paper,q,1.036,.473,.213,.077,.029)
    bolt(q,1.029,.4875,.012)
    if(fine){
      for(let i=0;i<6;i++)box(edge,q-.105+.042*i,1.547,.552,.026,.023,.009)
    }
  }
}
const rail=steel
