import { type V, X, Y, Z, tau } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { type Bench, sides, forward, coal, steel, web } from './craft.ts'
import { aged, blueing, bolt, brass, buff, iron, label, nickel, noise, plate, scuffs } from './fabrication.ts'
import { linen, oxide, pewter, runoff, scale, tar, webbing } from './salvage.ts'
import { letters } from './signs.ts'
import { cubic, strand } from './tailor.ts'
import { bag, line, covering, fitted, stencil } from './weave.ts'

const wood=metal.grit(0x604333),hide=metal.grit(0x48342d),canvas=metal.grit(0x5e553e)
const spruce=metal.enamel(0x344b47),lead=metal.carbon(0x36424b),blue=metal.enamel(0x304a5d)
const stock=[metal.grit(0x394645),metal.grit(0x653631),metal.grit(0x393b41),hide,metal.grit(0x273841)]
const porcelain=metal.ceramic(0x919e9d),chrome=metal.turned(0x777f7c)
const lacquer=metal.enamel(0x7d3328), oxblood=metal.grit(0x6c3523)

// Each book has separate boards, a rounded cloth spine over glued paper,
// and the brass thumb pull of a removable ring file.
function manual(b:Bench,[x,y,z]:V,w:number,h:number,d:number,j:number){
  const {g,fine,n}=b
  const cloth=stock[j%stock.length],edge=w*.5-.004
  const c:V=[x,y+h*.5,z-d*.5]
  for(const s of sides)g.box(aged(cloth,.841),[x+s*edge,c[1],c[2]],[.008,h,d],fine?.002:0)
  const leaves=aged(buff,.758+.204*noise(j+.251))
  g.box(leaves,[x,c[1],c[2]+.003],[w-.014,h-.013,d-.034],fine?.003:0)
  g.box(cloth,[x,c[1],z-.003],[w+.001,h+.001,.036],fine?.009:.004)
  const face=z+.015
  for(const t of [.104,.879]){
    g.box(aged(cloth,1.153),[x,y+h*t,face],[w-.004,.021,.007],.002)
    if(fine)g.box(aged(brass,.801),[x,y+h*t+.004,face+.0034],[w*.873,.003,.002])
  }
  const pull:V=[x,y+h*.269,face]
  g.band(blueing,pull,-.003,.003,.016,0,0,n,forward)
  g.band(brass,pull,-.001,.006,.018,.013,.001,n,forward)
  const v=y+h*.617
  g.box(aged(hide,.771),[x,v,face],[w*.78,.137,.006],.002)
  g.box(leaves,[x,v+.005,face+.003],[w*.717,.117,.002])
  g.box(j%2?spruce:oxblood,[x,v+.035,face+.004],[w*.594,.032,.001])
  if(fine){
    letters(b,String(j+1).padStart(2,'0'),[x,v+.035,face+.005],.021,buff)
    for(let i=0;i<5;i++){
      const length=w*(.451+.091*noise(i+4*j))
      g.box(tar,[x-.265*w+length*.5,v+.007-.008*i,face+.004],[length,.0029,.002])
    }
    for(const s of sides)g.box(aged(cloth,.629),[x+s*w*.229,y+h-.006,z-.123],[.011,.003,.189])
    scuffs(b,[x-.371*w,y+.034,face],X,Z,w*.73,.005,11+j,scale,6)
    if(j%3!==0)g.box(j%2?lacquer:canvas,[x+.006,y+h-.001,z-d*.569],[.018,.029,.047],.002)
  }
}

function workshop(b:Bench){
  const {g,n,tube,fine}=b
  for(const s of sides)g.box(tar,[s*.276,.008,-.014],[.067,.016,.354],.006)
  g.box(wood,[0,.035,-.017],[.757,.044,.409],.011)
  g.box(aged(wood,1.134),[0,.048,.186],[.746,.061,.022],.005)
  g.box(spruce,[0,.157,-.19],[.704,.236,.041],.009)
  for(const s of sides){
    const x=.346*s
    g.box(aged(wood,.846),[x,.141,-.011],[.032,.181,.347],.007)
    tube(aged(iron,.877),[[x,.151,.124],[x,.281,.124],[x,.38,-.131],[x,.158,-.131]],.009,.041)
    g.box(blueing,[x,.131,.161],[.047,.166,.039],.008)
    bolt(b,[x,.193,.18],.017)
    bolt(b,[x,.107,.18],.017)
    g.pipe(brass,[x,.112,.165],[x,.112,.227],.017,n)
    g.pipe(nickel,[x,.098,.222],[x,.184,.222],.008,n)
  }
  g.pipe(aged(brass,.792),[-.346,.162,.222],[.346,.162,.222],.006,n)
  const widths=[.095,.079,.091,.103,.071,.084,.091]
  let x=-.325
  for(const [j,w] of widths.entries()){
    manual(b,[x+w*.5,.057,.118+.039*noise(j+7.861)],w,[.383,.352,.359,.411,.315,.347,.392][j],.277+.011*noise(j),j)
    x+=w+.005
  }
  label(b,[-.157,.047,.197],.179,.037,'PUMPS',linen,tar,true)
  if(fine){
    for(const s of sides)scuffs(b,[.17*s-.108,.065,.197],X,Z,.219,.003,53+s,linen,11)
    runoff(b,[.294,.075,.197],Z,.051,.043,oxide,19,8)
  }
}

// Entire packs slide out horizontally. The document boards close over
// silicone bellows on the outer edges. One pack has been partly released.
function jackets(b:Bench){
  const {g,m,n,tube,fine}=b
  g.box(coal,[-.003,.014,-.021],[.612,.028,.329],.01)
  g.box(blueing,[-.012,.046,-.021],[.711,.063,.397],.017)
  g.box(blue,[-.087,.201,-.191],[.527,.331,.073],.014)
  for(const s of sides){
    const x=-.086+s*.262
    g.box(porcelain,[x,.222,-.043],[.046,.373,.358],.018)
    g.box(blue,[x+s*.021,.214,-.018],[.016,.258,.237],.006)
    for(let j=0;j<5;j++)g.box(aged(porcelain,.84),[x+s*.031,.224,-.112+j*.046],[.012,.153,.018],.004)
    for(const t of sides)bolt(b,[x+s*.029,.11,-.021+t*.09],.014,[s,0,0])
    g.box(lead,[x,.216,.138],[.051,.364,.041],.008)
    for(const y of [.109,.343])bolt(b,[x,y,.1585],.017)
    tube(steel,[[x,.369,.086],[x,.478,.086],[x,.478,-.133],[x,.377,-.133]],.012,.039)
    g.pipe(coal,[x,.478,-.091],[x,.478,.042],.018,n)
  }
  for(let j=0;j<3;j++){
    const y=.08+.101*j,x=-.087,z=j===1?.191:.136
    g.box(aged(iron,.789),[x,y-.004,-.016],[.506,.012,.337],.003)
    for(const s of sides){
      g.box(j===1?aged(blue,1.2):lead,[x,y+.046+s*.037,z-.152],[.476,.014,.322],.005)
      g.box(coal,[x+.218*s,y+.044,z-.143],[.018,.065,.291],.004)
    }
    g.box(aged(buff,.927),[x,y+.043,z-.144],[.427,.063,.261],.003)
    plate(b,[x,y+.045,z],.473,.082,.034,j===1?blue:porcelain,.016)
    plate(b,[x-.079,y+.044,z+.018],.265,.054,.012,blueing,.009)
    label(b,[x-.094,y+.045,z+.024],.198,.039,['SYS 1','HYD 2','AIR 6'][j],linen,tar,true)
    tube(chrome,[[x+.091,y+.043,z+.011],[x+.091,y+.043,z+.054],[x+.205,y+.043,z+.054],[x+.205,y+.043,z+.011]],.007,.017)
    if(fine)for(const s of sides)bolt(b,[x+s*.221,y+.058,z+.017],.011)
  }
  // Demister cartridge, replaceable desiccant, locking lever and cap.
  g.loft(blue,[[.021,.146,.062,.021],[.177,.184,.081,.031],[.297,.178,.078,.023],[.321,.151,.054,.017]],[.271,0,-.009],[[0,1,0],Z,X])
  g.box(porcelain,[.273,.315,-.018],[.154,.077,.35],.019)
  g.box(blueing,[.276,.236,.168],[.112,.077,.027],.009)
  g.box(m.glass,[.276,.236,.182],[.093,.047,.008],.002)
  letters(b,'DRY',[.276,.237,.187],.025,m.signal)
  for(let i=0;i<6;i++)g.box(aged(lead,.716),[.27,.089+i*.017,.161],[.094,.009,.031],.002)
  g.band(pewter,[.27,.332,-.051],0,.041,.061,0,.007,n,[Y,Z,X])
  g.band(blueing,[.27,.368,-.051],0,.022,.054,0,.004,n,[Y,Z,X])
  if(fine){
    for(let i=0;i<5;i++)g.box(chrome,[.27,.389,-.099+i*.024],[.047,.004,.005])
    g.box(m.glow,[.265,.313,.158],[.049,.009,.005])
    scuffs(b,[-.24,.047,.1775],X,Z,.323,.006,31,steel,19)
  }
}

function fieldCase(b:Bench){
  const {g,fine,n,tube}=b
  g.box(tar,[0,.017,-.009],[.633,.034,.363],.013)
  // Weathered canvas folds follow the buttress at each corner. Open hem
  // with sewn piping and a compression strap catching the loose covers.
  const pouch=bag(b,canvas,[[.018,.186,.31],[.044,.209,.331],[.094,.211,.328],[.152,.214,.343],[.197,.21,.337]],9,
    (a,h,i)=>[.009*Math.sin(17*a+i*.603)+.004*Math.cos(29*a-i),i>1?.007*Math.sin(8*a):0],fine?96:36,true)
  for(const y of [.047,.184])strand(b,aged(hide,.927),line(fine?104:40,t=>pouch(t*tau,y,.001)),.007,6,false)
  g.box(aged(oxide,.811),[0,.069,.003],[.611,.071,.331],.012)
  for(let j=0;j<4;j++){
    const x=-.222+j*.147
    manual(b,[x,.102,.14-.019*noise(j+8)],.132,[.315,.367,.349,.302][j],.297,j+4)
  }
  g.box(hide,[.003,.262,-.188],[.642,.383,.036],.011)
  for(const s of sides){
    const x=s*.246
    web(b,aged(webbing,1.19),x,.042,.012,[[.119,-.201],[.423,-.21],[.498,-.182],[.498,-.029],[.461,.142],[.326,.192],[.132,.214]])
    g.box(hide,[x,.294,.202],[.068,.107,.018],.005)
    g.box(aged(brass,.713),[x,.291,.213],[.062,.061,.015],.005)
    g.box(tar,[x,.292,.221],[.041,.042,.009],.002)
    g.pipe(pewter,[x-.033,.287,.228],[x+.033,.287,.228],.006,n)
    bolt(b,[x,.324,.211],.013)
    const xx=.319*s
    tube(aged(iron,.821),[[xx,.132,.077],[xx,.333,.077],[xx,.349,-.111],[xx,.159,-.111]],.011,.039)
    for(const z of [.077,-.111])g.box(aged(hide,.78),[xx,.166,z],[.052,.083,.049],.009)
    g.pipe(aged(hide,1.18),[xx,.334,.044],[xx,.346,-.073],.017,n)
  }
  const patch=fitted((u,v,h)=>pouch((u-.5)*.836,.068+.097*v,h),24,5)
  covering(b,aged(hide,.767),patch,24,5,.006,.002)
  const front=fitted((u,v,h)=>patch(u,v,.006+h),24,5)
  const mark=(x:number,y:number,h:number)=>front(.5+x*3.21,.5+y*10,h)
  stencil(b,linen,'FUEL  21',.031,mark)
  strand(b,aged(oxide,.731),cubic([-.245,.448,-.183],[-.128,.579,-.127],[.179,.561,-.102],[.238,.441,-.193],fine?22:10),.013,fine?8:6)
  if(fine){
    for(const s of sides)for(let i=0;i<9;i++){
      const a=(i-4)*.103+.5
      g.pipe(linen,front(a-.027,.5+.387*s,-.0006),front(a+.027,.5+.387*s,.0003),.0012,5)
    }
  }
}

export function archive(b:Bench){
  if(b.theme==='alpine')workshop(b)
  else if(b.theme==='ice')jackets(b)
  else fieldCase(b)
}
