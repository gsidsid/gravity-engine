// Weather machinery for exposed landings. Instrument, maintenance access
// and hazard display are on the same mast, in reach of the street.
import { type V, type Coating, X, Y, Z, tau, unit } from '../../vessel/geometry'
import { type Bench, sides, upright, forward, web, coal } from './craft.ts'
import { aged, ash, blueing, bolt, boltSet, brass, iron, label, nickel, plate, scuffs } from './fabrication.ts'
import { harness, mesh, mill, oxide, patch, pewter, runoff, scale, tar } from './salvage.ts'
import { arch, endWall, plank } from './architecture.ts'
import { cheek, push, shoe } from './machinery.ts'
import { letters } from './signs.ts'
import { cubic, strand } from './tailor.ts'
import { chipped, clay, copper, hazard, ink, manometer, mint, paper, radiator, safety, verdigris, wornRim } from './tollworks.ts'

function warning(b:Bench,[x,y,z]:V,width:number,legend:string,tint:Coating){
  const {g,m,fine}=b
  plate(b,[x,y,z],width,.276,.155,m.frame,.031)
  plate(b,[x,y,z+.076],width-.023,.244,.077,coal,.019)
  g.box(m.glass,[x,y,z+.109],[width-.104,.191,.034],.008)
  letters(b,legend,[x,y+.017,z+.128],Math.min(.107,(width-.192)/(.95*legend.length)),tint)
  for(let j=0;j<16;j++){
    const u=x+(j-7.5)*(width-.17)/16
    g.box(j<13?(j<9?m.signal:tint):aged(m.frame,.888),[u,y-.066,z+.126],[(width-.217)/16,.013,.006])
  }
  if(fine){
    boltSet(b,[x,y,z+.1145],width-.071,.163,.021)
    chipped(b,[x-width*.406,y-.109,z+.1145],[width*.812,0,0],Z,.014,38)
  }
}

function wind(b:Bench){
  const {g,n,fine,m,tube}=b
  const c:V=[-.037,0,-.114]
  g.turn(aged(m.frame,.734),c,[[0,0],[0,.318],[.057,.318],[.147,.229],[.271,.143],[.619,.102],[.754,.079],[2.056,.079],[2.204,.053],[2.662,.053],[2.662,0]],n*2,upright)
  for(const v of [.201,.492,.639,2.043,2.164])g.band(aged(m.trim,.841),c,v,v+.048,v<.22?.181:.122,.073,.007,n,upright)
  for(let j=0;j<6;j++){
    const a=j*tau/6
    const p=(r:number,h:number):V=>[c[0]+r*Math.cos(a),h,c[2]+r*Math.sin(a)]
    g.beam(aged(m.panel,.796),p(.251,.051),p(.109,.378),.039,.031,.006)
    bolt(b,p(.279,.057),.04,Y)
  }
  g.band(aged(copper,.804),c,.115,.144,.256,.209,.005,n*2,upright)
  g.box(mill,[-.057,1.293,-.063],[.562,1.078,.24],.023)
  plate(b,[-.051,1.326,.054],.588,.924,.163,aged(m.panel,.826),.046)
  manometer(b,[-.018,1.532,.126],.248,'MPS',1.243)
  warning(b,[-.042,1.125,.151],.716,'HIGH',m.glow)
  label(b,[-.092,.923,.1355],.316,.077,'GUST',paper,tar,true)
  if(!fine)letters(b,'GUST',[-.092,.923,.139],.043,tar)
  push(b,[.151,.931,.1355],.043,aged(brass,.834))
  // The canopy is ribbed zinc. A wired handrail wraps the manometer
  // without crossing its face or the folded switch guard below.
  const cover:[number,number][]=[[1.78,-.306],[1.925,-.053],[1.941,.046],[1.838,.316],[1.791,.32]]
  web(b,aged(iron,.787),-.047,.826,.035,cover)
  for(const s of sides){
    const x=-.047+s*.371
    web(b,aged(m.trim,.799),x,.032,.043,cover.slice(1,-1))
    g.box(aged(m.panel,.871),[-.047+s*.272,1.774,.053],[.051,.119,.227],.013)
    g.beam(aged(m.trim,.811),[-.047+s*.27,1.615,.071],[x,1.853,.223],.028,.036)
    g.box(brass,[-.05+s*.281,1.368,.122],[.031,.118,.053],.008)
    bolt(b,[-.05+s*.281,1.368,.1485],.021)
  }
  tube(aged(iron,.895),[[.207,1.774,.048],[.372,1.774,.048],[.372,.823,.048],[.183,.823,-.019]],.022,.069)
  tube(copper,[[-.082,.321,-.153],[-.169,.321,-.221],[-.169,.828,-.221],[-.164,.871,-.13]],.019,.049)
  tube(aged(m.frame,.931),[[.043,.419,-.114],[.241,.419,-.114],[.241,.889,-.114]],.031,.083)
  for(const y of [.546,.734]){
    g.box(aged(m.trim,.889),[.143,y,-.114],[.268,.039,.074],.009)
    bolt(b,[.239,y,-.077],.02)
  }
  // Sintered horn throat and a double rolled bell. A narrow curved
  // channel passes behind the announcement panel to the driver above.
  const bell:V=[-.453,1.548,.021]
  g.box(aged(oxide,.918),[-.354,1.531,-.11],[.179,.173,.18],.021)
  g.band(mill,bell,-.236,-.054,.102,0,.013,n,forward)
  g.turn(aged(clay,.852),bell,[[-.104,.066],[-.014,.085],[.068,.104],[.173,.167],[.194,.171],[.193,.16],
    [.167,.149],[.066,.087],[-.027,.062],[-.078,.053]],n*2,forward)
  g.band(aged(brass,.864),bell,.175,.202,.178,.156,.004,n*2,forward)
  g.band(aged(ink,.824),bell,-.093,-.076,.066,0,0,n,forward)
  g.pipe(ash,[-.453,1.548,-.067],[-.453,1.548,.102],.033,n,.04)
  g.pipe(nickel,[-.453,1.548,.097],[-.453,1.548,.143],.041,n,.019)
  strand(b,aged(oxide,.792),cubic([-.455,1.489,-.066],[-.488,.71,-.117],[-.122,.661,.008],[-.138,.868,.028],fine?23:11),.019,7)
  // Free spindle above the streamers. The blade opposite the striped
  // wind pennant balances it around the swivel, below the sweep of the cups.
  g.pipe(iron,[-.037,2.334,-.114],[-.037,2.803,-.114],.024,n)
  g.band(aged(m.trim,.771),c,2.663,2.784,.093,0,.011,n,upright)
  g.band(aged(clay,.878),c,2.748,2.812,.061,0,.011,n,upright)
  for(let i=0;i<3;i++){
    const a=i*tau/3+.109
    const outward:V=[Math.cos(a),0,Math.sin(a)],tangent:V=[-outward[2],0,outward[0]]
    const at=(r:number):V=>[c[0]+r*outward[0],2.714,c[2]+r*outward[2]]
    g.pipe(pewter,at(.067),at(.481),.016,8)
    g.pipe(copper,at(.114),at(.177),.022,9)
    g.turn(aged(m.trim,.921),at(.437),[[-.103,0],[-.084,.071],[-.042,.104],[0,.119],[.019,.118],[.019,.109],[0,.109],[-.042,.093],[-.078,.062],[-.095,0]],n,[tangent,outward,Y])
    g.band(aged(m.panel,.765),at(.437),.003,.022,.122,.115,.001,n,[tangent,outward,Y])
  }
  g.box(blueing,[-.048,2.302,-.109],[.161,.19,.184],.022)
  g.pipe(iron,[-.484,2.31,-.116],[.508,2.31,-.116],.018,9)
  endWall(b,aged(brass,.844),[[-.535,2.31],[-.314,2.404],[-.314,2.216]],-.116,.034)
  const flag=Array.from({length:fine?11:6},(_,i):[number,number]=>{
    const t=i/(fine?10:5)
    return [2.31-.286*t+.027*Math.sin(t*5),-.116+.052*Math.sin(6*t)]
  })
  web(b,clay,.329,.307,.01,flag)
  const hem=flag.map(([y,z],i):[number,number]=>[y+(i===0?-.003:i===flag.length-1?.003:0),z])
  for(const s of sides)web(b,aged(scale,.732),.329+s*.146,.021,.014,hem)
  web(b,paper,.328,.051,.013,hem)
  if(fine){
    const up=unit([0,.27,.103]),slope=unit([0,-.103,.27])
    const rain:V=[-.047,1.941+.0175*up[1]+.037*slope[1],.046+.0175*up[2]+.037*slope[2]]
    runoff(b,rain,up,.679,.246,aged(verdigris,.706),133,31,slope)
    chipped(b,[-.373,rain[1],rain[2]],[.666,0,0],up,.032,35)
    runoff(b,[-.073,.898,.1355],Z,.346,.021,aged(m.panel,.327),3,9)
    chipped(b,[-.306,1.739,.1355],[0,-.434,0],Z,.046,221,verdigris)
    patch(b,[-.061,1.146,-.183],[0,0,-1],.396,.546,aged(m.frame,.731))
    radiator(b,[-.075,1.612,-.183],[0,0,-1],.417,.277,6,aged(m.panel,.834))
    for(const s of sides)bolt(b,[s*.139-.037,1.807,-.183],.023,[0,0,-1])
  }
}

function frost(b:Bench){
  const {g,m,fine,n,tube}=b
  shoe(b,0,-.043,.953,.665,.127,iron)
  // A bifurcated wind knife shields an open column of thermopiles.
  // The warmer outer skin and the isolated reference each have a lead
  // to the service pod below the display.
  const rib:[number,number][]=[[-.326,.093],[-.221,.132],[.164,.451],[.364,2.562],[.272,2.718],[-.235,2.164]]
  endWall(b,aged(m.inlay,.763),rib,-.149,.297)
  arch(b,aged(m.panel,.929),[[-.308,.103],[-.232,2.154],[.32,2.748],[.392,2.596],[.228,.178]],-.128,.127,.422)
  arch(b,m.trim,[[-.231,2.22],[.311,2.808],[.423,2.573]],-.116,.036,.487)
  plank(b,aged(blueing,.881),[-.241,2.133],[.31,2.716],.086,.084,.073,.011)
  for(let j=0;j<7;j++){
    const x=-.198+.072*j,y=2.18+.076*j
    plank(b,j===5?m.glow:m.signal,[x,y],[x+.046,y+.048],.123,.023,.012)
    if(fine)plank(b,m.frame,[x,2.227+j*.078],[x+.027,2.257+j*.078],-.078,.022,.498,.006)
  }
  g.box(m.frame,[.019,1.193,-.027],[.494,.941,.281],.029)
  g.box(aged(pewter,.842),[.133,1.718,.093],[.166,1.396,.133],.023)
  g.box(blueing,[.139,1.778,.164],[.093,1.183,.073],.013)
  g.box(ink,[.038,1.775,.117],[.104,1.143,.139],.008)
  for(let i=0;i<17;i++){
    const y=1.272+.062*i
    g.box(i<10?m.signal:i===10?m.glow:mill,[.14,y,.198],[.053,.041,.013])
    g.box(aged(nickel,.881),[.072,y,.188],[.024,.009,.012])
    if(i%5===0)letters(b,String(i*2),[.027,y,.188],.034,paper)
  }
  warning(b,[-.056,.956,.124],.757,'ICE 4',m.signal)
  plate(b,[-.137,1.347,.136],.212,.448,.159,aged(m.panel,.811),.023)
  push(b,[-.14,1.319,.2155],.057,aged(m.accent,.833))
  label(b,[-.136,1.201,.2155],.147,.053,'READ',paper,tar)
  if(!fine)letters(b,'READ',[-.136,1.201,.219],.029,tar)
  hazard(b,[-.138,1.526,.2155],.148,.029,4)
  // The sensing stack projects beyond the blade and is separated from
  // the de-icing bands by a louvered dead-air gap.
  const axis:V=[-.412,0,-.062]
  for(const y of [1.33,2.088]){
    g.beam(iron,[-.19,y,-.067],[-.448,y,-.062],.071,.108,.01)
    g.band(m.frame,axis,y-.079,y+.077,.108,0,.011,n,upright)
    g.band(m.inlay,axis,y-.053,y+.052,.12,.094,.01,n,upright)
  }
  g.band(aged(m.inlay,.803),axis,1.365,2.07,.079,0,.007,n,upright)
  for(let j=0;j<8;j++){
    const y=1.441+j*.072
    g.turn(j===6?aged(safety,.858):aged(m.panel,.871+j*.012),axis,[
      [y,.102],[y+.006,.145],[y+.023,.141],[y+.058,.086],[y+.058,.063],[y,.071],[y,.102],
    ],n,upright)
  }
  g.band(iron,axis,2.139,2.199,.087,0,.006,n,upright)
  g.band(m.glow,axis,2.191,2.276,.058,0,.008,n,upright)
  g.band(blueing,axis,2.258,2.298,.083,0,.004,n,upright)
  for(const x of [-.486,-.338]){
    g.pipe(aged(nickel,.887),[x,1.358,.056],[x,2.088,.056],.012,8)
    for(const y of [1.337,2.092]){
      g.box(mill,[x,y,.028],[.033,.083,.119],.006)
      bolt(b,[x,y,.0875],.018)
    }
  }
  tube(m.frame,[[-.412,1.28,-.062],[-.412,1.163,-.062],[-.412,1.163,-.264],[-.189,1.162,-.267]],.026,.051)
  tube(aged(safety,.834),[[.317,2.44,-.063],[.468,2.44,-.063],[.468,.667,-.063],[.187,.667,-.063]],.029,.084)
  for(const y of [1.153,1.944]){
    g.box(iron,[.384,y,-.07],[.242,.071,.126],.016)
    bolt(b,[.469,y,-.007],.042)
  }
  // The reference probe runs behind the wind knife clear of the rising
  // air above the temperature stack. The bent tube protects the wiring.
  tube(aged(m.inlay,.832),[[-.339,.245,-.192],[-.451,.346,-.192],[-.451,.72,-.192],[-.254,.795,-.192]],.029,.047)
  for(const x of [-.121,.118]){
    tube(aged(m.trim,.843),[[x,.58,-.229],[x,.58,-.398],[x,1.935,-.398],[x,2.016,-.252]],.027,.061)
    for(const y of [.749,1.851]){
      g.box(aged(m.frame,.843),[x,y,-.355],[.106,.077,.171],.008)
      bolt(b,[x,y,-.4405],.031,[0,0,-1])
    }
  }
  g.box(m.frame,[.069,2.116,-.312],[.304,.239,.092],.012)
  radiator(b,[.071,2.121,-.358],[0,0,-1],.273,.206,5,aged(m.panel,.84))
  harness(b,[-.408,1.326,-.13],[.169,.516,-.237],.403,aged(m.inlay,.937),2,.018)
  g.box(mill,[-.009,.54,-.029],[.48,.466,.321],.027)
  radiator(b,[-.011,.522,.1315],Z,.417,.296,6,aged(m.panel,.769))
  for(const s of sides){
    g.beam(iron,[s*.311,.109,-.234],[.144*s,.631,-.101],.056,.08)
    g.box(blueing,[.259*s,.168,-.121],[.172,.127,.287],.011)
    g.pipe(m.frame,[s*.273,.207,.095],[s*.273,.604,.095],.046,n)
    g.pipe(m.trim,[s*.273,.546,.095],[s*.273,.755,.095],.032,n)
    g.box(aged(m.inlay,.826),[s*.246,.744,.08],[.161,.129,.151],.019)
    bolt(b,[.259*s,.74,.1555],.049)
  }
  if(fine){
    for(const s of sides){
      bolt(b,[s*.306,.167,.0225],.038)
      g.pipe(aged(iron,.761),[s*.271,.201,.092],[s*.271,.197,-.063],.055,n)
    }
    for(let j=0;j<4;j++){
      const a=j*tau/4
      const p=(y:number):V=>[-.412+.07*Math.sin(a),y,-.062+.07*Math.cos(a)]
      g.pipe(nickel,p(2.181),p(2.271),.005,6)
    }
    patch(b,[.018,1.341,-.2975],[0,0,-1],.247,.654,aged(m.inlay,.526))
    chipped(b,[-.209,1.166,.2155],[.144,0,0],Z,.027,448)
    scuffs(b,[-.19,1.507,.2155],X,Z,.143,.009,31)
    runoff(b,[-.134,1.491,.2155],Z,.163,.16,aged(m.inlay,.854),479)
    runoff(b,[.014,1.99,-.2975],[0,0,-1],.387,.384,aged(m.inlay,.533),63,21)
  }
}

function dust(b:Bench){
  const {g,m,n,fine,tube}=b
  shoe(b,0,-.097,1.244,.76,.175,aged(oxide,.766))
  const c:V=[-.199,0,-.094]
  g.box(iron,[.259,1.186,-.114],[.342,2.174,.341],.027)
  cheek(b,aged(m.panel,.667),.365,.237,[[.112,-.364],[.162,.282],[.739,.043],[1.918,-.179],[1.871,-.346]])
  g.box(mill,[-.12,.344,-.092],[.609,.419,.479],.022)
  // Tangential sample line into the cyclone. Locking dogs secure the
  // shell seam on either side of a rolled expansion joint.
  g.turn(aged(m.panel,.791),c,[[.512,0],[.512,.127],[.831,.127],[1.783,.303],[2.129,.303],[2.168,.215],[2.169,0]],n*2,upright)
  for(const v of [1.766,2.063]){
    g.band(ash,c,v,v+.065,.324,.291,.006,n*2,upright)
    g.band(aged(brass,.716),c,v+.021,v+.037,.33,.318,.002,n*2,upright)
    for(let j=0;j<8;j++){
      const a=(j+.5)*tau/8
      const p=(h:number):V=>[c[0]+.311*Math.cos(a),v+h,c[2]+.311*Math.sin(a)]
      g.pipe(aged(m.frame,.783),p(-.016),p(.089),.028,7)
      bolt(b,p(.089),.024,Y)
    }
  }
  g.band(aged(m.inlay,.782),c,2.144,2.347,.164,0,.017,n,upright)
  g.band(iron,c,2.311,2.386,.242,0,.014,n,upright)
  // Pleated intake and the mushroom cap exclude pebbles while letting
  // windborne fines reach the separator from any direction.
  g.band(ink,c,2.379,2.576,.178,0,.009,n*2,upright)
  for(let j=0;j<18;j++){
    const a=j*tau/18
    const p=(r:number,h:number):V=>[c[0]+r*Math.sin(a),h,c[2]+r*Math.cos(a)]
    g.beam(j%2?aged(brass,.744):pewter,p(.188,2.376),p(.182,2.562),.027,.024)
  }
  g.turn(aged(m.trim,.842),c,[[2.545,0],[2.545,.242],[2.573,.249],[2.67,.115],[2.67,0]],n*2,upright)
  g.band(blueing,c,2.538,2.59,.259,.232,.006,n*2,upright)
  g.band(aged(iron,.794),c,2.659,2.704,.114,0,.009,n,upright)
  g.band(m.glow,c,2.697,2.798,.078,0,.009,n,upright)
  g.band(m.frame,c,2.784,2.824,.096,0,.005,n,upright)
  for(const s of sides){
    g.pipe(mill,[-.199+s*.086,2.69,-.094],[-.199+s*.086,2.806,-.094],.012,8)
    g.box(aged(iron,.912),[-.199+s*.282,1.945,-.038],[.088,.221,.071],.009)
  }
  tube(iron,[[-.198,1.94,-.118],[.158,1.953,-.121],[.238,2.417,-.116],[.468,2.418,-.113]],.079,.091)
  // The snorkel opens into the crosswind. Its flared mouth has a
  // coarse guard and a black-backed duct behind the opening.
  g.turn(aged(m.frame,.869),[.452,2.418,-.113],[[-.077,.072],[-.033,.103],[.137,.179],[.147,.176],[.147,.159],[-.052,.062]],n*2)
  g.pipe(ash,[.457,2.418,-.113],[.489,2.418,-.113],.112,n)
  g.band(safety,[.452,2.418,-.113],.097,.119,.174,.153,.004,n*2)
  for(let j=-2;j<=2;j++){
    const z=.055*j,h=Math.sqrt(.169**2-z*z)
    g.pipe(mill,[.589,2.418-h,-.113+z],[.589,2.418+h,-.113+z],.009,7)
  }
  g.box(aged(m.panel,.636),[.243,1.253,.11],[.428,.708,.327],.041)
  warning(b,[.106,1.456,.273],.779,'DUST',m.glow)
  plate(b,[.238,1.118,.278],.367,.331,.054,mill,.023)
  manometer(b,[.174,1.136,.308],.114,'PM',1.419)
  push(b,[.351,1.099,.305],.043,aged(m.accent,.865))
  label(b,[.341,1.221,.305],.113,.045,'ACK',paper,tar)
  if(!fine)letters(b,'ACK',[.341,1.221,.3085],.025,tar)
  hazard(b,[.235,.983,.305],.297,.034,8)
  g.box(mill,[.384,1.878,.151],[.211,.593,.337],.019)
  g.box(coal,[.381,1.867,.31],[.119,.462,.082],.013)
  for(let j=0;j<6;j++)g.box(j===5?pewter:j===4?m.glow:mint,[.38,1.702+.066*j,.341],[.067,.038,.024])
  g.box(aged(m.trim,.826),[.379,2.162,.222],[.24,.062,.341],.011)
  g.box(tar,[-.204,1.948,.199],[.342,.152,.048],.017)
  letters(b,'PM10',[-.203,1.951,.225],.068,paper)
  mesh(b,[-.253,1.042,.214],Z,.531,.939,.092,aged(m.frame,.719))
  for(const s of sides){
    tube(iron,[[-.249+s*.24,.829,.203],[-.249+s*.24,.823,-.299],[-.199,.833,-.233]],.023,.066)
    g.beam(aged(pewter,.812),[-.249+s*.24,1.458,.198],[-.199+s*.195,1.73,.087],.033,.041)
  }
  g.band(iron,c,.594,.793,.176,0,.008,n,upright)
  g.band(aged(m.trim,.769),c,.707,.751,.184,.161,.006,n,upright)
  tube(aged(iron,.809),[[.356,.578,.024],[.547,.578,.114],[.547,1.964,.114],[.412,1.964,.114]],.027,.088)
  harness(b,[.157,.772,-.201],[-.242,.953,-.237],.26,oxide,2,.017)
  strand(b,aged(copper,.782),cubic([.318,.932,.208],[.458,.061,.341],[.042,.156,.382],[.067,.404,.122],fine?24:11),.023,8)
  // A separate drain at the back returns grit from the sample elbow
  // to a locking cleanout at the base of the support.
  tube(aged(m.trim,.857),[[.34,2.157,-.202],[.34,2.157,-.479],[.34,.337,-.479],[.09,.337,-.479],[.09,.337,-.299]],.038,.079)
  for(const y of [.471,1.063,1.749]){
    g.box(iron,[.355,y,-.412],[.144,.091,.221],.013)
    bolt(b,[.355,y,-.5225],.039,[0,0,-1])
    g.box(aged(m.trim,.868),[.479,y,-.292],[.043,.144,.091],.009)
    bolt(b,[.5005,y,-.292],.037,X)
  }
  radiator(b,[.4835,.801,-.125],X,.29,.526,9,aged(m.panel,.797))
  g.box(ash,[-.184,.339,.148],[.379,.289,.061],.012)
  g.box(aged(paper,.755),[-.186,.369,.178],[.316,.128,.019],.006)
  letters(b,'FILTER',[-.185,.376,.189],.046,ink)
  g.box(ink,[-.184,.259,.181],[.249,.053,.036],.008)
  g.box(nickel,[-.184,.269,.206],[.212,.02,.031],.004)
  if(fine){
    patch(b,[-.171,.368,-.3315],[0,0,-1],.329,.252,aged(m.trim,.593))
    chipped(b,[-.335,.235,-.3315],[.347,0,0],[0,0,-1],.029,329)
    radiator(b,[.259,1.536,-.2845],[0,0,-1],.237,.526,9,aged(m.trim,.799))
    patch(b,[.263,.699,-.2845],[0,0,-1],.233,.368,aged(m.panel,.681))
    boltSet(b,[-.184,.339,.1785],.324,.238,.019)
    runoff(b,[-.186,.311,.1785],Z,.222,.098,tar,38,15)
    chipped(b,[-.324,.316,.1875],[.27,0,0],Z,.029,72,oxide)
    wornRim(b,c,.303,1.87,.171,aged(oxide,.757),43)
    wornRim(b,c,.259,2.548,.046,aged(nickel,.857),26)
    runoff(b,[.387,2.125,.3195],Z,.13,.235,aged(oxide,.637),577)
  }
}

export function storm(b:Bench){
  if(b.theme==='alpine')wind(b)
  else if(b.theme==='ice')frost(b)
  else dust(b)
}
