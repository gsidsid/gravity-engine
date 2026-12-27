import { type V, type Axes, X, Y, Z, tau } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { type Bench, sides, upright, coal, steel, web } from './craft.ts'
import { aged, ash, blueing, bolt, brass, iron, label, nickel, plate, scuffs } from './fabrication.ts'
import { linen, mill, oxide, pewter, power, runoff, scale, tar } from './salvage.ts'
import { letters } from './signs.ts'
import { cubic, strand } from './tailor.ts'
import { powerCell } from './carousel.ts'
import { dial } from './service.ts'
import { stencil } from './weave.ts'
import { jack } from './radio.ts'

const spruce=metal.enamel(0x364b42), oxideRed=metal.enamel(0x843822), sienna=metal.grit(0x75472f)
const shell=metal.ceramic(0xa0aaa7), navy=metal.enamel(0x29455a), rubber=metal.elastic(0x242424)
const copper=metal.turned(0x956042), positive=metal.cord(0x793829), china=metal.ceramic(0x9f906d)
const shield=metal.grit(0x473d32), bronze=metal.satin(0x886445), flint=metal.enamel(0x49494a)

const dock:V=[0,.117,.032]

// The station swap pack is also used at the exchange counter. Separate
// post clamps and a shunt allow a bench test before the sleeve is slid off.
function tester(b:Bench){
  const {g,n,m,fine}=b
  powerCell(b,dock)
  testTerminals(b)
  for(const s of sides){
    g.box(coal,[s*.132,.011,-.001],[.077,.022,.264],.007)
    g.box(iron,[s*.114,.104,.009],[.039,.047,.241],.007)
  }
  g.box(blueing,[0,.049,-.007],[.387,.066,.302],.012)
  g.box(aged(spruce,.783),[0,.078,-.005],[.38,.046,.317],.007)
  g.box(coal,[0,.104,.029],[.238,.026,.211],.006)
  g.box(aged(iron,.793),[0,.238,-.109],[.32,.322,.091],.014)
  for(const s of sides){
    const x=s*.143,wire=s<0?positive:power
    g.box(spruce,[x,.232,-.046],[.067,.291,.189],.015)
    g.box(mill,[x,.232,.049],[.056,.227,.015],.006)
    g.pipe(nickel,[x,.139,.059],[x,.297,.059],.012,n)
    for(const h of [.144,.301]){
      g.box(aged(iron,.72),[x,h,.066],[.039,.038,.048],.007)
      bolt(b,[x,h,.09],.016)
    }
    for(let j=0;j<8;j++){
      const h=.153+j*.025
      g.box(aged(tar,.821),[s*.177,h,-.05],[.007,.012,.121],.002)
      if(fine)g.box(aged(nickel,.796),[s*.181,h+.006,-.047],[.007,.005,.109],.001)
    }
    // The detachable insulated lead exits the contactor at the back.
    const pin:V=[s*.048,.531,-.018]
    g.band(aged(iron,.911),pin,-.003,.019,.019,0,.002,8,upright)
    g.band(s<0?oxideRed:rubber,pin,.012,.035,.017,0,.003,n,upright)
    g.band(blueing,[s*.132,.373,-.098],-.013,.043,.027,0,.004,n,upright)
    g.band(aged(brass,.924),[s*.132,.409,-.098],0,.018,.019,0,.001,6,upright)
    // Swept strain reliefs share the lead's cross section at the wire.
    const lead=cubic([s*.132,.42,-.098],[s*.209,.598,-.089],[s*.067,.643,-.063],[pin[0],.555,-.019],fine?22:11)
    const radii=lead.map((_,i)=>[.014,.013,.011][Math.min(i,lead.length-1-i)]??.009)
    strand(b,wire,lead,radii,fine?9:6)
  }
  plate(b,[0,.061,.144],.337,.079,.021,aged(iron,.931),.015)
  dial(b,[-.105,.061,.153],.032)
  label(b,[.019,.061,.1545],.122,.041,'DC 6',linen,tar,true)
  g.box(tar,[.119,.06,.156],[.047,.047,.009],.003)
  g.box(m.signal,[.119,.071,.161],[.029,.006,.004])
  g.box(oxideRed,[.119,.05,.163],[.018,.019,.014],.002)
  if(fine){
    for(let k=0;k<7;k++)g.box(blueing,[0,.181+k*.026,-.156],[.249,.011,.015],.003)
    scuffs(b,[-.131,.09,.1545],X,Z,.244,.002,102,steel,11)
  }
}

// An insulated induction flask seats on the circular docking contact.
// The bayonet ring locks into the heating jacket below the removable cell.
function induction(b:Bench){
  const {g,n,m,fine,tube}=b
  const c:V=[0,0,.017]
  inductionHead(b,c)
  g.band(coal,c,0,.025,.149,0,.005,n*2,upright)
  g.turn(navy,c,[[.016,0],[.016,.147],[.022,.158],[.063,.158],[.083,.143],[.105,.131],[.121,.132],[.121,0]],n*2,upright)
  g.band(pewter,c,.046,.058,.16,.151,.002,n*2,upright)
  g.band(blueing,c,.091,.117,.144,0,.004,n*2,upright)
  g.turn(shell,c,[[.117,0],[.117,.126],[.131,.137],[.316,.137],[.353,.121],[.397,.119],[.407,.111],[.407,0]],n*2,upright)
  g.band(navy,c,.277,.322,.143,.128,.005,n*2,upright)
  g.band(coal,c,.391,.416,.119,.086,.003,n*2,upright)
  g.turn(steel,c,[[.4,.111],[.428,.114],[.477,.098],[.492,.086],[.492,0]],n*2,upright)
  g.turn(navy,c,[[.453,.103],[.474,.108],[.492,.089],[.516,.087],[.52,.081],[.52,0]],n*2,upright)
  for(let j=0;j<10;j++){
    const a=tau*(j+.5)/10,x=Math.sin(a),z=Math.cos(a)
    g.box(aged(blueing,.933),[x*.132,.202,c[2]+z*.132],[.034,.14,.021],.005,[[z,0,-x],Y,[x,0,z]])
    if(fine)g.box(aged(shell,.864),[x*.143,.214,c[2]+z*.143],[.027,.107,.011],.003,[[z,0,-x],Y,[x,0,z]])
  }
  for(const s of sides){
    g.box(navy,[s*.138,.291,.012],[.046,.117,.093],.013)
    g.pipe(iron,[s*.116,.303,.016],[s*.171,.303,.016],.031,n)
    g.pipe(steel,[s*.166,.303,.016],[s*.18,.303,.016],.022,n)
    bolt(b,[s*.18,.303,.016],.019,[s,0,0])
    g.box(aged(blueing,.787),[s*.069,.522,.013],[.049,.063,.058],.008)
    g.pipe(pewter,[s*.069,.537,-.034],[s*.069,.537,.057],.014,n)
    bolt(b,[s*.069,.537,.057],.018)
    tube(steel,[[s*.161,.303,.021],[s*.191,.196,-.024],[s*.146,.064,-.044],[s*.108,.064,-.046]],.011,.027)
  }
  tube(navy,[[-.069,.534,.012],[-.069,.62,.012],[.069,.62,.012],[.069,.534,.012]],.012,.024)
  g.pipe(coal,[-.043,.62,.012],[.043,.62,.012],.019,n)
  plate(b,[0,.308,.144],.16,.128,.043,navy,.024)
  plate(b,[0,.319,.163],.136,.076,.014,m.glass,.014)
  letters(b,'3C',[-.024,.319,.171],.036,m.signal)
  for(let j=0;j<4;j++)g.box(j===3?m.glow:m.signal,[.017+j*.011,.318,.17],[.007,.034-j*.004,.003])
  g.box(steel,[0,.266,.166],[.098,.013,.01],.003)
  if(fine){
    for(const s of sides)bolt(b,[s*.064,.265,.1655],.009)
    scuffs(b,[-.051,.361,.1655],X,Z,.11,.004,122,pewter,8)
  }
}

// A serviceable bus bar pack. The outer members carry the lifting load,
// leaving the series jumpers and the porcelain boots clear of the handle.
function radiator(b:Bench){
  const {g,n,fine}=b
  for(const s of sides){
    const x=s*.179
    g.box(rubber,[x,.015,-.004],[.051,.03,.292],.007)
    g.box(aged(oxide,.771),[x,.079,.008],[.052,.108,.302],.011)
    g.pipe(aged(iron,.674),[x,.048,-.122],[x,.427,-.122],.014,n)
    g.pipe(aged(iron,.674),[x,.048,.111],[x,.427,.111],.014,n)
    g.box(aged(oxide,.917),[x,.423,-.006],[.053,.045,.28],.008)
    for(const z of [-.122,.111]){
      g.band(copper,[x,.439,z],0,.021,.019,0,.001,6,upright)
      bolt(b,[x,.46,z],.017,Y)
    }
    // Porcelain bushing sits inside a captive shoe on the carrier.
    g.box(aged(scale,.813),[x,.457,-.009],[.048,.067,.087],.006)
    g.pipe(aged(nickel,.867),[x,.471,-.052],[x,.471,.042],.021,n)
    bolt(b,[x,.471,.042],.019)
    for(let i=0;i<8;i++)g.box(aged(pewter,.681+i*.031),[s*.162,.156+i*.031,-.006],[.049,.011,.212],.003)
  }
  g.box(blueing,[0,.077,.006],[.373,.081,.271],.014)
  g.box(iron,[0,.103,.009],[.352,.028,.244],.004)
  fanGuards(b)
  const posts=[-.117,-.039,.039,.117]
  for(const [j,x] of posts.entries()){
    const skin=[sienna,aged(mill,1.119),aged(sienna,.772),shield][j]
    g.box(skin,[x,.256,-.004],[.076,.278,.207],.008)
    g.box(coal,[x,.39,-.004],[.077,.044,.214],.004)
    g.box(aged(skin,.673),[x,.279,.1],[.056,.132,.011],.003)
    label(b,[x,.282,.1055],.041,.046,'0'+(j+1),aged(linen,.933),tar)
    for(const s of sides){
      const z=s*.061
      g.band(china,[x,.404,z],0,.032,.024,0,.004,n,upright)
      g.band(bronze,[x,.433,z],0,.022,.014,0,.001,6,upright)
      bolt(b,[x,.455,z],.011,Y)
    }
    if(j<3)g.box(copper,[x+.039,.443,j===1?-.061:.061],[.109,.009,.029],.003)
    if(fine)for(let i=0;i<5;i++)g.box(aged(skin,.551),[x,.162+i*.009,-.107],[.038,.003,.003])
  }
  for(const s of sides){
    g.box(flint,[0,.187,s*.113],[.387,.034,.024],.006)
    g.box(aged(oxide,.891),[0,.377,s*.113],[.376,.028,.024],.004)
    bolt(b,[s*.147,.377,.125],.017)
    bolt(b,[s*.146,.187,.125],.016)
    strand(b,s<0?positive:power,cubic([s*.117,.448,-.061],[s*.203,.498,-.144],[s*.21,.199,-.18],[s*.176,.072,-.131],fine?20:10),.01,7)
  }
  web(b,shield,0,.031,.009,[[.373,-.117],[.399,-.111],[.421,-.073],[.422,.079],[.412,.103],[.37,.119]])
  const crown:V=[0,.599,-.017]
  const arch=cubic([-.179,.468,-.011],[-.148,.569,-.014],[-.103,.599,-.017],crown,fine?13:6)
  arch.push(...cubic(crown,[.104,.599,-.017],[.149,.564,-.01],[.18,.468,-.011],fine?13:6).slice(1))
  strand(b,aged(sienna,.682),arch,arch.map((_,i)=>.011+.003*Math.sin(i*Math.PI/(arch.length-1))),n)
  g.turn(aged(shield,.759),crown,[[-.086,.008],[-.081,.018],[-.062,.022],[.061,.021],[.083,.017],[.087,.007]],n)
  for(const s of sides){
    g.band(aged(bronze,.774),crown,s*.067-.006,s*.067+.006,.022,.017,.001,n)
    g.box(s<0?oxideRed:coal,[.117*s,.454,-.061],[.042,.031,.039],.006)
    if(fine)g.box(linen,[.117*s,.47,-.061],[.023,.003,.004])
  }
  if(fine)g.box(linen,[-.117,.4705,-.061],[.004,.003,.021])
  g.box(aged(flint,.728),[0,.079,.144],[.269,.076,.024],.006)
  for(const s of sides)jack(b,[.092*s,.079,.152],.026,s<0?oxideRed:ash)
  label(b,[0,.081,.156],.106,.043,'DC',linen,tar,true)
  if(fine){
    runoff(b,[.104,.114,.156],Z,.053,.027,oxide,23,6)
    scuffs(b,[-.122,.177,.125],X,Z,.232,.005,17,nickel,9)
  }
}

// An open ceramic fuse on the live pole and matching knife switch on
// the return pole. The cell slides straight up between the two brackets
// once its top leads are removed. The front of the dock stays accessible.
function testTerminals(b:Bench){
  const {g,n,fine,m}=b
  for(const s of sides){
    const x=s*.144,live=s<0
    const jacket=live?oxideRed:rubber
    for(const y of [.146,.305]){
      g.box(blueing,[x,y,.086],[.057,.037,.063],.006)
      g.box(aged(bronze,.8),[x,y,.112],[.039,.023,.034],.005)
      bolt(b,[x,y,.129],.014)
    }
    if(live){
      g.band(china,[x,.143,.11],.002,.164,.016,0,.003,n,upright)
      for(const y of [.177,.274])g.band(brass,[x,y,.11],-.014,.014,.022,0,.003,n,upright)
      g.box(aged(oxideRed,.772),[x,.225,.125],[.024,.059,.006],.002)
      if(fine)stencil(b,linen,'20',.016,(u,v,h)=>[x+v,.225-u,.128+h])
    }else{
      g.pipe(brass,[x-.027,.305,.112],[x+.027,.305,.112],.014,n)
      g.beam(aged(bronze,.8),[x,.305,.113],[x,.15,.12],.013,.022,.003)
      g.box(aged(spruce,.768),[x,.191,.13],[.047,.074,.026],.008)
      g.box(m.signal,[x,.208,.144],[.028,.005,.003])
      if(fine)for(let i=0;i<3;i++)g.box(aged(nickel,.875),[x,.17+i*.008,.144],[.031,.003,.005])
    }
    const boot:V=[s*.048,.546,-.018]
    g.band(aged(brass,.79),boot,-.001,.006,.022,.016,.001,8,upright)
    g.box(jacket,[s*.048,.547,.002],[.038,.025,.011],.003)
    g.box(linen,[s*.048,.547,.008],[.019,.003,.003])
    if(live)g.box(linen,[s*.048,.547,.0082],[.003,.016,.003])
    g.box(aged(iron,.792),[s*.178,.117,-.05],[.046,.037,.186],.007)
    g.box(aged(m.trim,.791),[s*.183,.355,-.051],[.031,.026,.183],.004)
    for(const z of [-.118,.019]){
      bolt(b,[s*.201,.117,z],.018,[s,0,0])
      bolt(b,[s*.1985,.355,z],.016,[s,0,0])
    }
    // Recessed bench lead sockets in the heel of the charger.
    g.pipe(tar,[s*.189,.055,-.031],[s*.201,.055,-.031],.027,n)
    g.band(jacket,[s*.201,.055,-.031],-.006,.006,.024,.012,.002,n)
    if(fine){
      scuffs(b,[s*.201,.119,-.129],Z,[s,0,0],.152,.006,48+s,steel,13)
      runoff(b,[s*.1935,.066,.057],[s,0,0],.078,.033,oxide,43+s,9)
    }
  }
  if(!fine)return
  for(let j=-4;j<=4;j++)g.band(aged(shield,.731),[0,.626,.066],j*.011-.002,j*.011+.002,.02,.018,0,10)
  g.box(aged(spruce,.797),[0,.364,-.154],[.141,.047,.013],.003)
  stencil(b,linen,'SLOW',.026,(x,y,h)=>[-x,.364+y,-.1605-h])
}

// Copper turns are visible between the ceramic guards. The wider lower
// collar has a slotted bayonet ring and a lock tab aligned with the gauge.
function inductionHead(b:Bench,c:V){
  const {g,n,m,fine,tube}=b
  for(let j=0;j<9;j++){
    const y=.137+j*.015
    g.band(aged(copper,.751+.075*(j%3)),c,y,y+.011,.141,.126,.002,n*2,upright)
  }
  g.band(blueing,c,.345,.389,.126,.115,.004,n*2,upright)
  g.band(aged(steel,.811),c,.378,.388,.129,.12,.002,n*2,upright)
  g.band(m.signal,c,.355,.364,.127,.121,0,n*2,upright)
  g.band(aged(steel,.763),c,.421,.433,.119,.106,.003,n*2,upright)
  g.band(aged(navy,.872),c,.442,.455,.112,.103,.003,n*2,upright)
  for(let i=0;i<12;i++){
    const a=tau*(i+.5)/12,u=Math.sin(a),v=Math.cos(a)
    const seat:V=[u*.149,.077,c[2]+v*.149]
    const frame:Axes=[[v,0,-u],Y,[u,0,v]]
    g.box(i%3===0?m.accent:aged(m.frame,.921),seat,[.047,.027,.024],.004,frame)
    if(fine){
      g.box(i%4?navy:m.accent,[u*.108,.465,c[2]+v*.108],[.022,.028,.012],.003,frame)
      bolt(b,[u*.161,.077,c[2]+v*.161],.012,[u,0,v])
    }
  }
  g.box(aged(navy,.852),[0,.185,.146],[.072,.119,.021],.008)
  label(b,[0,.213,.1565],.059,.039,'V8',aged(shell,.835),blueing,true)
  jack(b,[0,.163,.155],.025,m.accent)
  for(const s of sides){
    // Heavy ceramic blocks isolate the compression toggle from the
    // heated jacket. Its pin is accessible through the lifting bow.
    const x=.179*s
    g.box(navy,[x,.201,-.017],[.055,.103,.087],.013)
    g.box(aged(shell,.812),[x,.201,.025],[.041,.089,.022],.006)
    g.pipe(aged(m.accent,.984),[x,.2,-.017],[x+s*.029,.2,-.017],.026,n)
    bolt(b,[x+s*.029,.2,-.017],.023,[s,0,0])
    g.band(aged(m.trim,.81),[x,.2,-.017],-.03,.03,.027,.023,.001,12)
    tube(blueing,[[s*.09,.388,.068],[s*.125,.406,.091],[s*.16,.398,.075],[s*.151,.302,.046]],.009,.022)
    g.pipe(iron,[s*.124,.398,.09],[s*.124,.428,.09],.014,8)
    g.pipe(s===1?m.accent:navy,[s*.124,.421,.09],[s*.124,.436,.09],.012,8)
    if(fine){
      for(let i=0;i<4;i++)g.box(aged(iron,.831),[x,.175+i*.017,.036],[.027,.006,.004])
      scuffs(b,[s*.2065,.185,-.041],Z,[s,0,0],.044,.005,37+s,steel,6)
    }
  }
  if(fine)for(let j=-3;j<=3;j++)g.band(aged(iron,.703),[0,.62,.012],j*.011-.002,j*.011+.002,.02,.018,0,10)
}

function fanGuards(b:Bench){
  const {g,n,m,fine}=b
  for(const s of sides){
    // A recessed impeller sits behind the cage. The guard clears both
    // longitudinal tie rods, so its two halves can be serviced in place.
    const x=s*.19,c:V=[x,.269,-.006]
    g.band(coal,c,-.006,.006,.091,0,.003,n*2)
    g.band(aged(bronze,.773),c,-.015,.015,.092,.079,.003,n*2)
    for(let j=0;j<7;j++){
      const a=j*tau/7
      const pt=(r:number,t:number):V=>[x+s*.008,.269+r*Math.cos(a+t),-.006+r*Math.sin(a+t)]
      g.beam(aged(mill,1.05+j%3*.199),pt(.017,0),pt(.08,.418),.023,.008,.003)
    }
    g.band(aged(flint,.814),c,-.022,.022,.031,0,.004,n)
    bolt(b,[x+s*.022,.269,-.006],.018,[s,0,0])
    if(fine){
      for(const r of [.045,.062])g.band(aged(pewter,.87),c,-.017,.017,r,r-.003,0,n*2)
      for(let j=0;j<5;j++){
        const a=j*tau/5+.217
        const point=(r:number):V=>[x+s*.017,.269+Math.cos(a)*r,-.006+Math.sin(a)*r]
        g.pipe(aged(bronze,.924),point(.024),point(.089),.003,6)
      }
    }
    for(const y of [.077,.423]){
      g.box(aged(iron,.834),[s*.179,y,.139],[.059,.048,.023],.007)
      bolt(b,[s*.179,y,.1505],.019)
    }
    g.box(s<0?oxideRed:rubber,[s*.178,.456,-.006],[.053,.019,.088],.004)
    if(fine){
      scuffs(b,[s*.205,.071,-.122],Z,[s,0,0],.234,.016,27+s,nickel,13)
      runoff(b,[s*.117,.389,.125],Z,.044,.021,oxide,64+s,7)
    }
  }
  // Individual ceramic test points break out the four cell voltages
  // above their serial strips. The shunt is clamped to the outer frame.
  for(let j=0;j<4;j++){
    const x=(j-1.5)*.078
    g.box(aged(iron,.719),[x,.333,.108],[.065,.047,.019],.004)
    g.box(m.glass,[x,.334,.118],[.048,.029,.006],.002)
    for(let k=0;k<4;k++)g.box(k<=j%3+1?j===3?m.glow:m.signal:mill,[x-.015+.01*k,.333,.121],[.007,.016,.004])
    g.pipe(aged(china,.797),[x,.239,.104],[x,.239,.118],.012,8)
    g.pipe(aged(copper,.897),[x,.239,.114],[x,.239,.123],.007,6)
  }
  g.box(aged(mill,.867),[0,.136,.127],[.28,.042,.02],.003)
  for(const s of sides)g.box(aged(bronze,.85),[s*.106,.137,.137],[.046,.029,.013],.003)
  g.pipe(blueing,[-.108,.137,.143],[.108,.137,.143],.009,n)
  g.pipe(aged(china,.868),[-.072,.137,.143],[.072,.137,.143],.011,n)
  if(!fine)return
  for(let j=-6;j<=6;j++)g.band(aged(scale,.801),[0,.599,-.017],j*.009-.002,j*.009+.002,.023,.02,0,10)
  for(let j=0;j<9;j++)g.box(aged(m.accent,.779),[-.085+j*.021,.376,.125],[.012,.008,.004])
  scuffs(b,[-.135,.379,.125],X,Z,.244,.006,73,nickel,12)
}

export function charger(b:Bench){
  if(b.theme==='alpine')tester(b)
  else if(b.theme==='ice')induction(b)
  else radiator(b)
}
