import {type Coating, type V, X, Y, Z, add, mul, sub, unit, tau} from '../../vessel/geometry'
import {metal} from '../../port/metalwork'
import {type Bench, sides, upright, forward, coal, web} from './craft.ts'
import {aged, ash, bolt, brass, blueing, buff, cinch, iron, nickel, noise, scuffs} from './fabrication.ts'
import {linen, mill, oxide, pewter, scale, tar, webbing} from './salvage.ts'
import {cubic,strand} from './tailor.ts'
import {type Pattern,bag,covering,flap,fitted,fold,line,stencil} from './weave.ts'
import {letters} from './signs.ts'

const ink=metal.grit(0x2e2925)
const oilcloth=metal.grit(0x334039),marsh=metal.grit(0x545947),leather=metal.grit(0x674832)
const hide=metal.grit(0x46362c),tarpaulin=metal.elastic(0x262b29),thread=metal.cord(0x918468)
const frost=metal.ceramic(0x858e8b),sea=metal.enamel(0x2c4953),gland=metal.elastic(0x293437)
const linseed=metal.grit(0x765437),linenTape=metal.grit(0x846f52),grape=metal.grit(0x433f48)

export function pannier(b:Bench){
  const {theme}=b
  if(theme==='ice')coldBox(b)
  else if(theme==='alpine')postBag(b)
  else trail(b)
}

// The two backs leave an open throat over the carrier rail. All versions
// share this pitch, including the older wire latch and the newer ski clamp.
function hooks(b:Bench,plate:Coating){
  const {g,tube,n,theme,fine}=b
  const width=theme==='ice'?.072:.049
  for(const s of sides){
    const x=.132*s
    g.box(plate,[x,.307,-.136],[width,.128,.049],.009)
    tube(aged(nickel,.774),[[x,.293,-.144],[x,.381,-.144],[x,.381,-.204],[x,.324,-.204]],.009,.022)
    g.pipe(blueing,[x,.332,-.204],[x,.361,-.204],.013,n)
    g.pipe(iron,[x-.028,.302,-.153],[x+.028,.302,-.153],.0135,9)
    g.beam(aged(iron,.847),[x,.301,-.157],[x,.335,-.203],.009,.016)
    if(fine){
      for(const t of sides)bolt(b,[x+t*width*.256,.266,-.1605],.012,[0,0,-1])
      if(theme==='ice'){
        g.box(gland,[x,.381,-.174],[.054,.022,.067],.006)
        g.box(sea,[x,.393,-.164],[.07,.016,.041],.004)
      }
    }
  }
}

function rainFlap(b:Bench){
  const {fine}=b
  // The flap crosses the inner crease at a different angle from the
  // handles, pulling the loose left corner down onto the packet pocket.
  const contour=[
    [.187,.192,.189],[.216,.196,.199],[.242,.181,.209],[.294,.172,.217],
    [.336,.158,.221],[.366,.151,.222],[.395,.14,.218],[.413,.109,.21],
    [.414,.065,.209],[.417,.014,.201],[.418,-.064,.199],[.399,-.108,.187],
    [.365,-.138,.181],[.326,-.141,.178],
  ]
  const outer:Pattern=(u,v,h)=>{
    const t=(contour.length-1)*v,j=Math.min(Math.floor(t),contour.length-2)
    const [ay,az,aw]=contour[j],[by,bz,bw]=contour[j+1],q=t-j
    const angle=Math.atan2(-(bz-az),by-ay)
    const x=(u*2-1)*(aw+(bw-aw)*q)
    const edge=Math.pow(Math.abs(u*2-1),5)
    const y=ay+(by-ay)*q+.021*(u-.3)+.006*Math.sin(14*u+2*v)
    const z=az+(bz-az)*q
    const loose=.007*Math.sin(13*u+6.5*v)+.004*Math.cos(22*u-4.2*v)
    return [x,y+(h+loose-.015*edge)*Math.sin(angle),z+(h+loose-.041*edge)*Math.cos(angle)]
  }
  const n=fine?32:13
  flap(b,oilcloth,hide,outer,n,13,.006)
  const hood=fitted(outer,n,13)
  const edge:Pattern=(u,v,h)=>hood(u,.009+.048*v,.002+h)
  covering(b,aged(hide,.808),edge,n,2,.001,.004)
  for(const u of [0,1])strand(b,tarpaulin,line(13,t=>hood(u,t,0)),.0045,6)
  strand(b,leather,line(n,t=>hood(t,0,.001)),.0045,6)
  if(fine){
    for(let j=0;j<32;j++)b.g.pipe(thread,edge((j+.1)/32,.781,.0005),edge((j+.74)/32,.781,.0016),.00097,5)
    for(const u of [.021,.977])for(let j=0;j<35;j++){
      const v=(j+.073)/35
      b.g.pipe(aged(linen,.735),hood(u,v,-.0006),hood(u,v+.02,.0009),.001,5)
    }
    // A depot mark cut into the flap by a worn isograph stencil.
    stencil(b,aged(linen,.907),'WK',.03,(x,y,h)=>hood(.286+x/.43,.252+y/.462,.0007+h))
    for(let j=0;j<15;j++){
      const u0=.051+.89*noise(18+j),v0=.066+.089*noise(j+34),l=.027+.099*noise(j+87)
      covering(b,aged(ash,.694+.287*noise(j+46)),
        (u,v,h)=>hood(u0+u*.008*(.44+v)+.023*v,v0+v*l,h),2,4,.00093+.00041*noise(j+.41))
    }
  }
  return hood
}

function postBag(b:Bench){
  const {g,n,fine,tube}=b
  hooks(b,aged(iron,.791))
  g.loft(tarpaulin,[[0,.099,.141,.037],[.018,.132,.174,.044],[.057,.137,.189,.056],
    [.072,.133,.187,.054]],[0,0,.013],upright)
  g.box(aged(ash,.756),[0,.249,-.105],[.366,.287,.057],.022)
  // Replaceable lower bumper absorbs sway. The release cord can pull
  // both carrier pawls with the same motion.
  g.box(tarpaulin,[0,.147,-.135],[.316,.048,.021],.009)
  for(const s of sides){
    const x=s*.101
    g.box(aged(hide,.947),[x,.221,-.134],[.032,.199,.015],.004)
    for(const y of [.144,.217,.31])bolt(b,[x,y,y===.144?-.1455:-.1415],.014,[0,0,-1])
  }
  strand(b,cinch,cubic([-.134,.295,-.154],[-.071,.226,-.186],[.038,.226,-.195],[.132,.298,-.156],fine?14:7),.0054,7)
  if(fine){
    for(let i=0;i<4;i++)scuffs(b,[.121,.154-.005*i,-.1455],[-1,0,0],[0,0,-1],.227,.006,73+i,aged(iron,.807),6)
  }
  const body=bag(b,marsh,[
    [.046,.109,.171,.013],[.076,.139,.194,.007],[.099,.147,.202,.011],
    [.132,.136,.196,.012],[.146,.135,.196,.013],[.161,.14,.203,.017],
    [.207,.142,.201,.014],[.239,.137,.204,.013],[.257,.13,.198,.013],
    [.281,.124,.205,.011],[.343,.122,.201,.011],[.377,.096,.188,.008],[.388,.082,.163,.006],
  ],4.8,(a,y,j)=>{
    if(!j||j===12)return [0]
    const pinch=.014*fold(y-.142-.066*Math.sin(a),.027)
    return [.005*Math.sin(7*a+y*24)+.004*Math.sin(3*a-y*47)-pinch,.007*Math.cos(3*a+.5)]
  },fine?48:24)
  // Reinforced heel and zipper. The first four stitches have been replaced
  // with a square of boot leather by the user of this carrier.
  const base:Pattern=(u,v,h)=>body((u-.5)*tau,.078+.025*v+.005*Math.cos(u*19.52),h)
  covering(b,aged(hide,.747),base,fine?56:28,2,.0036,.006)
  for(const s of sides){
    const a=s*1.51
    covering(b,webbing,(u,v,h)=>body(a+.123*(u-.5),.063+.26*v,h),2,12,.003,.006)
    strand(b,aged(iron,.741),line(12,t=>body(a,.094+.221*t,.004)),.0032,5)
    if(fine){
      for(let j=0;j<21;j++)g.pipe(pewter,body(a-.027,.109+j*.009,.004),body(a+.021,.109+j*.009,.0051),.0016,6)
      const [x,y,z]=body(a,.202,.004)
      g.pipe(brass,[x,y,z-.01],[x,y,z+.011],.009,8)
      tube(aged(brass,.811),[[x,y,z],[x+s*.016,y-.037,z-.022],[x+s*.015,y-.049,z-.007],[x,y-.007,z+.005]],.0027,.006)
    }
  }
  // Gusseted front pocket with a wet-edge line and a doubled canvas lip.
  const pocket:Pattern=(u,v,h)=>{
    const d=Math.abs(2*u-1)**3
    return [-.148+.19*u+.008*v,.083+v*.122+.006*Math.sin(u*8.31),.147+h+.026*Math.sin(v*1.632)*(1-d)+.003*Math.cos(7*u+v*3)]
  }
  covering(b,aged(oilcloth,1.119),pocket,fine?19:9,6,.001,.037)
  for(const u of [0,1])strand(b,hide,line(7,t=>pocket(u,t,.001)),.0033,6)
  strand(b,tarpaulin,line(17,t=>pocket(t,1,0)),.006,7)
  if(fine){
    const patch:Pattern=(u,v,h)=>pocket(.16+.28*u+.043*v,.082+.42*v-.038*u,h)
    covering(b,hide,patch,6,7,.0022)
    for(let j=0;j<7;j++){
      const v=(j+.63)/7
      for(const u of [.116,.88])g.pipe(thread,patch(u-.03,v-.053,.001),patch(u+.031,v+.041,.0027),.001,5)
    }
  }
  // Waterproof duplicate copy folded over the lip and scored by the
  // little ratchet on the sender's printer. The torn corner curls away.
  const docket:Pattern=(u,v,h)=>{
    const torn=v<.18?(.18-v)*.042*Math.sin(u*45.91):0
    return [-.069+.082*u+.012*v,.105+.119*v-.012*u+torn,.179+.01*(1-v)**3+.005*Math.sin(8*u)+h]
  }
  flap(b,aged(linen,.977),hide,docket,fine?21:9,5,.0027)
  if(fine){
    for(let j=0;j<6;j++){
      const v=.124+.054*j
      covering(b,aged(ink,1.118),(u,t,h)=>docket(.156+u*(j%3?.674:.407),v+.019*t,h),4,1,.00082)
    }
    stencil(b,ink,'617',.018,(x,y,h)=>docket(.457+x/.082,.564+y/.119,h))
    const welt:Pattern=(u,v,h)=>body(2.491+u*1.02,.108+.159*v+.047*u,h)
    covering(b,aged(oilcloth,.89),welt,8,6,.002)
  }
  const roof=rainFlap(b)
  // Single off-axis belt meets a sprung brass ring. A second tail slides
  // beneath it and folds back on itself, with four empty adjustment holes.
  const strap:Pattern=(u,v,h)=>roof(.682+.105*u+.099*v,.013+v*.592,h)
  covering(b,aged(leather,.82),strap,5,fine?22:12,.006,.003)
  web(b,hide,.094,.051,.007,[[.077,.147],[.122,.169],[.177,.19],[.212,.194],[.222,.182]])
  g.box(tarpaulin,[.093,.176,.186],[.081,.086,.036],.013)
  for(const x of [.065,.12])g.pipe(aged(brass,.732),[x,.184,.192],[x,.184,.209],.006,n)
  tube(aged(brass,.796),[[.088,.201,.207],[.063,.201,.207],[.063,.161,.207],[.124,.161,.207],[.124,.201,.207],[.09,.201,.207]],.0045,.009)
  g.pipe(brass,[.061,.184,.206],[.126,.184,.206],.004,n)
  g.beam(nickel,[.092,.203,.207],[.091,.18,.214],.004,.008)
  web(b,aged(leather,.739),.092,.034,.005,[[.186,.206],[.129,.215],[.087,.217],[.079,.21]])
  if(fine){
    for(const u of [.094,.904]){
      const t=aged(thread,.817)
      for(let j=0;j<34;j++){
        const v=(j+.113)*.0281
        g.pipe(t,strap(u,v,.0047),strap(u,v+.019,.0068),.001,5)
      }
    }
  }
  for(let i=0;i<4;i++){
    const c:V=[.092,.099+.016*i,.217-(i*.00092)]
    g.band(aged(brass,.727),c,-.003,.002,.0048,.0028,0,10,forward)
    g.pipe(coal,add(c,[0,0,-.005]),c,.0034,7)
  }
  // A leather grab handle is attached to two flat keepers, with a short
  // empty lead clipped to the right ring.
  for(const s of sides){
    const x=.147*s
    g.box(hide,[x,.406,-.012],[.058,.036,.084],.011)
    g.pipe(aged(brass,.74),[x,.426,-.051],[x,.426,.029],.008,n)
    if(fine)bolt(b,[x,.424,.011],.011,Y)
  }
  const handle=cubic([-.147,.423,-.009],[-.116,.544,-.014],[.101,.549,.006],[.146,.426,-.011],fine?29:11)
  strand(b,hide,handle,handle.map((_,j)=>.009+.011*Math.sin(j*Math.PI/(handle.length-1))),fine?11:7)
  if(fine){
    strand(b,aged(leather,1.133),handle.map(([x,y,z],j)=>[x,y,z+.009+.011*Math.sin(j*Math.PI/(handle.length-1))]),.0019,5)
    const lanyard=cubic([.15,.427,.004],[.195,.391,.037],[.222,.325,.059],[.211,.236,.055],18)
    strand(b,webbing,lanyard,.004,6)
    g.pipe(nickel,[.211,.231,.051],[.21,.262,.061],.007,8)
  }
}


// In the cold districts the bag is a carrier for a sealed core. A narrow
// battery on the outboard rail warms the lid seal. The drum opens to the
// left even with the inboard clamp still latched onto the vehicle.
function coldBox(b:Bench){
  const {g,n,fine}=b
  hooks(b,sea)
  const c:V=[-.033,.231,.006],steps=fine?44:22
  const p=(x:number,y:number,z:number):V=>add(c,[x,y,z])
  g.box(blueing,[.003,.248,-.12],[.371,.289,.058],.024)
  g.box(sea,[0,.103,-.108],[.253,.176,.065],.018)
  for(const s of sides){
    const x=.132*s
    g.box(aged(pewter,.83),[x,.207,-.148],[.032,.142,.017],.005)
    bolt(b,[x,.154,-.1565],.016,[0,0,-1])
  }
  // Spring terminals mate with the heated courier racks. The contact
  // block sits below the carrier's quick-release crossbar.
  g.box(iron,[-.013,.189,-.152],[.158,.119,.023],.011)
  g.box(gland,[-.013,.189,-.164],[.117,.087,.014],.006)
  for(let j=-1;j<=1;j++){
    g.box(blueing,[-.013+.033*j,.189,-.171],[.025,.068,.01],.004)
    g.pipe(brass,[-.013+.033*j,.167,-.177],[-.013+.033*j,.207,-.177],.0067,8)
  }
  for(const s of sides)bolt(b,[-.013+s*.067,.189,-.1635],.012,[0,0,-1])
  for(const s of sides){
    const x=s*.119
    g.box(gland,[x,.014,-.004],[.071,.028,.257],.009)
    g.loft(aged(iron,.811),[[.021,.132,.039,.008],[.057,.141,.041,.012],[.116,.118,.051,.017]], [x,0,-.003],upright)
    bolt(b,[x,.015,.1245],.014)
  }
  g.turn(sea,c,[[-.118,0],[-.118,.132],[-.089,.164],[-.047,.176],[.101,.176],[.112,.169],[.114,0]],steps,forward)
  g.turn(aged(frost,.811),c,[[-.072,.165],[-.044,.183],[.031,.185],[.058,.18],[.081,.171]],steps,forward)
  g.band(iron,c,.067,.098,.179,.168,.005,steps,forward)
  g.band(gland,c,.093,.121,.181,.169,.003,steps,forward)
  g.band(nickel,c,.113,.129,.177,.154,.004,steps,forward)
  g.turn(frost,c,[[.118,0],[.118,.167],[.134,.171],[.154,.149],[.16,.121],[.169,.119],[.174,.077],[.177,0]],steps,forward)
  g.band(aged(sea,.815),c,.153,.169,.137,.115,.003,steps,forward)
  // A dark rubber keeper supports the hinge pin. The split leaves on
  // the case alternate with those on the pressure cover.
  g.box(blueing,p(-.155,0,.096),[.069,.121,.112],.014)
  for(let i=-1;i<=1;i++){
    const u=i*.041
    g.pipe(i?nickel:iron,p(-.171,u-.019,.144),p(-.171,u+.019,.144),.02,n)
    if(i)g.box(aged(iron,.731),p(-.14,u,.142),[.079,.034,.046],.006)
    else g.box(aged(sea,.756),p(-.134,0,.165),[.089,.035,.023],.009)
  }
  g.pipe(brass,p(-.171,-.069,.144),p(-.171,.069,.144),.009,n)
  // Eccentric bar. A broad grip lets the latch be thrown with gloves.
  g.turn(blueing,c,[[.165,.019],[.17,.051],[.184,.053],[.192,.039],[.195,0]],n*2,forward)
  g.band(pewter,c,.19,.206,.032,0,.004,8,forward)
  bolt(b,p(0,0,.206),.027)
  for(const s of sides)g.beam(aged(nickel,.899),p(.023,s*.014,.181),p(.165,s*.011,.18),.021,.016,.004)
  g.box(sea,p(.163,0,.156),[.054,.062,.081],.009)
  g.pipe(iron,p(.182,-.039,.177),p(.182,.039,.177),.013,n)
  g.beam(aged(brass,.713),p(.177,.002,.181),p(.145,-.071,.199),.018,.023,.004)
  g.beam(gland,p(.15,-.061,.196),p(.113,-.116,.205),.026,.034,.006)
  for(let i=0;i<10;i++){
    const a=.166+i*tau/10
    const at=(r:number,z:number):V=>p(Math.sin(a)*r,Math.cos(a)*r,z)
    if(i%2===0)g.pipe(aged(iron,.854),at(.164,.123),at(.164,.146),.011,8)
    if(fine)bolt(b,at(.164,i%2?.138:.146),.011)
  }
  // Dovetail and drop-in heater pack, contact springs protected under
  // the lower boot. The orange flag is the mechanical charge indicator.
  g.box(aged(iron,.716),[.137,.197,-.031],[.101,.314,.185],.028)
  g.box(gland,[.174,.199,.011],[.084,.328,.179],.018)
  g.box(aged(sea,.799),[.178,.196,.011],[.09,.268,.186],.019)
  g.box(frost,[.177,.32,.012],[.089,.094,.161],.016)
  g.box(brass,[.178,.352,.028],[.043,.041,.069],.009)
  g.box(blueing,[.178,.33,.093],[.047,.047,.013],.004)
  g.box(b.m.signal,[.177,.333,.099],[.03,.009,.004])
  g.pipe(mill,[.176,.061,.076],[.174,.061,.117],.027,n)
  strand(b,cinch,cubic([.174,.061,.116],[.174,.035,.177],[.053,.088,.158],[.062,.122,.129],fine?21:9),.0073,7)
  // The integrated grab hoop arcs clear of the warming loop.
  for(const s of sides){
    const x=-.029+.123*s
    g.box(sea,[x,.35,-.027],[.063,.101,.121],.014)
    g.pipe(aged(iron,.849),[x,.367,-.083],[x,.367,.052],.021,n)
    bolt(b,[x,.367,.052],.019)
  }
  const handle=cubic([-.152,.373,-.029],[-.159,.573,-.029],[.076,.556,-.029],[.094,.368,-.029],fine?31:13)
  strand(b,aged(iron,.888),handle,.015,n)
  const grip=handle.slice(Math.floor(handle.length*.243),Math.ceil(handle.length*.74))
  strand(b,gland,grip,.023,fine?13:7)
  if(!fine)return
  for(let j=0;j<7;j++){
    const y=.118+.025*j
    g.box(aged(iron,.887),[.22,y,.012],[.013,.013,.126],.004)
    g.box(mill,[.179,y,.104],[.038,.009,.006])
  }
  g.box(aged(frost,.918),[.156,.215,-.14],[.052,.212,.034],.009)
  for(const j of [-1,0,1])bolt(b,[.156,.214+j*.082,-.157],.017,[0,0,-1])
  letters(b,'C4',p(-.044,.075,.175),.027,sea)
  for(let j=1;j+2<grip.length;j+=2){
    const p=grip[j],q=add(p,mul(unit(sub(grip[j+1],p)),.005))
    g.pipe(aged(gland,1.276),p,q,.02397,n)
  }
  for(const s of sides){
    const u=s*.119
    scuffs(b,[u-.024,.016,.1245],X,Z,.046,.004,11+s,aged(iron,.693),4)
  }
  // Lock index is engraved in a short arc on the lid.
  for(let i=0;i<8;i++){
    const t=2.587+.109*i
    const q=(r:number,d:number):V=>p(Math.sin(t)*r,Math.cos(t)*r,d)
    g.pipe(i===2?brass:ash,q(.091,.173),q(.108,.17),.0019,5)
  }
  scuffs(b,[.191,.224,.104],Y,Z,.053,.006,16,iron,4)
}


// Out on the haulways, correspondence rides in an open pack frame. There
// is space to unroll one map tube and withdraw the narrow pouch without
// detaching the heavier bundle behind it.
function trail(b:Bench){
  const {g,n,tube,fine}=b
  hooks(b,aged(scale,.813))
  for(const s of sides){
    const x=.164*s
    tube(aged(pewter,.751),[[x,.475,-.104],[x,.121,-.11],[x,.023,-.084],[x,.023,.135],[x,.178,.156]],.014,.036)
    g.box(aged(tar,.931),[x,.018,.036],[.055,.036,.206],.01)
    g.box(oxide,[x,.164,.15],[.046,.079,.045],.011)
    g.box(blueing,[x,.061,-.099],[.052,.074,.067],.014)
    if(fine){
      bolt(b,[x,.159,.1725],.022)
      bolt(b,[x,.057,-.1325],.018,[0,0,-1])
    }
  }
  g.pipe(iron,[-.171,.26,-.117],[.173,.26,-.117],.023,n)
  g.pipe(aged(hide,.823),[-.098,.26,-.117],[.107,.26,-.117],.028,n)
  for(const s of sides)g.pipe(aged(nickel,.758),[.078*s,.26,-.117],[.095*s,.26,-.117],.031,n)
  g.beam(mill,[-.144,.349,-.119],[.147,.351,-.119],.054,.069,.009)
  tube(iron,[[-.164,.432,-.104],[-.164,.534,-.092],[.163,.534,-.092],[.164,.434,-.104]],.013,.049)
  g.pipe(aged(hide,1.132),[-.093,.534,-.092],[.053,.534,-.092],.021,n)
  if(fine)for(let i=0;i<13;i++){
    const x=-.082+.0099*i
    g.pipe(aged(webbing,.804+.391*noise(i+54)),[x,.534,-.092],[x+.008,.534,-.092],.022,8)
  }
  // Tapered courier tube and sliding leather boot. A keeper prevents
  // the two halves of the paper roll opening into the sand.
  const tubeBase:V=[-.154,.033,.004]
  g.turn(aged(linenTape,.661),tubeBase,[[0,0],[0,.053],[.026,.061],[.213,.057],[.274,.06],[.29,.052],[.271,.046]],n*2,upright)
  g.band(aged(iron,.739),tubeBase,.018,.041,.064,.05,.003,n*2,upright)
  g.band(aged(hide,.897),tubeBase,.25,.288,.063,.051,.006,n*2,upright)
  g.pipe(aged(iron,.829),add(tubeBase,[0,.237,0]),add(tubeBase,[0,.46,0]),.049,n)
  g.band(webbing,tubeBase,.417,.444,.056,.037,.004,n,upright)
  g.band(aged(brass,.727),tubeBase,.439,.459,.054,.039,.003,n,upright)
  g.band(aged(linenTape,.853),tubeBase,.455,.481,.05,0,.004,n,upright)
  if(fine)for(let j=0;j<9;j++){
    const a=tau*j/9
    const p=(h:number)=>add(tubeBase,[.047*Math.sin(a),h,.047*Math.cos(a)])
    g.pipe(oxide,p(.46),p(.476),.006,6)
  }
  for(const y of [.178,.394]){
    g.band(aged(hide,.829),[-.154,y,.004],-.015,.016,y<.2?.062:.055,.046,.002,n*2,upright)
    g.box(aged(iron,.75),[-.159,y,-.076],[.04,.038,.079],.008)
    bolt(b,[-.179,y,-.08],.021,[-1,0,0])
    if(fine){
      const z=y<.2?.066:.058
      g.box(oxide,[-.154,y,z],[.035,.033,.013],.004)
      g.pipe(aged(brass,.815),[-.155,y,z],[-.155,y,z+.01],.009,6)
    }
  }
  const canvas=bag(b,linseed,[
    [.031,.075,.12,.016,.03],[.052,.104,.128,.019,.035],[.073,.129,.14,.024,.036],
    [.114,.134,.146,.021,.043],[.136,.112,.143,.016,.047],
    [.163,.117,.142,.015,.047],[.217,.132,.149,.016,.041],
    [.23,.122,.147,.018,.043],[.251,.118,.142,.018,.042],[.273,.124,.145,.016,.043],
    [.324,.123,.147,.012,.041],[.358,.113,.146,.009,.042],[.391,.087,.144,.011,.041],
    [.426,.072,.133,.005,.034],[.439,.059,.131,.008,.03],
  ],3.1,(a,y,j)=>{
    const tension=fold(y-.171+.12*Math.sin(a),.031)
    const high=fold(y-.356,.106)
    if(!j||j===14)return [0]
    return [.007*Math.cos(5*a-y*16)+.005*Math.sin(12*a+y*21)*high-.016*tension,.009*Math.cos(3*a+y*11)]
  },fine?52:24)
  // Frayed shoulder seam and stitched leather corner.
  const cheek:Pattern=(u,v,h)=>canvas(1.211+.879*u,.059+.32*v+.045*u,h)
  covering(b,aged(hide,.903),cheek,7,13,.0054,.007)
  if(fine){
    const hem=fitted(cheek,7,13)
    for(let j=0;j<23;j++){
      const t=(j+.173)/23
      g.pipe(thread,hem(.073,t,.004),hem(.06,t+.024,.006),.0012,5)
    }
    stencil(b,aged(buff,.681),'R5',.041,(x,y,h)=>cheek(.63+x/.13,.473+y/.337,.0054+h))
  }
  // The strike roll is cloth all the way through. Both open ends show
  // individually wound plies, held down by two different pieces of tape.
  const crest=cubic([-.105,.445,.005],[-.032,.417,.043],[.119,.472,.033],[.184,.453,.017],fine?19:9)
  strand(b,aged(grape,.831),crest,crest.map((_,i)=>.057+.005*Math.cos(i*2.123)),fine?23:11)
  if(fine)for(const s of sides){
    const end=s<0?crest[0]:crest.at(-1)!
    const turns=line(69,t=>{
      const a=t*tau*3,r=.051-.044*t
      return add(end,[s*.003,r*Math.sin(a),r*Math.cos(a)])
    })
    strand(b,aged(linenTape,.784),turns,.0036,6)
  }
  for(const [i,x] of [-.058,.137].entries()){
    const h=i?.454:.438
    web(b,i?hide:aged(linenTape,.779),x,i?.038:.025,.006,[
      [.284,.13],[.347,.135],[h-.03,.083],[h+.027,.087],[h+.06,.041],[h+.049,-.009],
      [h+.029,-.035],[.335,-.082],[.157,-.086],
    ])
    g.box(aged(iron,.721),[x,.351,.129],[.051,.042,.029],.006)
    g.pipe(aged(nickel,.836),[x-.027,.355,.144],[x+.027,.355,.144],.006,8)
  }
  // Small exposed pouch for gate slips. The stiff outer envelope sticks
  // up behind the rolled cover, with a separate seal and an index tab.
  const pocket=bag(b,aged(grape,.83),[
    [.078,.027,.103,.136,.016],[.113,.046,.138,.146,.013],
    [.153,.056,.137,.15,.018],[.214,.058,.147,.145,.013],
    [.254,.056,.143,.141,.018],[.289,.047,.13,.144,.021],
  ],5.9,(a,y,j)=>j===0||j===5?[0]:[.002*Math.sin(8*a+11*y)+.003*Math.cos(5*a-y*48)],fine?36:20)
  const seam:Pattern=(u,v,h)=>pocket((u-.5)*tau,.227+v*.035+.008*Math.sin(7*u),h)
  covering(b,aged(tar,.819),seam,fine?40:23,2,.0038,.004)
  const envelope:Pattern=(u,v,h)=>[-.081+.167*u-.019*v,.266+.127*v+.031*u,.165-.009*v+.009*Math.sin(6*u+1.9)*v+h]
  flap(b,aged(linen,.775),hide,envelope,fine?13:5,4,.005)
  const sheet=fitted(envelope,fine?13:5,4)
  covering(b,aged(oxide,.937),(u,v,h)=>sheet(.714+.214*u,.611+v*.321,h),3,3,.0014)
  if(fine){
    for(let i=0;i<4;i++)covering(b,ink,(u,v,h)=>sheet(.091+u*(i%2?.317:.511),.418+i*.111+.025*v,h),7,1,.0009)
    const tag:Pattern=(u,v,h)=>sheet(.753+.132*u,.69+.171*v,.0014+h)
    stencil(b,aged(linen,.862),'7',.019,(x,y,h)=>tag(.5+x/.023,.5+y/.021,h))
  }
  // A knotted tie and a roller clasp secure the long diagonal. The two
  // halves terminate at different welded tabs on the exterior frame.
  for(const s of sides){
    const arc=cubic([.16*s,.163,.151],[.122*s,.169,.223],[.074*s,.123+.057*s,.233],[.037,.188,.213],fine?17:8)
    strand(b,aged(leather,.861),arc,.0079,7)
    if(fine)strand(b,aged(linen,.714),arc.map(([x,y,z])=>[x,y+.004,z+.005]),.0015,5)
  }
  g.box(aged(iron,.741),[.032,.181,.21],[.081,.052,.028],.007)
  g.pipe(nickel,[.003,.186,.224],[.061,.186,.224],.0066,n)
  for(const x of [.01,.058])bolt(b,[x,.168,.224],.011)
  if(fine){
    strand(b,webbing,cubic([.039,.186,.218],[.097,.142,.229],[.033,.107,.225],[.076,.07,.204],14),.004,6)
    g.pipe(aged(pewter,.769),[.073,.074,.208],[.096,.066,.196],.006,9)
  }
}
