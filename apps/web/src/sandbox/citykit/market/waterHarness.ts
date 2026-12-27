import { type V, X, Z, tau } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { type Bench, sides, upright, coal, steel, web } from './craft.ts'
import { aged, blueing, bolt, brass, buff, iron, label, nickel, plate, scuffs } from './fabrication.ts'
import { linen, oxide, pewter, power, runoff, scale, tar, webbing } from './salvage.ts'
import { letters } from './signs.ts'
import { exchangeBottle } from './service.ts'
import { cubic, strand } from './tailor.ts'
import { bag, covering, fitted, line, stencil } from './weave.ts'

const forest=metal.enamel(0x344c44), oak=metal.grit(0x63432e), hide=metal.grit(0x4c362a)
const chalk=metal.ceramic(0xa1aaa9), blue=metal.enamel(0x304e5f), red=metal.enamel(0x9c4935)
const cotton=metal.grit(0x736249),slate=metal.grit(0x42423a),brick=metal.grit(0x6c392b)
const seat:V=[0,.042,0]

// The same two-litre returnable bottle fitted beneath the exchange tap,
// now closed and held by two over-centre bands on a tubular pack frame.
function carrier(b:Bench){
  const {g,n,fine,tube}=b
  g.band(coal,seat,-.042,-.024,.113,0,.004,n*2,upright)
  g.band(forest,seat,-.027,0,.122,0,.005,n*2,upright)
  g.band(aged(brass,.749),seat,-.004,.029,.114,.092,.004,n*2,upright)
  exchangeBottle(b,seat,true)
  purifier(b)
  g.box(aged(oak,.773),[0,.246,-.11],[.162,.431,.044],.011)
  for(const s of sides){
    const x=s*.088
    tube(aged(iron,.782),[[x,.027,-.066],[x,.138,-.121],[x,.452,-.121],[x,.473,-.046]],.012,.04)
    g.box(forest,[x,.412,-.103],[.037,.129,.059],.009)
    g.pipe(aged(brass,.811),[x,.431,-.127],[x,.431,-.057],.016,n)
    bolt(b,[x,.431,-.057],.016)
    g.pipe(iron,[s*.105,.036,.008],[s*.105,.286,.008],.01,n)
    for(const y of [.092,.261]){
      g.box(aged(hide,.807),[s*.096,y,-.037],[.042,.059,.121],.009)
      bolt(b,[.117*s,y,-.036],.018,[s,0,0])
    }
  }
  for(const y of [.092,.261]){
    g.band(aged(oak,.956),[0,y,0],-.017,.017,.108,.091,.003,n*2,upright)
    g.box(aged(iron,.824),[0,y,.107],[.062,.046,.012],.004)
    g.box(forest,[0,y,.114],[.043,.029,.006],.002)
    g.pipe(brass,[-.03,y,.119],[.031,y,.119],.007,n)
    bolt(b,[.024,y,.124],.01)
  }
  tube(nickel,[[-.088,.453,-.05],[-.088,.533,-.05],[.088,.533,-.05],[.088,.449,-.05]],.011,.031)
  g.pipe(hide,[-.051,.533,-.05],[.051,.533,-.05],.018,n)
  g.box(blueing,[0,.426,-.078],[.15,.059,.026],.005)
  label(b,[0,.426,-.065],.117,.037,'H2O',buff,tar,true)
  if(fine)for(const s of sides){
    const x=s*.14
    strand(b,aged(webbing,1.218),cubic([s*.084,.417,-.101],[x,.31,-.175],[x,.187,-.143],[s*.092,.071,-.074],17),.012,7)
  }
}

// Vacuum bottle with a heated foot and a twist-release upper lock.
// The carry loop bridges the centre of mass. The side guard protects
// the open lever from being pressed when the bottle is put on a shelf.
function vacuum(b:Bench){
  const {g,n,m,fine,tube}=b
  thermalCollar(b)
  g.box(coal,[0,.01,-.006],[.279,.02,.218],.008)
  g.box(blueing,[0,.03,-.004],[.319,.024,.25],.009)
  g.loft(chalk,[[0,.107,.128,.036],[.021,.119,.143,.041],[.234,.118,.144,.041],[.277,.107,.131,.037],[.31,.082,.086,.029]],seat,upright)
  g.loft(blue,[[.03,.124,.148,.042],[.051,.126,.15,.044],[.084,.12,.147,.043]],seat,upright)
  g.band(blueing,seat,.293,.326,.083,0,.005,n*2,upright)
  g.band(steel,seat,.317,.349,.069,0,.005,n*2,upright)
  g.turn(blue,seat,[[.339,.068],[.344,.073],[.382,.073],[.391,.061],[.399,.048],[.399,0]],n*2,upright)
  for(let j=0;j<10;j++){
    const a=tau*j/10
    g.pipe(aged(blue,1.219),[.071*Math.sin(a),.392,.071*Math.cos(a)],[.071*Math.sin(a),.42,.071*Math.cos(a)],.006,n)
  }
  g.box(blueing,[0,.436,.017],[.072,.033,.071],.007)
  g.box(red,[0,.448,.028],[.043,.016,.053],.005)
  for(const s of sides){
    const x=.14*s
    g.box(blue,[x,.196,0],[.026,.231,.127],.01)
    g.pipe(blueing,[x,.282,.004],[x+.034*s,.282,.004],.039,n)
    g.pipe(nickel,[x+.026*s,.282,.004],[x+.042*s,.282,.004],.021,n)
    bolt(b,[x+.042*s,.282,.004],.023,[s,0,0])
    g.box(blue,[x*.503,.192,.118],[.054,.208,.019],.007)
    bolt(b,[x*.503,.277,.1275],.014)
    bolt(b,[x*.503,.115,.1275],.014)
  }
  tube(steel,[[-.167,.283,.005],[-.167,.392,-.031],[-.078,.533,-.036],[.078,.533,-.036],[.167,.392,-.031],[.167,.283,.005]],.011,.034)
  g.pipe(coal,[-.061,.533,-.036],[.061,.533,-.036],.019,n)
  plate(b,[.006,.225,.128],.167,.093,.031,blueing,.014)
  g.box(m.glass,[-.016,.225,.144],[.094,.051,.009],.003)
  letters(b,'06C',[-.016,.226,.149],.026,m.signal)
  g.pipe(red,[.057,.225,.142],[.057,.225,.155],.014,n)
  g.box(blueing,[0,.138,.121],[.057,.071,.011],.003)
  for(let i=0;i<5;i++)g.box(i<4?m.signal:pewter,[0,.119+i*.01,.127],[.029,.004,.004])
  if(fine)scuffs(b,[-.112,.031,.121],X,Z,.218,.003,8,nickel,11)
}

function reservoir(b:Bench){
  const {g,n,fine,tube}=b
  g.box(aged(oxide,.757),[0,.015,0],[.312,.03,.151],.009)
  g.box(hide,[0,.033,0],[.364,.018,.165],.006)
  // Dust-proof hydration bladder. Its load is taken by two looped
  // stirrups, leaving the woven bag free to bulge as the level rises.
  const pouch=bag(b,cotton,[[.042,.061,.149],[.067,.092,.175],[.133,.111,.186],[.198,.106,.18],
    [.259,.096,.162],[.303,.069,.131],[.325,.038,.088],[.342,.023,.071]],3.17,
    (a,h,i)=>[.005*Math.cos(a*15+i*.53)+.004*Math.sin(a*6-i),i?.005*Math.cos(8*a+i):0],fine?82:36)
  for(const y of [.073,.295])strand(b,aged(hide,.836),line(fine?88:40,t=>pouch(t*tau,y,.002)),.007,6,false)
  for(const s of sides){
    const x=.119*s
    web(b,slate,x,.038,.009,[[.038,.065],[.101,.105],[.179,.104],[.257,.079],[.316,.022],
      [.316,-.024],[.23,-.093],[.161,-.104],[.073,-.094],[.032,-.046]])
    g.box(aged(hide,.839),[x,.183,.108],[.067,.108,.019],.005)
    g.box(aged(brass,.764),[x,.195,.119],[.061,.056,.011],.003)
    g.box(tar,[x,.194,.125],[.043,.041,.006],.002)
    g.pipe(pewter,[x-.031,.193,.132],[x+.031,.193,.132],.005,n)
    bolt(b,[x,.15,.1175],.011)
    g.pipe(aged(iron,.779),[x,.297,-.032],[x,.296,.035],.018,n)
    bolt(b,[x,.296,.035],.016)
  }
  const patch=fitted((u,v,h)=>pouch((u-.5)*1.207,.115+v*.119,h),16,5)
  covering(b,aged(slate,.768),patch,16,5,.005,.003)
  stencil(b,linen,'03 L',.023,(x,y,h)=>patch(.5+x*6,.5+y*8,.005+h))
  const valve:V=[-.031,.317,-.002]
  g.band(aged(oxide,.778),valve,-.005,.031,.047,0,.005,n,upright)
  g.band(aged(red,.763),valve,.025,.055,.039,0,.005,n,upright)
  g.band(aged(iron,.764),valve,.05,.076,.018,0,.002,n,upright)
  strand(b,power,cubic([-.031,.383,-.003],[-.033,.534,-.006],[.203,.452,.041],[.181,.247,.069],fine?24:11),.009,7)
  g.pipe(nickel,[.181,.262,.069],[.18,.189,.073],.013,n)
  g.pipe(brick,[.18,.213,.073],[.18,.174,.073],.012,n)
  tube(iron,[[-.122,.295,-.019],[-.122,.382,-.103],[.121,.382,-.103],[.121,.295,-.019]],.01,.019)
  g.pipe(aged(hide,1.15),[-.083,.382,-.103],[.079,.382,-.103],.016,n)
  // Sun-bleached lashings follow the bladder bulge. Each diagonal is
  // seized to the upper and lower welt, away from the printed volume.
  for(const s of sides){
    for(let j=0;j<5;j++)for(const turn of sides){
      const a=.874+j*.306
      strand(b,j%2?aged(webbing,.779):hide,line(fine?18:8,t=>{
        const shift=turn>0?1-t:t
        return pouch(s*(a+.306*shift),.073+.222*t,.0035+.0015*turn)
      }),.0035,6)
    }
    const x=.119*s
    for(const y of [.073,.295])g.box(aged(hide,.758),[x,y,y<.1?.091:.043],[.044,.025,.023],.004)
    if(fine){
      for(let j=0;j<8;j++)g.box(aged(linen,.756),[x+s*.024,.147+.01*j,.118],[.004,.006,.002])
      bolt(b,[x,.232,.1175],.008)
    }
  }
  if(fine){
    const mend=fitted((u,v,h)=>pouch(-1.852+.626*u,.108+.089*v+.008*u,h),7,5)
    covering(b,aged(oxide,.92),mend,7,5,.006,.003)
    for(const v of [.088,.922])for(let i=0;i<6;i++){
      const t=.073+i*.151
      g.pipe(linen,mend(t,v-.021,.0054),mend(t+.088,v+.027,.007),.0015,5)
    }
  }
  for(const v of [.046,.945]){
    strand(b,aged(linen,.823),line(18,t=>patch(t,v,.005)),.0024,5)
    if(fine)for(let j=0;j<12;j++){
      const u=.051+j*.077
      g.pipe(aged(linen,1.173),patch(u,v+.044,.004),patch(u+.042,v+.044,.006),.0013,5)
    }
  }
  // Ceramic strainer under a field-replaceable dust cover, with a
  // cable tether to the seam and ribbed compression fittings at both ends.
  const strainer:V=[-.123,0,.042]
  g.band(blueing,strainer,.287,.334,.044,0,.003,n,upright)
  g.band(aged(brass,.824),strainer,.332,.348,.039,0,.003,n,upright)
  g.band(aged(hide,.823),strainer,.343,.361,.036,0,.004,n,upright)
  g.band(iron,strainer,.357,.364,.028,.021,.001,n,upright)
  g.band(aged(red,.746),strainer,.36,.367,.018,0,.002,n,upright)
  strand(b,aged(oxide,.698),cubic([-.151,.344,.041],[-.222,.309,.02],[-.197,.221,.046],[-.15,.205,.064],fine?15:9),.004,6)
  for(const h of [.346,.36])g.band(aged(pewter,1.121),valve,h-.32,h-.316,.04,.036,0,n,upright)
  g.band(aged(brass,.755),valve,.061,.082,.022,0,.003,6,upright)
  g.band(blueing,valve,.078,.102,.013,0,.002,n,upright)
  for(let j=0;j<4;j++)g.band(aged(steel,.817),valve,.08+.006*j,.083+.006*j,.015,.01,0,10,upright)
  g.box(blueing,[.169,.219,.065],[.052,.044,.055],.009)
  g.pipe(aged(brass,.781),[.18,.216,.072],[.181,.26,.069],.019,n)
  bolt(b,[.169,.219,.0925],.014)
  if(fine){
    for(let i=-5;i<=5;i++)g.band(aged(hide,.787),[0,.382,-.103],i*.013-.002,i*.013+.002,.0178,.015,0,10)
    for(let i=0;i<8;i++){
      const a=tau*i/8
      const p=(h:number):V=>[-.123+.036*Math.sin(a),h,.042+.036*Math.cos(a)]
      g.pipe(aged(iron,.918),p(.344),p(.357),.003,6)
    }
  }
}

// Clip-on pump and packed charcoal cartridge. Both couplings park on
// the carrier, leaving the centre of the bottle and its cap removable.
function purifier(b:Bench){
  const {g,n,fine,m,tube}=b
  const c:V=[-.153,0,.007]
  g.box(forest,[-.11,.033,.004],[.158,.031,.099],.007)
  g.turn(aged(brass,.759),c,[[.039,0],[.039,.029],[.048,.041],[.097,.041],
    [.108,.033],[.238,.033],[.256,.045],[.285,.045],[.298,.037],[.298,0]],n,upright)
  g.band(aged(iron,.84),c,.101,.248,.037,.03,.002,n,upright)
  g.band(blueing,c,.286,.315,.042,0,.004,n,upright)
  g.band(nickel,c,.31,.379,.014,0,.002,n,upright)
  g.band(aged(hide,.85),c,.367,.39,.041,0,.006,n,upright)
  g.band(aged(red,.813),c,.388,.392,.029,0,.001,n,upright)
  for(const h of [.085,.265]){
    g.band(aged(forest,.832),c,h-.014,h+.014,.05,.036,.003,n,upright)
    g.box(iron,[-.14,h,-.041],[.108,.039,.041],.006)
    bolt(b,[-.194,h,-.041],.018,[-1,0,0])
    g.box(aged(iron,.664),[-.153,h,.055],[.031,.021,.012],.002)
    bolt(b,[-.153,h,.061],.011)
  }
  // A narrow inspection window in the replaceable filter jacket.
  plate(b,[-.153,.18,.043],.049,.131,.012,forest,.006)
  g.box(m.glass,[-.153,.18,.049],[.026,.105,.006],.002)
  g.box(m.signal,[-.153,.167,.052],[.008,.067,.003])
  for(let j=0;j<7;j++){
    const a=-.643-.36*j
    g.pipe(aged(steel,.745),[-.153+.037*Math.sin(a),.11,.007+.037*Math.cos(a)],
      [-.153+.037*Math.sin(a),.243,.007+.037*Math.cos(a)],.0035,6)
  }
  tube(aged(brass,.829),[[-.152,.304,-.015],[-.152,.305,-.075],[-.087,.305,-.076],[-.087,.33,-.088]],.009,.016)
  strand(b,power,cubic([-.151,.069,.028],[-.18,.062,.173],[-.066,.335,.132],[-.106,.315,.005],fine?23:11),.008,7)
  g.band(iron,[-.106,.281,.008],0,.044,.018,0,.003,8,upright)
  g.band(aged(red,.902),[-.106,.319,.008],0,.015,.019,0,.003,n,upright)
  // The opposite side is a quick-release latch supported by the two
  // leather straps. The ring takes a finger, even with the lever closed.
  g.box(forest,[.12,.189,-.017],[.035,.257,.051],.009)
  g.pipe(brass,[.12,.261,-.028],[.146,.261,-.028],.024,n)
  g.beam(iron,[.144,.261,-.028],[.165,.147,-.029],.022,.034,.005)
  g.band(aged(brass,.863),[.164,.123,-.028],-.008,.008,.035,.025,.002,n)
  bolt(b,[.146,.261,-.028],.021,X)
  for(const h of [.092,.261]){
    g.box(aged(brass,.737),[0,h,.119],[.042,.034,.009],.003)
    g.box(aged(forest,.793),[0,h,.123],[.024,.022,.006],.002)
    g.beam(aged(nickel,.906),[-.02,h,.124],[.001,h-.023,.132],.007,.008)
  }
  if(!fine)return
  for(let j=-4;j<=4;j++)g.band(aged(oak,1.19),[0,.533,-.05],j*.01-.002,j*.01+.002,.0194,.017,0,10)
  for(let j=0;j<6;j++)g.box(aged(chalk,.872),[-.145,.139+j*.016,.052],[j%2?.007:.013,.002,.0027])
  for(const s of sides){
    g.box(aged(hide,.747),[s*.058,.247,-.135],[.028,.387,.012],.004)
    for(const y of [.081,.383])bolt(b,[s*.058,y,-.141],.015,[0,0,-1])
    scuffs(b,[s*.058,.426,-.141],[0,-1,0],[0,0,-1],.32,.006,77+s,scale,11)
  }
  scuffs(b,[-.164,.271,.061],X,Z,.022,.0016,69,brass,7)
  runoff(b,[.002,.127,-.132],[0,0,-1],.07,.041,oxide,42,9)
}

// On the field dewar the red button unlocks a hinged dust cap. Cold
// fingers can operate its long thumb blade without opening the bail.
function thermalCollar(b:Bench){
  const {g,n,m,fine,tube}=b
  const hinge:V=[0,.444,.035]
  g.pipe(nickel,[-.054,.444,.035],[.054,.444,.035],.012,n)
  for(const s of sides){
    g.box(aged(blue,.81),[s*.042,.435,.034],[.018,.034,.038],.005)
    bolt(b,[s*.054,.444,.035],.015,[s,0,0])
  }
  g.band(red,hinge,-.029,.029,.016,0,.003,n)
  g.beam(red,[0,.451,.042],[0,.417,.105],.012,.049,.004)
  g.box(aged(steel,.74),[0,.411,.1],[.057,.018,.023],.004)
  g.band(aged(iron,.7),seat,.328,.342,.079,.068,.002,n*2,upright)
  g.band(m.accent,seat,.31,.315,.084,.079,0,n*2,upright)
  g.box(aged(blue,.855),[0,.313,.103],[.153,.046,.024],.006)
  label(b,[0,.313,.115],.106,.027,'SEAL',aged(chalk,.9),blueing,true)
  // The heater plugs into the heel. Two separate returns disappear
  // into the back of the thermostat, behind the pivot on the right.
  plate(b,[0,.077,-.123],.198,.078,.039,aged(blue,.81),.013)
  for(const s of sides){
    const x=s*.117
    g.box(aged(blue,.721),[x,.167,-.097],[.043,.211,.048],.011)
    g.pipe(steel,[x,.076,-.122],[x,.258,-.122],.011,n)
    for(const y of [.094,.241]){
      g.box(aged(m.frame,.721),[x,y,-.118],[.044,.029,.051],.004)
      bolt(b,[x,y,-.1435],.015,[0,0,-1])
    }
    g.box(aged(m.frame,.692),[s*.153,.181,.002],[.014,.171,.136],.006)
    for(let j=0;j<6;j++)g.box(aged(steel,.871),[s*.163,.127+j*.021,.002],[.021,.009,.115],.002)
    g.band(m.accent,[s*.163,.282,.004],-.009,.01,.042,.035,.002,n)
    g.box(blue,[s*.116,.097,.089],[.029,.083,.047],.005)
    g.box(aged(steel,.74),[s*.119,.093,.114],[.021,.045,.009],.003)
    bolt(b,[s*.119,.106,.1185],.011)
    tube(blueing,[[s*.104,.043,.075],[s*.104,.061,.128],[s*.104,.188,.128],[s*.092,.193,.113]],.007,.014)
  }
  g.box(aged(blue,.87),[0,.203,-.118],[.146,.153,.022],.006)
  for(let j=0;j<7;j++)g.box(aged(steel,.877),[0,.145+j*.019,-.13],[.13,.008,.012],.002)
  if(!fine)return
  for(let j=-4;j<=4;j++)g.band(aged(coal,1.447),[0,.533,-.036],j*.012-.002,j*.012+.002,.0205,.018,0,12)
  for(const s of sides){
    scuffs(b,[s*.16,.26,-.034],Z,[s,0,0],.07,.003,18+s,nickel,8)
    g.box(aged(m.accent,.688),[s*.165,.118,.001],[.024,.006,.097],.002)
  }
  scuffs(b,[-.121,.029,.121],X,Z,.244,.001,37,steel,17)
  runoff(b,[-.069,.186,.1275],Z,.036,.068,aged(blue,.71),87,9)
  scuffs(b,[-.062,.263,.1435],X,Z,.129,.005,17,nickel,13)
  runoff(b,[0,.189,.1185],Z,.054,.06,aged(blue,.78),63,8)
}

export function flaskRig(b:Bench){
  if(b.theme==='alpine')carrier(b)
  else if(b.theme==='ice')vacuum(b)
  else reservoir(b)
}
