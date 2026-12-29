import { type Coating, Z } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { pair, seal } from '../tenants/workbench'
import { cuisine, kitchen } from '../merchants/diningKitchen'
import { ash, brass, chalk, clay, coal, elm, flax, jade, nickel, olive,
  pendant, rust, steel, table, tea, vertical, wine } from '../merchants/diningRoom'
import { settle } from '../merchants/diningSeams'
import { stations } from '../merchants/diningStations'
import { type Room, gun, opal, plaster, slate, soffit, taskbar, trestle } from './refectoryKit'
import { feature } from './refectoryBack'
import { furnishings } from './refectoryService'
import { service } from './refectoryTrades'
import { scullery, passShelf } from './hotplateWash'
import { coldEnd, sideScreens } from './hotplateWing'
import { hearthLine } from './galleyRange'
import { windowRail, nook } from './galleyTables'

const apricot=metal.ceramic(0xd89756),cream=metal.grit(0xd6bb88),crust=metal.grit(0x9a5429)
const espresso=metal.grit(0x49352b), obsidian=metal.ceramic(0x294544)

// A panel of hand-inlaid veneers, cut as continuous striations. Foreground
// grain, sun and far ridge sit in three separate rebates. Frost gets the
// lower fjord horizon, Copper the terraced pans and Range the high divide.
function relief(r:Room,x:number,w:number){
  const {t,box,at,ice,dry,bead}=r
  box(ash,x,1.727,.135,w,1.808,.081)
  box(obsidian,x,1.712,.179,w-.117,1.669,.029)
  const moon=x+(dry?.219:ice?-.17:.147)*w
  t.pipe(ice?chalk:dry?apricot:brass,at(moon,2.076,.179),at(moon,2.076,.201),.244,19)
  const cut=ice?[.21,.65,.89,.37,.22,.31,.12,.33,.209,.711,.76]:
    dry?[.62,.74,.69,.371,.213,.29,.45,.533,.41,.33,.198]:
      [.292,.521,.44,.962,.818,.423,.341,.636,.842,.389,.24]
  const u=(i:number)=>x+(i/30-.5)*(w-.151)
  for(let j=0;j<3;j++){
    const lip=.203+j*.011,y=1.208-j*.148
    const height=(i:number)=>{
      const k=Math.floor(i/3)+3*j,v=i%3/3
      const profile=cut[k%cut.length]*(1-v)+v*cut[(k+1)%cut.length]
      return y+profile*(j===0?.925:j===1?.615:.269)+.041*Math.sin(i*7.71+j*3.37)
    }
    const m=j===2?(dry?espresso:slate):j===1?(ice?jade:dry?rust:olive):ice?chalk:dry?flax:plaster
    for(let i=0;i<30;i++){
      const p=at(u(i),height(i),lip),q=at(u(i+1),height(i+1),lip)
      t.face([p,q,at(u(i+1),.916,lip),at(u(i),.916,lip)],m,Z)
      t.face([at(u(i),height(i),.184),at(u(i+1),height(i+1),.184),q,p],bead,[0,1,0])
    }
  }
  for(const [j,h] of [.157,.174,.251,.137,.264,.211,.456,.148,.208,.156,.112,.284,.211,.083].entries()){
    const a=x-.281*w+.183*j
    box(j%3?espresso:ash,a,1.046+h*.5,.232,.171,h,.097)
    if(h>.212)box(brass,a-.031,1.017+h,.287,.036,.052,.023)
  }
  box(bead,x,.915,.209,w-.119,.048,.072)
  box(gun,x,2.624,.277,w+.042,.104,.378)
  box(opal,x,2.566,.385,w-.238,.031,.081)
  r.light(x,2.551,.453,w*.484,.887)
}

// Two wet services and a knock-out bay do not reach into the staff aisle.
// The centre recess leaves the worktop clear to land a tray.
function wash(r:Room,x:number,width:number,wall:Coating){
  const {box,at,t}=r
  box(steel,x,.49,.411,width-.073,.957,.683)
  box(nickel,x,.945,.431,width,.118,.726)
  box(seal,x,.988,.47,width-.389,.044,.39)
  box(slate,x,1.009,.46,width-.469,.013,.321)
  box(coal,x,.468,.753,width-.129,.631,.036)
  for(const s of pair){
    const u=x+s*width*.226
    box(wall,u,.464,.772,width*.437,.562,.035)
    box(brass,u,.671,.792,.229,.022,.032)
  }
  const hx=x-.191
  t.pipe(brass,at(hx,.971,.197),at(hx,1.41,.197),.026,9)
  t.pipe(brass,at(hx,1.39,.174),at(hx,1.39,.47),.024,9)
  t.pipe(nickel,at(hx,1.332,.451),at(hx,1.407,.451),.033,8)
  box(wall,x,2.031,.267,width-.048,.725,.409)
  // Flush doors on the drying cabinet, with a drain return at the
  // underside. The bar pulls flank a recessed joint behind the catches.
  for(const s of pair){
    box(r.ice?steel:r.dry?elm:ash,x+s*width*.224,2.023,.478,width*.433,.568,.036)
    box(r.bead,x+s*.069,1.958,.511,.027,.184,.043)
  }
  box(gun,x,1.72,.448,width-.152,.041,.072)
  box(opal,x,1.663,.377,width-.211,.039,.103)
  r.light(x,1.63,.511,.841,.704)
}

function cooling(r:Room,x:number,z:number){
  const {t,box,at}=r
  trestle(r,x,z,2.269,.894,elm,.823,true)
  // Linen wrapped basket and an open perforated cooling tray. Varied
  // long scores on a split boule, two halves cut on the breadboard.
  const u=x-.336
  box(ash,u,.914,z+.02,1.332,.054,.621)
  for(const s of pair){
    box(flax,u,.948,z+.02+s*.292,1.304,.055,.032)
    box(flax,u+.641*s,.956,z+.02,.046,.07,.549)
  }
  box(chalk,u-.021,.945,z-.008,1.169,.022,.499)
  t.loft(crust,[[-.248,.039,.083,.021],[-.156,.081,.151,.063],[.057,.09,.17,.071],
    [.187,.078,.153,.061],[.249,.039,.082,.026]],at(u-.271,1.002,z-.041),r.across)
  for(const offset of [-.103,-.011,.084]){
    t.beam(cream,at(u-.3+offset,1.084,z-.123),at(u-.214+offset,1.088,z+.037),.017,.021)
  }
  t.turn(apricot,at(u+.241,.951,z+.047),[[0,0],[0,.14],[.053,.163],[.126,.125],[.145,.044],[.145,0]],13,vertical)
  t.pipe(cream,at(u+.233,1.012,z+.048),at(u+.242,1.102,z+.053),.047,8,.026)
  const a=x+.717
  t.turn(flax,at(a,.891,z-.097),[[0,0],[.001,.14],[.179,.224],[.202,.226],
    [.205,.201],[.067,.149],[.061,0]],13,vertical)
  box(chalk,a,.976,z+.124,.352,.166,.176)
  box(chalk,a,.791,z+.319,.349,.299,.033)
  box(rust,a,.702,z+.338,.343,.022,.018)
}

function roast(r:Room,x:number){
  const {box,t,at,view,ice,dry}=r
  const col=ice?steel:dry?brass:rust
  // Floor-standing sample roaster. Air and bean feeds have separate
  // throats and the outer door sits forward of the jacket.
  box(coal,x,.247,.626,1.05,.468,.848)
  box(r.field,x,.46,.663,1.204,.179,.978)
  t.turn(col,at(x,.962,.23),[[0,0],[.004,.407],[.198,.469],[.754,.468],[.817,.39],[.823,0]],16,view)
  t.turn(brass,at(x,.962,1.039),[[0,.291],[.031,.332],[.056,.328],[.067,.224],[.006,.208]],16,view)
  t.pipe(gun,at(x,.962,1.036),at(x,.962,1.097),.217,14)
  t.pipe(nickel,at(x,.962,1.082),at(x,.962,1.172),.061,9)
  box(ash,x-.13,.973,1.165,.314,.054,.051)
  t.turn(steel,at(x,1.376,.626),[[0,0],[0,.105],[.187,.107],[.419,.294],[.464,.298],
    [.467,.271],[.208,.085],[.178,0]],12,vertical)
  t.pipe(steel,at(x+.393,1.044,.466),at(x+.393,soffit,.466),.102,11)
  for(const y of [1.644,2.259])t.pipe(col,at(x+.393,y,.466),at(x+.393,y+.084,.466),.123,11)
  box(gun,x+.394,2.298,.231,.142,.081,.36)
  taskbar(r,x-.059,1.154,1.07,2.432,false)
}

function pantryBar(r:Room,x:number,z:number,w:number){
  const {box,field,bead,wall,ice,dry}=r
  const home=r.name==='PANTRY'
  const slush=metal.satin(0x646762),lacquer=metal.enamel(0x394241)
  box(coal,x,.104,z,w-.241,.191,.527)
  box(home?lacquer:field,x,.527,z,w-.107,.778,.651)
  box(home?slush:ice?chalk:dry?clay:elm,x,.95,z,w,.122,.788)
  box(home?steel:bead,x,.791,z+.313,w-.187,.044,.088)
  if(home){
    // Sheeted pedestal, split at the dishwasher access door. A dented
    // brass toe strip below the overhang protects the enamel below.
    box(seal,x,.889,z+.377,w-.081,.061,.046)
    box(nickel,x,.989,z+.396,w-.013,.02,.019)
    for(const [i,u] of [-.932,.016,.967].entries()){
      box(gun,x+u,.453,z+.321,.913,.562,.037)
      if(i===0){
        box(seal,x+u,.474,z+.343,.791,.338,.024)
        for(let j=0;j<6;j++)box(slush,x+u,.334+j*.052,z+.357,.799,.023,.022)
      }else{
        box(i===1?lacquer:slush,x+u,.448,z+.343,.883,.534,.016)
        box(nickel,x+u-.245,.629,z+.352,.288,.034,.022)
      }
    }
    box(brass,x,.156,z+.334,w-.19,.031,.049)
    r.wear(x,.167,z+.3585,w-.33,.018,13,11)
  }else box(wall,x,.447,z+.322,w-.271,.537,.056)
  box(opal,x,.852,z+.337,w-.295,.031,.041)
  const end=x+w*.327
  box(gun,end,1.093,z-.031,.288,.186,.176)
  box(steel,end,1.216,z-.046,.354,.218,.048)
  box(obsidian,end,1.215,z-.021,.319,.172,.026)
  box(bead,end-.102,1.21,z-.004,.061,.063,.012)
  r.light(x,.86,z+.408,w*.427,.512)
  if(r.name==='PANTRY'||r.name==='DINING')passShelf(r,x,z,r.name==='PANTRY')
}

// The kitchen and the seats below use the same real footprints as the
// larger dining halls. Keep the mid-room walk unbroken between work and
// public rails. Only foreground soft goods need the extra upholstery.
export function pantry(r:Room){
  const {name,w,d}=r
  const style=cuisine(r.owner.theme,name),half=w*.5
  const b={...r,fine:false,lod:1}
  const home=name==='PANTRY',dinner=name==='DINING',bake=name==='BAKEHOUSE'
  const news=name==='DAILIES',coffee=name==='COFFEE',teaRoom=name==='SPRING'
  const late=name==='INTERVAL'
  const s=home||coffee||news||late?1:-1
  const galley=s*(half-(home?2.464:1.662))
  if(home)hearthLine(r,galley)
  else kitchen(b,galley,style,soffit,2.506,name)
  r.light(galley,2.041,.673,1.189,1.382)
  const back=(x:number,w:number)=>{
    if(teaRoom||coffee||late)return service(r,x)
    stations(b,x-w/2,x+w/2,1,style,r.b.id)
  }
  if(coffee||news){
    if(coffee)roast(r,galley-s*2.326)
    back(-half+1.438,2.216)
    feature(r,news?-.316:-1.164,w-(news?5.838:7.292))
  }else{
    const well=galley-s*(home?1.941:2.318)
    if(home||dinner)scullery(r,well,home)
    else wash(r,well,1.438,style===0?tea:r.field)
    const opposite=-s*(half-1.331)
    if(!home)back(opposite,2.093)
    const span=w-7.224
    if(dinner)relief(r,-s*1.293,span)
    else feature(r,home?-1.794:-s*1.293,span)
  }
  const seat=(x:number,z:number,code:number,styleNo:number,padded=false)=>{
    if(home)nook(r,x,z)
    else table(r,x,2.326,z,styleNo,code,padded)
    pendant(b,x,1.997,z-.064,soffit,styleNo)
    r.light(x,1.941,z-.034,.994,1.349)
  }
  const lounge=(x:number,z:number,styleNo:number)=>{
    settle(b,x,2.594,z,styleNo,r.b.id+2,styleNo===0?'tea':styleNo===1?'coffee':'bistro')
    pendant(b,x,2.06,z-.77,soffit,styleNo)
    r.light(x,2.004,z-.773,1.137,1.22)
  }
  const rail=(x:number,z:number,length:number,n:number)=>{
    windowRail(r,x,z,length,n)
    taskbar(r,x,z-.127,length*.777,2.28,false)
  }
  furnishings(r)
  if(home){
    // The front of the warmed landing leaves 970 mm behind it for the cook.
    coldEnd(r)
    pantryBar(r,galley+.354,2.308,3.052)
    taskbar(r,galley+.327,2.338,2.293,2.317,false)
    seat(-half+1.353,d-1.026,5,4)
    rail(half-1.964,d-.512,3.064,3)
  }else if(dinner){
    sideScreens(r)
    pantryBar(r,-half+1.662,2.067,2.356)
    seat(half-1.708,2.411,3,4,true)
    seat(-half+1.919,d-.931,6,4,true)
    lounge(.216,d-.449,4)
    seat(half-1.724,d-.703,2,4)
  }else if(bake){
    cooling(r,-half+2.04,2.061)
    coolingPass(r,half-2.186,2.46)
    seat(-half+1.685,d-.753,4,2)
    rail(half-2.019,d-.465,3.108,2)
  }else if(coffee){
    pantryBar(r,half-2.275,2.681,3.213)
    taskbar(r,half-2.318,2.659,2.703,2.204,false)
    seat(-half+1.465,2.452,4,1)
    lounge(-half+2.336,d-.313,1)
    rail(half-1.59,d-.476,2.407,2)
  }else if(teaRoom){
    lounge(half-1.73,d-.599,0)
    seat(-half+1.832,d-1.201,0,0)
    settle(b,-half+1.946,2.632,2.716,0,8,'tea')
    pendant(b,-half+1.92,2.132,2.038,soffit,0)
    r.light(-half+1.92,2.109,2.037,.912,1.047)
  }else if(late){
    rail(half-2.321,d-.547,3.634,3)
    lounge(-half+1.819,d-.438,0)
    seat(-half+1.964,2.283,7,0,true)
    pantryBar(r,half-2.327,2.261,3.971)
  }else if(news){
    rail(half-2.097,d-.435,3.238,3)
    seat(-half+1.788,d-1.381,9,1)
    pantryBar(r,half-2.073,2.189,2.904)
    taskbar(r,half-2.011,2.17,2.028,2.433,false)
  }else{
    // Apricot runs a short island counter. Offset the window two-top
    // from the rear booth so the barista remains visible between them.
    pantryBar(r,-half+1.87,2.338,2.842)
    seat(half-1.603,2.251,8,1,true)
    seat(-half+1.432,d-.849,3,1)
    lounge(half-1.89,d-.327,1)
  }
}

function coolingPass(r:Room,x:number,z:number){
  const {t,box,at}=r
  trestle(r,x,z,1.963,.904,plaster,.871)
  taskbar(r,x,z,1.625,2.187,false)
  // Wheeled proving cart beneath a marble kneading bench.
  const a=x+.431
  for(const s of pair){
    t.pipe(gun,at(a+s*.263,.093,z+.186),at(a+s*.263,.093,z+.323),.084,9)
    box(nickel,a+s*.266,.327,z-.006,.042,.448,.522)
  }
  box(steel,a,.161,z,.627,.074,.639)
  box(flax,a,.532,z,.66,.059,.652)
  for(let j=0;j<3;j++)box(j===2?wine:ash,a,.243+j*.107,z,.572,.041,.609)
  box(espresso,x-.463,.942,z,.737,.085,.461)
  t.pipe(elm,at(x-.873,1.016,z+.043),at(x-.102,1.016,z+.043),.065,12)
  t.pipe(ash,at(x-.951,1.021,z+.043),at(x-.046,1.021,z+.043),.023,8)
  box(chalk,x+.371,.956,z+.049,.581,.114,.438)
  box(chalk,x+.361,1.019,z+.024,.442,.047,.382)
}
