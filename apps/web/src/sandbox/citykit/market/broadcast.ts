import {type V, type Axes, type Coating, X, Y, Z, add, sub, mul, along, tau} from '../../vessel/geometry'
import {metal, press} from '../../port/metalwork'
import {type Bench, sides, upright, forward, steel, coal, web} from './craft.ts'
import {aged, ash, bolt, boltSet, bezel, brass, blueing, buff, iron, nickel, plate, scuffs} from './fabrication.ts'
import {haze, linen, mill, oxide, pewter, runoff, scale, tar} from './salvage.ts'
import {letters} from './signs.ts'
import {cubic, strand} from './tailor.ts'
import {bag,line} from './weave.ts'
import {jack} from './radio.ts'

const alloy=metal.satin(0x6c6b62), forest=metal.enamel(0x35453f)
const bakelite=metal.carbon(0x322a26), side=metal.grit(0x594032), legend=metal.grit(0xb0a583)
const fabric=metal.grit(0x39372f),clay=metal.grit(0x704731), red=metal.enamel(0x8f3024)
const wire=metal.cord(0x242525),bronze=metal.turned(0x80553d)
const ceramic=metal.ceramic(0x868e8b),navy=metal.enamel(0x364754), rubber=metal.elastic(0x272c2d)
const screen=metal.glass(0x192b2a), grid=metal.enamel(0x315051), amber=metal.optic(0xf1ae56)

export function bulletin(b:Bench){
  if(b.theme==='alpine')cabinet(b)
  else if(b.theme==='ice')flipUp(b)
  else repeater(b)
}

// All press-fit controls have a bearing at the rear and a moving pointer
// on the cap. The knurling stops short of both rolled edges.
function wheel(b:Bench,c:V,r:number,t:number,paint:Coating,axes:Axes=forward){
  const {g,n,fine}=b
  const p=(a:number,v:number,d:number)=>add(c,add(mul(axes[0],d*r),
    add(mul(axes[1],v*r*Math.sin(a)),mul(axes[2],v*r*Math.cos(a)))))
  g.band(pewter,c,-r*.176,r*.19,r*1.036,0,.071*r,n,axes)
  g.turn(paint,c,[[.159*r,.721*r],[.181*r,.883*r],[.758*r,.919*r],[.87*r,.796*r],[.87*r,0]],n*2,axes)
  g.band(aged(nickel,.867),c,r*.81,r*.899,r*.729,0,r*.068,n,axes)
  g.beam(coal,p(t,.019,.898),p(t,.863,.897),.0028,.003)
  if(!fine)return
  const count=r>.028?24:14
  for(let j=0;j<count;j++){
    const a=t+j*tau/count
    g.pipe(aged(paint,1.283),p(a,.9,.226),p(a,.914,.753),r*.041,5)
  }
}

function aerial(b:Bench,c:V,tip:V,base:Coating){
  const {g,n,fine}=b
  const dir=sub(tip,c),axes=along(c,tip),h=Math.hypot(...dir)
  g.turn(base,c,[[0,.019],[.029,.019],[.034,.015],[.047,.012],[.069,.011],[.07,0]],n,axes)
  g.band(ash,c,.041,.052,.014,0,.002,n,axes)
  for(let i=0;i<3;i++){
    const d=h*.325*i
    g.pipe(i===2?steel:alloy,add(c,mul(axes[0],d)),add(c,mul(axes[0],d+h*.344)),.0062-i*.0015,n)
    if(fine&&i<2)g.band(nickel,c,d+h*.297,d+h*.338,.007-i*.0015,.005-i*.0015,.0007,10,axes)
  }
  g.pipe(rubber,add(c,mul(dir,.972)),tip,.006,n)
}

// Clip a wire screen to a circular recess. The two courses sit on
// different planes and each wire ends inside the retaining ring.
function diaphragm(b:Bench,c:V,r:number,paint:Coating){
  const {g,n,fine}=b
  const h=r*.91
  g.turn(tar,c,[[-.024,0],[-.024,r],[.008,r],[.008,h],[.001,h*.816],[.002,h*.221],[.012,h*.133],[.013,0]],n*2,forward)
  g.band(fabric,c,.003,.012,.852*r,.737*r,.003,n*2,forward)
  g.turn(paint,c,[[.001,h],[.003,r*1.062],[.014,r*1.067],[.022,r*1.034],[.022,.922*r],
    [.018,r*.891],[0,r*.88]],n*2,forward)
  const count=fine?14:6
  const t=fine?.00127:.002
  for(const s of sides){
    for(let j=-count;j<=count;j++){
      const u=h*j/(count+.66),d=Math.sqrt(h*h-u*u)
      const p=(x:number)=>add(c,[(x+s*u)*.7071,(u-s*x)*.7071,.016+s*t])
      g.pipe(s===1?aged(pewter,.89):blueing,p(-d),p(d),t,5)
    }
  }
  if(fine){
    g.band(aged(brass,.689),c,.02,.023,r*.937,r*.904,.0006,n*2,forward)
    for(let j=0;j<8;j++){
      const a=tau*j/8+.171
      bolt(b,add(c,[r*.992*Math.sin(a),r*.992*Math.cos(a),.022]),.008)
    }
  }
}

function dialGlass(b:Bench){
  const {g,fine}=b
  // Scales on the glass and the telltale behind them have different
  // depths. The upper row reads the tram loop, the lower the district.
  const face:V=[.099,.215,.091]
  g.box(aged(iron,.837),face,[.216,.083,.032],.009)
  g.box(screen,[.099,.215,.108],[.206,.068,.014],.004)
  bezel(b,[.099,.215,.106],.218,.083,.01,alloy,.014)
  const step=.176/(fine?44:22)
  for(let j=0;j<=(fine?44:22);j++){
    const x=.011+step*j
    for(const s of sides){
      const tall=j%(fine?8:4)===0
      const h=tall?.01:.0046+.002*(j%2)
      g.box(tall?legend:aged(linen,.935),[x,.214+s*(.004+h*.5),.1151],[tall?.0014:.00091,h,.0008])
    }
  }
  for(const s of sides){
    g.box(legend,[.099,.214+s*.003,.1152],[.182,.0011,.0006])
    if(fine){
      const readings=s>0?['88','92','96','100','104','108']:['50','60','70','90','120','150']
      for(let j=0;j<6;j++)letters(b,readings[j],[.021+j*.0315,.214+s*.02,.1158],.0096,j===3?b.m.glow:legend)
    }
  }
  g.box(red,[.13,.214,.1155],[.0023,.061,.0017])
  g.box(amber,[.13,.241,.116],[.006,.004,.0016])
}

function cabinet(b:Bench){
  const {g,n,fine,tube}=b
  // Lacquered cheeks are fitted to a pressed chassis carried by four
  // feet. The instrument itself withdraws rearward as a complete tray.
  for(const s of sides)for(const t of sides){
    const x=s*.168,z=-.019+t*.072
    g.turn(coal,[x,0,z],[[0,0],[0,.023],[.007,.024],[.016,.022],[.022,.031],[.024,.031]],n,upright)
  }
  plate(b,[0,.149,-.017],.456,.269,.207,forest,.029)
  for(const s of sides){
    const x=.225*s
    g.box(aged(side,s>0?.911:1.07),[x,.153,-.016],[.038,.26,.212],.011)
    g.box(bakelite,[x,.038,-.014],[.047,.041,.224],.009)
    g.box(aged(pewter,.796),[x,.266,-.019],[.046,.032,.214],.007)
    for(const y of [.061,.237])for(const z of [-.089,.062])bolt(b,[s*.244,y,z],.013,[s,0,0])
    if(fine)for(let k=0;k<4;k++)scuffs(b,[s*.244,.056+k*.022,-.073],Z,[s,0,0],.131,.009,73*s+k,aged(scale,.807),5)
  }
  // Weather strip with a lip on each exposed seam.
  plate(b,[0,.151,.084],.43,.24,.017,blueing,.014)
  plate(b,[0,.151,.092],.426,.237,.011,aged(forest,.876),.012)
  diaphragm(b,[-.11,.15,.091],.091,aged(nickel,.793))
  dialGlass(b)
  wheel(b,[.158,.109,.097],.044,-.611,bakelite)
  wheel(b,[.049,.113,.097],.029,.758,aged(bakelite,1.292))
  jack(b,[.094,.08,.097],.012,aged(brass,.771))
  // Eight spring catches under a single selector bar. The third rocker
  // is pushed in. The open slot is visible under each of the others.
  g.box(aged(iron,.748),[.082,.052,.098],[.166,.031,.016],.004)
  g.box(tar,[.082,.052,.106],[.155,.025,.006])
  for(let j=0;j<8;j++){
    const x=.019*j+.0155
    g.beam(j===2?red:j===7?ash:aged(buff,.922-.092*(j%2)),[x,.062,.107],[x,.044,j===2?.114:.125],.011,.015)
  }
  if(fine){
    boltSet(b,[0,.151,.0975],.405,.213,.011)
    for(let k=0;k<13;k++){
      const a=(k-6)*.358
      const p=(r:number):V=>[.158+Math.sin(a)*r,.109+Math.cos(a)*r,.0975]
      g.pipe(k===12?red:buff,p(.047),p(k%2?.051:.054),.0012,5)
    }
    letters(b,'GAIN',[.051,.154,.0988],.011,legend)
    letters(b,'MW',[.091,.111,.0988],.01,legend)
    scuffs(b,[-.182,.04,.0975],X,Z,.129,.007,81,nickel,7)
    runoff(b,[-.101,.243,.0975],Z,.127,.061,aged(ash,.729),87,8)
  }
  // Detachable leather carrier, split rivets, turned aerial with
  // insulating base and a positive action detent for travel.
  for(const s of sides){
    const x=.167*s
    g.box(aged(iron,.88),[x,.291,.011],[.053,.028,.077],.009)
    g.pipe(aged(brass,.791),[x,.307,-.018],[x,.307,.042],.011,n)
    bolt(b,[x,.307,.042],.017)
  }
  tube(bakelite,[[-.167,.306,.009],[-.167,.37,.009],[.167,.37,.009],[.167,.306,.009]],.009,.038)
  g.turn(side,[0,.37,.009],[[-.118,.008],[-.115,.014],[-.108,.018],[-.078,.017],[-.041,.022],[.04,.022],[.083,.017],[.111,.018],[.117,.01]],n)
  for(const s of sides)g.band(aged(brass,.673),[0,.37,.009],s*.105-.005,s*.105+.005,.02,.015,.001,n)
  if(fine){
    const leather=line(54,t=>{
      const a=t*4*tau
      return [.051+t*.047,.37+.018*Math.cos(a),.009+.018*Math.sin(a)]
    })
    strand(b,aged(side,.771),leather,.0034,6)
    for(const s of sides)scuffs(b,[s*.225,.282,-.095],Z,Y,.143,.007,41+s,aged(oxide,.799),6)
  }
  g.box(bakelite,[-.179,.284,-.078],[.059,.029,.053],.006)
  aerial(b,[-.178,.289,-.078],[-.231,.495,-.114],aged(nickel,.799))
  g.box(aged(iron,.747),[.13,.286,-.071],[.139,.02,.051],.004)
  for(let i=0;i<3;i++)g.box(i?bakelite:aged(red,.866),[.089+.041*i,.295,-.072],[.028,.02,.037],.004)
  // Removable cartridge and cooling slots behind the valves.
  g.box(blueing,[0,.156,-.119],[.414,.217,.013],.005)
  g.box(aged(forest,.709),[.018,.106,-.127],[.324,.086,.024],.007)
  g.box(mill,[.027,.142,-.14],[.073,.021,.011],.004)
  if(fine){
    for(let j=-1;j<=1;j++)g.box(nickel,[.028+j*.013,.143,-.146],[.006,.014,.002])
    for(let j=0;j<16;j++){
      const x=-.173+j*.023
      g.box(coal,[x,.214,-.127],[.01,.059,.005],.002)
      g.box(aged(iron,.897),[x+.004,.218,-.129],[.003,.055,.003])
    }
    for(const s of sides)bolt(b,[s*.188,.072,-.1255],.014,[0,0,-1])
  }
}


// Cold-concourse traffic console. The mast and optical hood fold into the
// tray. A handset lives on the left, close enough to use at arm's length.
function flipUp(b:Bench){
  const {g,n,fine}=b
  const x=.033
  g.box(rubber,[x,.014,0],[.373,.028,.247],.011)
  g.loft(aged(navy,.777),[[.018,.119,.187,.031],[.037,.138,.208,.031],[.101,.138,.209,.037],
    [.128,.117,.201,.036]],[x,0,0],upright)
  g.box(aged(iron,.749),[x,.067,.134],[.343,.068,.022],.009)
  g.box(rubber,[x,.068,.141],[.295,.045,.016],.004)
  for(let i=-6;i<=6;i++){
    g.box(i===4?aged(brass,.732):aged(pewter,.859),[x+.021*i,.068,.15],[.012,.035,.007],.002)
  }
  g.box(b.m.signal,[.194,.066,.145],[.013,.021,.004],.001)
  for(const s of sides){
    const u=x+s*.183
    g.box(aged(ceramic,.836),[u,.093,-.003],[.056,.131,.238],.02)
    g.pipe(aged(iron,.845),[u-.029,.162,-.069],[u+.029,.162,-.069],.036,n)
    g.pipe(rubber,[u+s*.022,.162,-.069],[u+s*.032,.162,-.069],.03,n)
    bolt(b,[u+s*.032,.162,-.069],.022,[s,0,0])
    if(fine){
      for(let j=0;j<4;j++)g.box(mill,[u+s*.027,.098,.013+j*.02],[.008,.064,.009],.002)
      g.box(aged(navy,.842),[u,.148,.048],[.039,.035,.103],.008)
      g.pipe(aged(iron,.731),[u,.157,.021],[u,.157,.082],.012,n)
    }
  }
  // An insulating keyboard bed tilted toward the operator. The long
  // narrow keys can still be operated in a thin insulating glove.
  const axis:Axes=[X,[0,.98058,.196116],[0,-.196116,.98058]]
  const p=(u:number,v:number,d:number):V=>add([x,.138,.035],add(mul(X,u),add(mul(axis[1],d),mul(axis[2],v))))
  g.box(blueing,p(0,0,-.012),[.309,.036,.164],.009,axis)
  g.box(aged(navy,.862),p(0,-.001,.007),[.303,.009,.153],.003,axis)
  const uprightKey:Axes=[axis[1],X,mul(axis[2],-1)]
  wheel(b,p(.101,-.002,.011),.036,.541,coal,uprightKey)
  for(let j=0;j<3;j++)for(let i=0;i<5;i++){
    const r=i===4&&j===1,u=(i-3.43)*.037,v=(j-1)*.042
    g.box(r?aged(brass,.846):j===0?aged(nickel,.832):rubber,p(u,v,.016),[.031,.015,.036],.004,axis)
    if(fine){
      const slots=r?3:1+(i+j)%2
      for(let k=0;k<slots;k++)g.box(r?tar:legend,p(u,v+.006*(k-(slots-1)*.5),.0235),[.014,.0018,.002],0,axis)
    }
  }
  // Split hinge rod and raised winter screen, with the seal separately
  // pressed around the optical mask to resist cold cycling.
  g.pipe(alloy,[x-.178,.162,-.069],[x+.178,.162,-.069],.02,n)
  for(const s of sides)g.pipe(navy,[x+s*.077,.162,-.069],[x+s*.146,.162,-.069],.029,n)
  const screenCentre:V=[x,.276,-.089]
  press(g,ceramic,screenCentre,[[-.046,.322,.207,.021],[-.034,.359,.231,.027],
    [.023,.361,.233,.029],[.035,.343,.217,.021,aged(ceramic,.884)]],fine?5:2,true)
  g.box(coal,[x,.276,-.054],[.322,.193,.021],.008)
  g.box(screen,[x,.276,-.043],[.303,.174,.013],.006)
  bezel(b,[x,.276,-.044],.327,.197,.013,aged(iron,.79),.014)
  web(b,rubber,x,.366,.012,[[.387,-.125],[.401,-.111],[.401,-.004],[.389,.016]])
  if(fine){
    scuffs(b,[x-.156,.407,-.014],X,Y,.301,.01,133,nickel,11)
    for(let i=-4;i<=4;i++)g.box(aged(iron,.83),[x+i*.031,.408,-.11],[.016,.004,.014],.002)
    for(const s of sides)bolt(b,[x+s*.141,.407,-.028],.011,Y)
  }
  for(const s of sides){
    const u=x+s*.179
    g.beam(navy,[u,.319,-.07],[u,.389,.011],.019,.028,.004)
    bolt(b,[u,.392,.008],.014)
  }
  // Per-channel squelch display and a rolling line of incoming dispatch
  // traffic. Marks and grid lines use individual depths beneath the trace.
  for(let j=-3;j<=3;j++)g.box(grid,[x+j*.042,.269,-.0364],[.001,.086,.0011])
  for(let j=-1;j<=1;j++)g.box(grid,[x,.269+j*.035,-.0363],[.274,.001,.0015])
  const trace=line(fine?61:24,t=>{
    const d=Math.sin(31*t)*.011+Math.cos(79*t)*.006
    return [x+(t-.5)*.261,.266+d+.026*Math.exp(-((t-.479)**2)/.006),-.0351]
  })
  strand(b,b.m.signal,trace,.0018,6)
  g.box(navy,[x,.219,-.036],[.277,.025,.002])
  g.box(amber,[x-.101,.219,-.035],[.058,.006,.002])
  if(fine){
    letters(b,'TRAM 08',[x-.064,.336,-.0352],.021,b.m.signal)
    letters(b,'HOLD',[x+.068,.219,-.0336],.013,legend)
    for(let i=0;i<7;i++){
      const h=.006+i*.0034
      g.box(i<5?b.m.signal:grid,[x+.064+.011*i,.323+h/2,-.036],[.006,h,.0017])
    }
    boltSet(b,[x,.276,-.054],.331,.204,.01)
    for(let j=-6;j<=6;j++){
      g.box(aged(navy,.84),[x+j*.019,.271,-.134],[.011,.108,.009],.003)
    }
    for(const y of [.202,.341]){
      g.box(aged(iron,.9),[x,y,-.136],[.281,.017,.012],.003)
      for(const s of sides)bolt(b,[x+s*.121,y,-.142],.011,[0,0,-1])
    }
  }
  // An independent ceramic loop aerial locks onto the cold side.
  g.pipe(aged(pewter,.742),[.2,.317,-.098],[.231,.317,-.098],.029,n)
  g.box(aged(navy,.891),[.228,.367,-.096],[.037,.141,.057],.015)
  g.pipe(blueing,[.226,.41,-.094],[.226,.456,-.094],.021,n)
  g.pipe(aged(ceramic,.957),[.226,.442,-.094],[.226,.489,-.094],.019,n,.013)
  g.band(iron,[.226,.471,-.094],0,.009,.018,0,.001,n,upright)
  handset(b)
}

function handset(b:Bench){
  const {g,n,fine}=b
  const x=-.205
  g.box(aged(iron,.716),[x,.069,-.019],[.083,.099,.203],.013)
  g.box(blueing,[x,.118,-.047],[.093,.071,.157],.017)
  bag(b,aged(navy,.874),[
    [.106,.033,.03,-.017,x],[.124,.051,.04,-.017,x],[.147,.052,.041,-.02,x],
    [.167,.048,.041,-.018,x],[.182,.039,.037,-.022,x],
    [.211,.031,.026,-.04,x],[.253,.032,.027,-.046,x],
    [.282,.036,.031,-.045,x],[.292,.045,.036,-.039,x],
    [.318,.057,.046,-.022,x],[.347,.059,.046,-.024,x],[.37,.051,.042,-.027,x],
    [.383,.031,.034,-.032,x],
  ],3.8,()=>[0],fine?28:16)
  for(const y of [.21,.23,.25,.27]){
    const c:V=[x,y,-.043]
    g.band(aged(rubber,.941),c,-.003,.005,.035,.025,.0019,n,upright)
  }
  g.box(aged(pewter,.75),[x,.288,-.083],[.048,.14,.026],.009)
  g.box(navy,[x+.03,.246,-.094],[.081,.049,.019],.006)
  g.box(aged(iron,.911),[x,.185,-.087],[.081,.027,.046],.008)
  g.box(coal,[x,.344,.029],[.074,.069,.023],.009)
  g.box(aged(ceramic,.781),[x,.152,.027],[.069,.051,.022],.009)
  g.box(aged(brass,.869),[x-.028,.237,-.027],[.021,.061,.047],.009)
  for(let j=-2;j<=2;j++){
    g.box(aged(pewter,.838),[x,.344+j*.01,.041],[.051,.004,.008])
    g.box(blueing,[x+j*.009,.152,.038],[.004,.027,.005])
  }
  // A retracting lead coils over the tray corner. Short, straight strain
  // reliefs anchor the two ends in the handset and the receiver.
  g.pipe(mill,[x,.116,.01],[x,.116,.063],.018,n)
  jack(b,[-.129,.068,.143],.012,rubber)
  const start:V=[x,.116,.061]
  const coil=line(fine?74:41,t=>{
    const a=t*tau*6
    return [x+.014*Math.cos(a),.116+.014*Math.sin(a),.071+.077*t]
  })
  g.pipe(wire,start,coil[0],.0041,8)
  strand(b,wire,coil,.0037,6)
  strand(b,wire,cubic(coil.at(-1)!,[-.177,.143,.159],[-.166,.064,.142],[-.129,.068,.151],fine?17:8),.0043,7)
}


// The escarpment repeater uses a hand-turned air loop in the lee of a
// screened sounder. Both can be unbolted from the trail battery. The
// exposed turns and the feed cable meet on opposite sides of the shoe.
function repeater(b:Bench){
  const {g,n,fine,tube}=b
  for(const s of sides){
    const x=.164*s
    g.box(rubber,[x,.017,.002],[.083,.034,.237],.009)
    g.box(mill,[x,.056,0],[.093,.067,.246],.013)
    tube(aged(alloy,.729),[[s*.203,.067,-.109],[s*.233,.067,-.109],[s*.233,.186,-.109],
      [s*.233,.186,.107],[s*.233,.069,.107],[s*.202,.069,.107]],.011,.024)
    for(const z of [-.109,.107]){
      const a:V=[s*.217,.062,z]
      g.pipe(ash,add(a,[0,-.008,0]),add(a,[0,.024,0]),.021,9)
    }
  }
  plate(b,[0,.104,-.003],.434,.151,.229,aged(oxide,.921),.026)
  plate(b,[0,.104,.106],.411,.136,.019,blueing,.015)
  g.box(aged(haze,.799),[0,.18,-.005],[.429,.019,.216],.005)
  g.box(aged(iron,.738),[.018,.103,-.117],[.364,.096,.022],.007)
  g.box(coal,[.018,.103,-.129],[.315,.079,.013],.004)
  for(const s of sides){
    g.box(aged(iron,.681),[s*.128,.103,-.136],[.027,.093,.017],.004)
    if(fine)for(const y of [.071,.132])bolt(b,[s*.128,y,-.1445],.013,[0,0,-1])
  }
  for(const s of sides){
    const x=s*.217
    g.box(aged(iron,.782),[x,.101,-.003],[.008,.103,.151],.003)
    g.box(aged(oxide,.713),[x+s*.005,.1,-.003],[.006,.079,.128],.002)
    if(fine){
      for(let j=-2;j<=2;j++){
        const z=.022*j
        g.box(coal,[x+s*.008,.102,z],[.003,.056,.012],.001)
        g.box(aged(pewter,.729),[x+s*.01,.105,z-.003],[.009,.057,.007],.002)
      }
      for(const y of [.059,.142])for(const z of [-.065,.061])
        bolt(b,[x+s*.004,y,z],.009,[s,0,0])
    }
  }
  // Preselector, rotary trim and a ten-channel mechanical comb. The
  // selected tooth protrudes slightly, exposing its yellow guard.
  wheel(b,[-.154,.103,.1155],.039,-.769,bakelite)
  wheel(b,[.147,.106,.1155],.027,.744,aged(clay,.841))
  g.box(aged(iron,.712),[-.007,.106,.117],[.187,.081,.02],.005)
  g.box(coal,[-.007,.104,.126],[.176,.058,.009])
  for(let i=0;i<10;i++){
    const x=-.081+.0165*i,d=i===6?.145:.136
    g.box(i===6?aged(brass,.938):i<3?mill:aged(iron,.791),[x,.1,d-.008],[.013,.037,.016],.003)
    if(fine)g.box(i===6?amber:linen,[x,.111,d],[.006,.003,.001])
  }
  if(fine){
    for(let j=0;j<11;j++){
      const a=(j-5)*.37
      const p=(r:number):V=>[-.154+Math.sin(a)*r,.103+Math.cos(a)*r,.1155]
      g.pipe(aged(linen,.927),p(.041),p(j%2?.046:.05),.0011,5)
    }
    letters(b,'BAND',[.039,.157,.1165],.012,linen)
    letters(b,'RF',[.148,.151,.1167],.012,linen)
    boltSet(b,[0,.104,.1155],.383,.106,.013)
    scuffs(b,[-.147,.048,.1155],X,Z,.279,.008,56,nickel,10)
    runoff(b,[.129,.152,.1155],Z,.089,.071,aged(mill,.779),72,7)
    for(let i=-5;i<=5;i++){
      const x=.021*i
      g.box(aged(pewter,.719),[x,.105,-.134],[.016,.061,.008],.002)
    }
  }
  // Local oscillator inside a ventilated can. The ceramic bobbin is
  // visible behind the vertical guard. Both terminals carry strain relief.
  const spool:V=[-.116,.203,.032]
  g.turn(ceramic,spool,[[-.026,0],[-.026,.064],[.007,.064],[.011,.041],[.105,.041],[.108,.057],[.117,.057],[.119,0]],n*2,upright)
  const coil=line(fine?117:54,t=>add(spool,[.044*Math.sin(t*tau*7),.013+.091*t,.044*Math.cos(t*tau*7)]))
  strand(b,bronze,coil,.0054,7)
  for(let j=0;j<9;j++){
    const a=j*tau/9
    const p=(y:number,r:number)=>add(spool,[r*Math.sin(a),y,r*Math.cos(a)])
    g.pipe(aged(iron,.772),p(.002,.062),p(.127,.057),.0036,6)
  }
  g.band(aged(alloy,.817),spool,.111,.126,.063,.043,.003,n*2,upright)
  g.pipe(bakelite,add(spool,[0,.116,0]),add(spool,[0,.156,0]),.031,n)
  g.pipe(ash,add(spool,[0,.149,0]),add(spool,[0,.16,0]),.036,8)
  // Flared speaker mouth radiating from a narrow throat. The outer
  // rolled lip and the dark diaphragm close over the ends of the horn.
  const c:V=[.083,.292,-.046]
  const p=(x:number,y:number,z:number)=>add(c,[x,y,z])
  g.box(aged(clay,.876),[.083,.204,.013],[.123,.054,.147],.009)
  g.box(aged(iron,.771),[.083,.236,-.011],[.063,.096,.077],.011)
  g.band(blueing,c,-.047,.043,.059,0,.006,n*2,forward)
  g.turn(aged(clay,.823),c,[[.009,.054],[.051,.062],[.089,.066],[.127,.076],[.159,.093],[.173,.097],
    [.176,.091],[.159,.083],[.127,.067],[.079,.054],[.044,.048],[.038,.048]],n*2,forward)
  g.band(aged(nickel,.724),c,.159,.178,.098,.087,.003,n*2,forward)
  g.band(tar,c,.043,.061,.051,0,.003,n,forward)
  g.turn(ash,c,[[.054,.027],[.123,.027],[.146,.02],[.153,0]],n,forward)
  for(const s of sides){
    g.beam(aged(pewter,.869),p(.046*s,-.079,.071),p(.068*s,.022,.064),.016,.018,.003)
    g.pipe(aged(iron,.841),p(.042*s,-.011,.068),p(.077*s,-.011,.068),.011,9)
    bolt(b,p(.077*s,-.011,.068),.012,[s,0,0])
  }
  // Three curved guards across the voice aperture. No extra grille
  // positions have to be inferred when the loop is shown at distance.
  for(const j of [-1,0,1]){
    const y=.041*j,dx=Math.sqrt(.091*.091-y*y)
    strand(b,aged(pewter,.878),cubic(p(-dx,y,.172),p(-.023,y,.197),p(.023,y,.197),p(dx,y,.172),fine?12:6),.0047,6)
  }
  directionLoop(b)
}

function directionLoop(b:Bench){
  const {g,n,fine}=b
  const pivot:V=[-.056,.184,-.088],centre:V=[-.056,.35,-.088]
  g.band(aged(iron,.881),pivot,-.019,.033,.052,0,.006,n,upright)
  g.band(brass,pivot,.021,.041,.028,.018,.002,n,upright)
  const frame:Axes=[[.17903,0,.983843],[.983843,0,-.17903],Y]
  const station=(a:number,r:number,d=0)=>add(centre,add(mul(frame[0],d),add(mul(frame[1],Math.sin(a)*r),mul(Y,Math.cos(a)*r))))
  const steps=fine?52:24
  g.turn(blueing,centre,[[-.019,.142],[-.018,.149],[.018,.149],[.019,.142],[.016,.117],[-.016,.117],[-.019,.142]],steps,frame)
  for(const j of [-1,0,1]){
    const cord=line(steps,t=>station(.043+t*(tau-.086),.141+.00965*j,.02))
    strand(b,aged(bronze,1+.087*j),cord,.0044,6,false)
  }
  for(let i=0;i<6;i++){
    const a=i*tau/6
    g.pipe(i===4?aged(clay,.748):bakelite,station(a,.113),station(a,.156),.024,9)
    if(fine){
      const stud=station(a,.134,.024)
      bolt(b,stud,.014,frame[0])
    }
  }
  // The bearings sit above the battery. A slack lead leaves enough
  // room for the loop to seek the signal before its two stops touch.
  const node=station(Math.PI+1.11,.138,.017)
  strand(b,wire,cubic(node,[-.24,.248,-.021],[-.221,.183,-.006],[-.114,.29,.005],fine?19:9),.0051,7)
  if(fine)g.pipe(aged(nickel,.758),node,add(node,[-.016,-.008,.026]),.009,9)
}
