import {type Coating,type V,type Axes,X,Y,Z,add,sub,unit,cross,along,tau} from '../../vessel/geometry'
import {metal} from '../../port/metalwork'
import {type Bench,sides,upright,coal} from './craft.ts'
import {aged,ash,blueing,bolt,brass,iron,nickel,noise,scuffs} from './fabrication.ts'
import {linen,mill,oxide,pewter,tar,webbing} from './salvage.ts'
import {skin,cubic,strand} from './tailor.ts'
import {type Fabric,type Pattern,bag,covering,fitted,fold,line} from './weave.ts'

const oak=metal.grit(0x574331),leather=metal.grit(0x553c2a),welt=metal.grit(0x342a24)
const worn=metal.grit(0x674833),salt=metal.grit(0x6b5840),ashFelt=metal.grit(0x4d4b41)
const nylon=metal.grit(0x35424a),gasket=metal.elastic(0x282e30),chalk=metal.ceramic(0x858e8c)
const blue=metal.enamel(0x374d54),sleet=metal.grit(0x70746a),braid=metal.cord(0x5b4738)
const wire=metal.cord(0x323331),rock=metal.enamel(0x543d32),silt=metal.grit(0x5b4937)

export function scraper(b:Bench){
  if(b.theme==='alpine')brushes(b)
  else if(b.theme==='ice')forcedAir(b)
  else dustTrap(b)
}

// A covered rim and a complete shadowed lining. The empty opening is
// wide enough for the drying hose. There is no insert inside the boot.
function collar(b:Bench,field:Fabric,c:V,h:number,n:number,pad:Coating){
  const [x,y,z]=c
  const loop=(v:number,d:number,rise=0)=>line(n,t=>add(field(t*tau,y+v,d),[0,rise,0])).slice(0,-1)
  skin(b,pad,[loop(h-.034,-.001),loop(h-.022,.006),loop(h-.009,.007),
    loop(h,.002,.001),loop(h,-.006,.003),loop(h,-.012),loop(h-.016,-.013)])
  const base=loop(h-.083,-.011)
  skin(b,aged(ashFelt,.608),[loop(h-.016,-.013),loop(h-.054,-.014),base])
  for(let j=0;j<n;j++)b.g.face([[x,y+h-.105,z-.061],base[j],base[(j+1)%n]],tar,Y)
}

function outsole(b:Bench,c:V,s:number){
  const {g,fine,theme}=b
  const [x,y,z]=c, t=theme==='ice'?1.077:1
  // The tread blocks are wider across the ball and heel than the welt at
  // the arch. The leading piece has a shallow toe spring on each side.
  for(let i=0;i<8;i++)for(const side of sides){
    const a=.316*side*(i<4?-1:1)
    const z0=z-.126+.0359*i
    const width=[.039,.049,.048,.04,.047,.059,.063,.052][i]*t
    const u=x+(width*.5+.004)*side+.007*s*(i-3)/7
    const frame:Axes=[[Math.cos(a),0,Math.sin(a)],Y,[-Math.sin(a),0,Math.cos(a)]]
    g.box(i%3?gasket:tar,[u,y+.011,z0],[width-.004,.022,.024],fine?.003:0,frame)
  }
  const deck=bag(b,aged(gasket,.764),[
    [y+.015,.137,.053*t,z,x],[y+.022,.154,.066*t,z,x],
    [y+.036,.155,.067*t,z,x],[y+.045,.152,.066*t,z,x],
  ],2.92,(a,_,j)=>{
    const arc=Math.cos(a)
    return j===0||j===3?[0]:[-.009*fold(arc+.32,.381),.004*arc,.009*s*arc]
  },fine?36:19)
  const seam:Pattern=(u,v,h)=>deck((u-.5)*tau,y+.031+.008*v,h)
  covering(b,theme==='ice'?ashFelt:welt,seam,fine?36:19,1,.002,.003)
}

function uppers(b:Bench,c:V,s:number,h:number,finish:Coating){
  const {theme,fine}=b
  const [x,y,z]=c,bulk=theme==='ice'?1.061:1
  outsole(b,c,s)
  const n=fine?40:22
  const fabric=bag(b,finish,[
    [y+.034,.143,.062*bulk,z,x],[y+.046,.15,.067*bulk,z,x],
    [y+.061,.148,.069*bulk,z+.001,x],[y+.074,.141,.068*bulk,z-.003,x],
    [y+.086,.136,.067*bulk,z-.008,x],[y+.098,.119,.064*bulk,z-.021,x],
    [y+.111,.102,.062*bulk,z-.037,x],[y+.127,.091,.058*bulk,z-.046,x],
    [y+.145,.082,.055*bulk,z-.052,x],[y+.162,.073,.056*bulk,z-.061,x],
    [y+.177,.073,.058*bulk,z-.064,x],[y+.192,.076,.061*bulk,z-.063,x],
    [y+.192+.49*(h-.219),.076,.063*bulk,z-.066,x],
    [y+h-.027,.081,.066*bulk,z-.063,x],[y+h,.083,.069*bulk,z-.057,x],
  ],2.571,(a,v,j)=>{
    if(!j)return [0]
    const t=v-y,foot=fold(t-.073,.066),heel=fold(t-.143,.041)
    const arch=-.01*fold(Math.cos(a)+.357,.314)*foot
    const folds=.0034*Math.sin(4*a+t*57)*heel+.0031*Math.cos(6*a-t*47)*fold(t-h+.04,.053)
    const lip=fold(h-t,.045)
    return [folds+arch,.0035*Math.cos(2*a)*heel+lip*.009*Math.cos(a+.26*s),.012*s*foot*Math.cos(a)]
  },n,true)
  collar(b,fabric,c,h,n,theme==='alpine'?welt:theme==='ice'?sleet:aged(salt,.914))
  // Tensioning quarters curve with the instep. The inner and outer
  // pieces meet at the reinforced seam that travels up the counter.
  for(const side of sides){
    const panel:Pattern=(u,v,k)=>{
      const d=side>0?u:1-u
      const a=side*(.517+d*2.521)
      const shoulder=h-.02-(.038+.02*Math.cos(d*8))*Math.sin(d*Math.PI)
      return fabric(a,y+.054+v*(shoulder-.054),k)
    }
    const stock=theme==='alpine'?aged(leather,.79):theme==='ice'?aged(nylon,1.186):felt
    covering(b,stock,panel,fine?13:7,9,.003,.0038)
    if(fine){
      const path=fitted(panel,13,9)
      for(let j=0;j<15;j++){
        const u=(j+.166)/15
        b.g.pipe(aged(linen,.622),path(u,.94,.0025),path(u+.041,.94,.0037),.00093,5)
      }
      strand(b,aged(stock,.803),line(11,t=>path(side>0?.936:.064,t,.003)),.0019,5)
    }
  }
  // One thick impact toe, exposed seam and a shaved-down leading edge.
  const toe:Pattern=(u,v,k)=>fabric(2.382*(u-.5),y+.043+(.025+.028*Math.sin(Math.PI*u))*v,k)
  covering(b,theme==='ice'?aged(gasket,.771):coal,toe,fine?19:10,5,.004,.003)
  const cap=fitted(toe,fine?19:10,5)
  if(fine){
    for(let i=0;i<19;i++){
      const u=(i+.1)/19
      b.g.pipe(ash,cap(u,.962,.0032),cap(u+.033,.962,.005),.001,5)
    }
    for(let i=0;i<9;i++){
      const angle=.059+i*.096+.024*noise(i+s*.67)
      covering(b,aged(ashFelt,.647+.297*noise(i+41)),(u,v,k)=>cap(angle+u*(.013+.049*noise(i+91))-.011*v,.048+.083*v+.029*u+.197*noise(i+17),.004+k),2,2,.00057+.0002*i)
    }
  }
  const rise:Pattern=(u,v,k)=>fabric((u-.5)*1.034,y+.093+v*(h-.117),k)
  covering(b,aged(finish,.816),rise,7,11,.0036,.004)
  return (a:number,v:number,d=0)=>fabric(a,v+y,d)
}
const felt=metal.grit(0x493b31)

function lacing(b:Bench,field:Fabric,h:number,stock:Coating,r:number,count:number){
  const {g,fine}=b
  const y=(i:number)=>.116+(h-.156)*i/(count-1)
  const holes=(i:number,s:number)=>s*(.473+.044*Math.cos(i*2.1))
  for(const s of sides){
    for(let j=0;j<count;j++){
      const a=holes(j,s),v=y(j),p=field(a,v,.004)
      const normal=unit(cross(sub(field(a+.014,v),field(a-.014,v)),sub(field(a,v+.001),field(a,v-.001))))
      const axes=along(p,add(p,normal))
      g.band(aged(brass,.796),p,-.003,.0045,.007,.0029,.0009,fine?10:7,axes)
      if(j>0){
        const stitch=line(fine?6:4,t=>{
          const through=Math.sin(t*Math.PI)
          const q=holes(j-1,-s)*(1-t)+a*t,k=y(j-1)*(1-t)+v*t
          return field(q,k,.004+through*(s>0?.013:.007))
        })
        strand(b,stock,stitch,r,5)
      }
    }
    const loop=field(holes(count-1,s),y(count-1),.005)
    const end=field(.033*s,y(count-1)+.004,.023)
    const pull=cubic(loop,add(loop,[s*.061,.053,.047]),add(end,[.085*s,-.022,.046]),end,fine?17:8)
    strand(b,stock,pull,r,6)
    const fall=cubic(end,add(end,[s*.077,.027,.039]),add(end,[s*.052,-.071,.087]),field(s*.773,.14,.007),fine?15:8)
    strand(b,stock,fall,r,6)
    if(fine)g.pipe(aged(nickel,.817),fall.at(-2)!,add(fall.at(-1)!,[.002*s,-.001,.00041]),r*1.175,6)
  }
}

function brushes(b:Bench){
  const {g,n,fine,tube}=b
  // Slatted scraper over a shallow water tray. The central stop prevents
  // either boot being pushed into the heel of its neighbour.
  g.box(aged(mill,.791),[0,.012,.004],[.54,.024,.426],.011)
  for(const x of [-.234,.234])g.box(aged(iron,.744),[x,.034,.011],[.068,.045,.444],.009)
  for(let i=0;i<12;i++){
    const z=-.18+.034*i
    g.box(i%2?ash:tar,[0,.039,z],[.453,.033,.018],.004)
    if(fine)g.box(aged(pewter,.758),[0,.054,z-.004],[.401,.007,.0035])
  }
  for(const s of sides){
    const x=.11*s,z=.025-.019*s
    const h=s>0?.262:.242
    const field=uppers(b,[x,.055,z],s,h,s>0?leather:aged(leather,1.078))
    lacing(b,field,h,aged(braid,s>0?.826:1.087),.0027,6)
    const q=.232*s
    g.box(oak,[q,.111,-.011],[.064,.132,.361],.013)
    g.box(aged(oxide,.782),[q,.165,-.009],[.069,.029,.338],.007)
    for(let j=0;j<2;j++){
      const v=j?.102:-.124
      g.box(aged(iron,.888),[q,.171,v],[.077,.035,.054],.007)
      bolt(b,[q,.1885,v],.021,Y)
    }
    // Staggered bristle bundles and a lower brass standoff.
    const count=fine?27:12
    for(let i=0;i<count;i++){
      const z=-.168+.317*i/(count-1)
      const end=.182+.009*noise(i+s*.104)
      g.beam(aged(salt,.656+.187*noise(i+8)),[q,.136,z],[end*s,.149,z-.005],.031,.007)
      if(fine)g.pipe(ash,[q,.099,z],[.179*s,.094,z+.004],.0051,5)
    }
    const u=.219*s
    tube(pewter,[[u,.034,-.189],[u,.314,-.178],[.069*s,.329,-.172]],.014,.041)
    g.pipe(aged(iron,.759),[u,.039,-.185],[u,.211,-.178],.021,n)
    bolt(b,[q,.111,.1695],.027)
    if(fine){
      // Brush heads drop into retained shoes. A drain notch and the
      // running fix on one of the side cheeks stay visible from the walk.
      g.box(aged(iron,.692),[q,.108,.167],[.051,.107,.008],.003)
      g.pipe(pewter,[q,.115,.166],[q,.115,.179],.019,8)
      bolt(b,[q,.115,.179],.017)
      for(let j=0;j<3;j++){
        const k=.112*j-.127
        g.box(aged(iron,.767),[s*.264,.096,k],[.009,.074,.027],.003)
        bolt(b,[s*.2685,.105,k],.012,[s,0,0])
      }
      for(let i=0;i<5;i++)scuffs(b,[s*.264,.076+i*.019,-.17],Z,[s,0,0],.318,.009,i*3.71+s,aged(worn,.937),7)
    }
  }
  g.pipe(aged(iron,.834),[-.103,.328,-.172],[.103,.328,-.172],.018,n)
  g.pipe(aged(oak,.877),[-.063,.328,-.172],[.063,.328,-.172],.023,n)
  if(fine)scuffs(b,[-.201,.012,.217],X,Z,.399,.004,79,nickel,11)
}


// Cold boots lock with sprung tongues over a waterproof bellows. The
// two top tubes enter the open collars and stop above the lining floor.
function forcedAir(b:Bench){
  const {g,n,fine,tube}=b
  for(const s of sides)g.box(aged(gasket,.771),[s*.161,.015,-.011],[.093,.03,.426],.009)
  g.loft(blue,[[.023,.209,.252,.041],[.067,.231,.266,.041],[.083,.231,.259,.063]], [0,0,-.008],upright)
  g.box(aged(chalk,.791),[0,.19,-.19],[.441,.277,.116],.028)
  g.box(mill,[0,.317,-.192],[.334,.071,.091],.013)
  g.box(aged(nickel,.821),[0,.241,-.121],[.172,.118,.049],.01)
  g.box(blue,[0,.251,-.095],[.13,.056,.009],.004)
  for(let i=-2;i<=2;i++)g.box(i===2?b.m.glow:ash,[i*.022,.251,-.089],[.011,.018,.006])
  for(const s of sides){
    const x=.119*s,z=.033+s*.011,h=.313
    // Raised grate unblocks the tread and leaves a front drain channel.
    for(let j=0;j<8;j++)g.box(j%3?mill:ash,[x,.084,-.114+.044*j],[.176,.015,.026],.005)
    const field=uppers(b,[x,.091,z],s,h,nylon)
    const sleeve:Pattern=(u,v,k)=>field(tau*(u-.5),.195+v*.078+.022*Math.cos(u*tau),k)
    covering(b,aged(chalk,.728),sleeve,fine?40:22,6,.0075,.011)
    const trim:Pattern=(u,v,k)=>field((u-.5)*1.78,.063+.04*v+.008*Math.cos(u*6.32),k)
    covering(b,aged(blue,.826),trim,12,4,.006,.009)
    for(const [i,q] of [.122,.171,.241].entries()){
      const width=i===2?.032:.024
      const strap:Pattern=(u,v,k)=>field((u-.5)*3.129,q+(v-.5)*width-.017*Math.cos(Math.PI*u),k+(i===2?.009:.005))
      covering(b,aged(gasket,.818),strap,fine?26:13,2,.005,.005)
      const axis=field(s*.475,q,.012),[u,y,d]=axis
      g.box(aged(iron,.812),[u,y,d],[.045,width+.012,.023],.005)
      g.box(i===1?aged(brass,.747):aged(nickel,.861),[u-.013*s,y,d+.016],[.043,width*.613,.012],.003)
      bolt(b,[u+.01*s,y,d+.0115],.009)
    }
    const end=z-.058
    tube(aged(pewter,.919),[[x,.304,-.193],[x,.476,-.193],[x,.476,end],[x,.358,end]],.023,.049)
    g.band(blue,[x,.326,-.193],-.011,.047,.041,0,.005,n,upright)
    g.band(aged(iron,.761),[x,.371,end],-.012,.021,.03,.021,.002,n,upright)
    if(fine){
      for(const u of [-.027,.027])bolt(b,[x+u,.281,-.132],.016)
      for(let j=0;j<6;j++){
        const q=.386+j*.009
        g.band(aged(gasket,.827),[x,q,-.193],-.002,.004,.027,.021,.001,n,upright)
      }
    }
    const u=.23*s
    g.box(chalk,[u,.095,-.002],[.053,.11,.371],.012)
    g.pipe(aged(pewter,.776),[u,.163,-.126],[u,.163,.111],.018,n)
    for(const z0 of [-.116,.096])g.box(mill,[u,.152,z0],[.054,.046,.035],.009)
    if(fine){
      for(let j=0;j<5;j++)g.box(blue,[u,.135,-.061+.027*j],[.054,.036,.009])
      for(const z0 of [-.116,.096])bolt(b,[u,.175,z0],.017,Y)
      g.pipe(aged(iron,.716),[s*.23,.121,-.136],[s*.251,.121,-.138],.027,n)
    }
  }
  // The slush drawer pulls forward under the end of the grate.
  g.box(aged(iron,.886),[0,.061,.224],[.359,.048,.029],.008)
  g.box(aged(gasket,.883),[0,.059,.238],[.231,.029,.013],.004)
  g.box(nickel,[0,.062,.244],[.183,.009,.01],.003)
  if(fine){
    for(let i=0;i<8;i++)g.box(i%2?ash:blue,[i*.038-.127,.194,-.247],[.023,.116,.009],.003)
    for(const s of sides)bolt(b,[s*.158,.06,.2385],.017)
    scuffs(b,[-.138,.075,.2385],X,Z,.284,.004,11,aged(oxide,.743),8)
  }
}


// Manual dry cleaner. Serrated foot plates turn the front roller. Sand
// falls through the tray instead of building up around the spare hose.
function dustTrap(b:Bench){
  const {g,n,fine,tube}=b
  g.box(aged(mill,.829),[0,.016,-.024],[.505,.032,.407],.011)
  g.box(aged(iron,.773),[0,.04,-.023],[.521,.038,.399],.009)
  for(let i=-5;i<=5;i++)g.box(i%2?ash:tar,[i*.041,.066,-.031],[.026,.019,.332],.003)
  for(const s of sides){
    const x=.093*s,z=-.011+.014*s,h=s===1?.383:.249
    const field=uppers(b,[x,.075,z],s,h,s===1?aged(silt,.869):aged(worn,1.203))
    if(s===1){
      const wrap:Pattern=(u,v,k)=>field((u-.5)*tau,.179+v*.171+.011*Math.cos(u*tau),k)
      covering(b,aged(salt,.911),wrap,fine?44:24,8,.007,.007)
      for(const [j,q] of [.177,.259,.323].entries()){
        const tape:Pattern=(u,v,k)=>field((u-.5)*tau+.075+j*.131,q+v*.024+.014*Math.sin(u*tau+.3*j),k+(j?.008:.004))
        covering(b,aged(j===1?oak:webbing,.936),tape,fine?40:22,2,.004,.008)
        const [x0,y,d]=field(.301,q+.017,.008)
        g.box(iron,[x0,y,d],[.044,.033,.014],.003)
        g.pipe(aged(brass,.739),[x0-.02,y,d+.008],[x0+.02,y,d+.008],.004,9)
        bolt(b,[x0-.014,y-.009,d+.007],.008)
      }
      const f=(t:number)=>field(-.359,.153+.197*t,.011)
      strand(b,aged(felt,.793),line(15,f),.0055,6)
      if(fine)for(let j=0;j<13;j++){
        const a=field(-.298,.186+j*.011,.014),d=field(-.431,.188+j*.011,.013)
        g.pipe(aged(linen,.717),a,d,.0013,5)
      }
    }else{
      // The second puttee is loosened and rolled down on itself.
      lacing(b,field,.223,aged(silt,.699),.0025,4)
      const ridge:Pattern=(u,v,d)=>field((u-.5)*tau,.169+.061*v+.006*Math.sin(9*u),d+.013*Math.sin(Math.PI*v))
      covering(b,aged(salt,.872),ridge,fine?40:22,6,.005,.017)
      if(fine){
        const cloth=fitted(ridge,40,6)
        covering(b,aged(leather,.813),(u,v,d)=>cloth(.012+.972*u,.083+.168*v+.053*Math.cos(19*u),d+.005),38,2,.002,.006)
      }
    }
    g.box(aged(rock,.868),[s*.215,.057,-.036],[.051,.078,.389],.009)
    g.pipe(aged(iron,.841),[s*.217,.078,-.163],[s*.217,.078,.223],.02,n)
    g.box(aged(iron,.838),[s*.215,.091,.187],[.063,.113,.107],.011)
    g.pipe(blueing,[s*.204,.093,.204],[s*.261,.093,.204],.033,n)
    g.pipe(aged(brass,.816),[s*.244,.093,.204],[s*.269,.093,.204],.022,8)
    bolt(b,[s*.269,.093,.204],.019,[s,0,0])
    if(fine){
      for(const z0 of [-.151,-.029,.097])bolt(b,[s*.216,.096,z0],.017,Y)
      g.box(aged(iron,.864),[s*.216,.107,-.186],[.046,.119,.05],.006)
      bolt(b,[s*.216,.132,-.161],.014)
    }
  }
  // Helical strips of replaceable sisal brush, two coarse bands outside
  // and a fine one between. The metal shaft continues through both hubs.
  const c:V=[0,.093,.204]
  g.band(aged(ash,.839),c,-.218,.223,.027,0,.004,n)
  for(let i=0;i<3;i++){
    const start=i*tau/3
    const cord=line(fine?81:37,t=>{
      const a=t*5*tau+start
      return add(c,[.381*(t-.5),.032*Math.cos(a),.032*Math.sin(a)])
    })
    strand(b,i===1?aged(oak,.852):aged(silt,.916),cord,.009,6)
    if(fine)for(let j=1;j<cord.length-1;j++){
      const p=cord[j]
      g.pipe(aged(salt,.765+.423*noise(i+j)),p,[p[0]+.001,.093+1.498*(p[1]-.093),.204+1.49*(p[2]-.204)],.0033,5)
    }
  }
  // A clip holds the blow nozzle with the valve closed. The flex leads
  // back to a filter secured beneath the step on the opposite side.
  const filter:V=[.203,.094,-.18]
  g.band(aged(pewter,.849),filter,-.037,.099,.044,0,.009,n,upright)
  g.band(oxide,filter,.092,.114,.034,0,.004,n,upright)
  tube(aged(iron,.777),[[-.214,.064,-.163],[-.214,.238,-.154],[-.214,.237,-.026]],.014,.046)
  g.pipe(iron,[-.217,.237,-.102],[-.217,.237,-.018],.022,n)
  g.pipe(aged(brass,.782),[-.216,.248,-.068],[-.216,.281,.084],.013,n,.007)
  g.pipe(aged(rock,.916),[-.215,.227,-.094],[-.215,.308,-.084],.023,n)
  g.pipe(aged(ash,.973),[-.215,.301,-.084],[-.215,.315,-.084],.01,n)
  const high=cubic([-.211,.262,-.097],[-.271,.274,-.123],[-.269,.241,-.224],[-.176,.212,-.229],fine?15:7)
  const low=cubic(high.at(-1)!,[-.096,.174,-.232],[.206,.107,-.237],[.203,.193,-.181],fine?22:11)
  strand(b,wire,[...high,...low.slice(1)],.008,7)
}
