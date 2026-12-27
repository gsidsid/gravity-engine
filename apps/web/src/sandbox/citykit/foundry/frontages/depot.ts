import {metal} from '../../../port/metalwork'
import {add,Y,Z,tau,type V} from '../../../vessel/geometry'
import {vertical,front,lateral,sides,shade,socketHead,strand,bezier,steel} from '../form.ts'
import {cast,basalt,slag,marl} from '../mineral.ts'
import {scuff,weep} from '../wear.ts'
import {iron,black,gum,bronze,vernier,boltSet,sector,louvre,type Bench} from '../kiosk/fixtures.ts'
import {lead,nickel,wick,arc,tag,coil,gauge,handwheel,bellows} from './hardware.ts'
import {sandcrete,cement,pavers,pendant,fascia,riser,purge,locker} from './yards.ts'
import {hanging,sack} from './textiles.ts'
import {aqua,wire,umber,redoxide,nacre,khaki,graphite,ring,stack,chute,bar,washers,meter} from './surge.ts'

const lime=metal.grit(0x847b6a)

// Shop loads are parked on the level transfer table. The flat ram face,
// wheel bridge and tow throat stop at y=.104 to match the district paving.
function bridge(b:Bench){
  const {g,fine}=b
  g.box(black,[-2.098,.034,1.349],[2.668,.068,2.286],.009)
  g.box(iron,[-2.098,.081,1.349],[2.637,.046,2.251],.009)
  for(const s of sides){
    const x=-2.098+s*1.243
    g.box(lead,[x,.114,1.346],[.114,.086,2.224],.013)
    g.box(black,[x,.16,1.346],[.055,.023,2.196],.007)
    g.box(steel,[x,.172,1.349],[.024,.009,2.161],.003)
    for(let k=0;k<4;k++)g.box(redoxide,[x,.142,.463+.567*k],[.13,.041,.137],.006)
    if(fine)for(let j=0;j<8;j++){
      const z=.433+j*.261
      socketHead(g,[x-s*.046,.157,z],Y,.006)
      if(j===0||j===7)scuff(g,[x-s*.711,.104,z],[x-s*.283,.104,z+.101],Y,.034,j)
    }
  }
  // No proud fittings in the two running paths or under the jack.
}

// Seated lead, cratered arc block and tagged hard fibre masks. This shallow
// inspection bench leaves room for the nested test rig on the finished stone.
function assay(b:Bench){
  const {g,m,n,fine,theme}=b
  if(theme==='alpine'){
    cast(g,slag,[2.156,.577,1.556],front,2.447,.946,.807,fine,{ties:[4,3],batter:[.147,-.184],lot:271,pitch:.118})
    g.box(aqua,[2.103,.594,1.581],[1.927,.628,.154],.036)
    for(let i=0;i<3;i++)locker(b,[1.513+i*.601,.586,1.659],.582,.526,'F '+(79+i),i===1?lead:m.frame)
  }else if(theme==='ice'){
    g.loft(m.frame,[[.101,1.024,.39,.049],[.266,1.147,.426,.085],
      [.726,1.267,.528,.111],[1.092,1.217,.538,.071]],[2.183,0,1.152],vertical)
    g.box(black,[2.138,.745,1.666],[2.214,.569,.129],.017)
    for(let j=0;j<6;j++){
      const x=1.206+j*.367
      g.box(j===1?m.inlay:m.panel,[x,.765,1.73],[.34,.456,.077],.029)
      g.box(lead,[x,.723,1.776],[.209,.057,.027],.009)
      tag(b,[x,.861,1.7685],.151,.061,'B'+(j+6))
    }
  }else{
    for(const x of [1.193,3.016])
      cast(g,sandcrete,[x,.577,1.652],front,.668,.953,1.091,fine,{ties:[1,3],batter:[.033,-.094],lot:321,pitch:.093})
    g.box(lead,[2.096,.963,1.096],[2.48,.289,.969],.033)
    g.box(m.inlay,[2.111,.491,1.008],[1.836,.784,.572],.029)
    purge(b,2.146,.546,1.328,.957,.479)
    handwheel(b,[1.161,.593,1.727],front,.19,.441,lead,false)
    g.band(iron,[1.166,.595,1.649],-.033,.093,.047,0,.006,n,front)
  }
  g.box(black,[2.13,1.063,1.147],[2.536,.121,1.188],.022)
  g.box(theme==='ice'?steel:theme==='alpine'?cement:lime,[2.131,1.137,1.152],[2.584,.06,1.271],.009)
  g.box(m.frame,[2.946,1.296,1.133],[.577,.265,.621],.019)
  meter(b,[2.949,1.323,1.427],.473,6)
  chute(b,[2.939,1.427,1.133],.414,.443,.471,5)
  washers(b,[1.128,1.167,1.284],3,theme==='ice'?nacre:umber,.127)
  g.box(lead,[2.931,1.247,1.675],[.641,.16,.119],.013)
  tag(b,[2.931,1.244,1.7345],.542,.119,'QUENCH')
  if(fine){
    for(const x of [2.763,3.152])g.band(black,[x,1.289,1.555],-.131,.071,.023,0,.003,n,front)
    boltSet(g,[2.931,1.247,1.7345],.591,.117,.009)
  }
}

// Split oil bath with replaceable cooling vanes, a copper equaliser and the
// oil gauge at eye level. Insulating sleeves extend beyond the service roof.
function reservoir(b:Bench,[x,y,z]:V,h:number,kind:number){
  const {g,m,n,fine}=b,p:V=[x,y,z],q=(u:number,t:number,d:number)=>add(p,[u,t,d])
  g.box(black,q(0,.132,0),[1.967,.264,1.267],.036)
  g.loft(kind===1?m.inlay:m.frame,[[.184,.847,.529,.094],[.277,.974,.612,.091],
    [h-.097,.971,.617,.092],[h,.918,.557,.074]],p,vertical)
  for(let i=0;i<11;i++){
    const u=(i-5)*.153
    g.box(i===3?lead:shade(iron,.86+.144*Math.cos(i)),q(u,h*.509,.614),
      [.06,.616*h,.299],.016)
    if(fine)for(const s of sides){
      g.box(black,q(u,h*(.511+s*.215),.757),[.066,.073,.073],.009)
      socketHead(g,q(u,h*(.511+s*.215),.7935),Z,.011)
    }
  }
  for(const t of [.309,.719])bar(b,q(0,h*t,.763),1.684)
  g.box(lead,q(0,h+.017,0),[2.066,.176,1.326],.031)
  g.box(black,q(.011,h+.119,0),[2.014,.053,1.25],.009)
  for(let i=0;i<3;i++){
    const u=(i-1)*.632
    const ht=kind===1?1.093:kind===2?1.443:1.781
    stack(b,q(u,h+.144,-.116),vertical,.218,ht,kind===2?6:7,undefined,true)
    g.band(nickel,q(u,h+ht,-.116),.127,.294,.05,0,.006,n,vertical)
  }
  b.tube(wire,[q(-.637,h+.143,.323),q(-.636,h+.591,.326),q(.623,h+.591,.322),q(.633,h+.135,.316)],.037,.087)
  gauge(b,q(.006,h*.51,.801),.164,.588)
  g.band(lead,q(0,h*.509,.712),-.067,.119,.132,0,.009,n,front)
  g.box(iron,q(.092,.316,.762),[.614,.181,.143],.019)
  tag(b,q(.092,.316,.8335),.513,.109,'TANK '+(9+kind))
}

// The hook is parked behind the moving envelope. Both falls reeve over
// their own sheaves, and a closed throat retains the lifting ring.
function winch(b:Bench,x:number,h:number,z:number,drop:number){
  const {g,n,m,fine}=b,q=(u:number,v:number,d:number):V=>[x+u,h+v,z+d]
  g.box(m.frame,q(0,0,0),[.996,.391,.613],.036)
  g.band(lead,q(0,-.137,.044),-.404,.419,.21,0,.019,n*2,lateral)
  g.band(black,q(0,-.137,.044),-.329,.314,.228,0,.016,n*2,lateral)
  for(const s of sides){
    g.band(nickel,q(.403*s,-.137,.044),-.046,.046,.252,0,.011,n*2,lateral)
    g.box(iron,q(.451*s,-.091,.021),[.117,.366,.464],.019)
    g.pipe(black,q(s*.104,-.161,.205),q(s*.103,-drop,.201),.019,n>>1)
  }
  g.band(lead,q(0,-drop,.202),-.066,.079,.124,0,.014,n*2,front)
  g.band(iron,q(0,-drop,.202),-.102,.096,.076,0,.009,n,front)
  sector(g,bronze,q(0,-drop-.247,.202),[[-.047,.097],[-.05,.151],[-.029,.178],
    [.032,.176],[.044,.156],[.038,.097]],n*2,front,.997,5.99)
  g.pipe(lead,q(0,-drop-.105,.202),q(.049,-drop-.192,.212),.043,n)
  g.pipe(steel,q(.081,-drop-.147,.205),q(.132,-drop-.309,.203),.016,n)
  if(fine){
    coil(b,q(0,-.137,.044),lateral,.227,-.266,.274,14,.017,lead)
    boltSet(g,q(0,0,.3065),.877,.269,.016)
  }
}

// Open retaining wall. A deep gantry runs out past the dry bench, with
// a high side arrester connected to the tank behind the transfer pit.
function quarry(b:Bench){
  const {g,m,n,fine}=b
  pavers(b,-1.929,-1.337,3.783,3.082,5,5)
  pavers(b,1.86,-.273,3.793,5.318,7,8)
  pavers(b,-.401,1.341,.727,2.269,1,5)
  cast(g,slag,[1.862,1.427,-2.381],front,3.981,2.692,.484,fine,{ties:[4,3],pitch:.134})
  cast(g,basalt,[-2.216,.591,-2.463],front,3.164,.986,.426,fine,{ties:[4,1],pitch:.113})
  reservoir(b,[-2.174,.097,-1.751],1.87,0)
  g.box(m.frame,[2.094,1.528,-1.698],[2.263,2.836,.873],.061)
  for(let j=0;j<3;j++){
    const x=1.376+j*.704
    louvre(b,[x,1.851,-1.241],.569,.777,11)
    locker(b,[x,.911,-1.235],.641,.741,'BAY '+(j+1))
  }
  // High-voltage stack at the weather edge, inside the service wall.
  g.box(lead,[3.396,.639,-.035],[1.078,1.114,1.083],.071)
  stack(b,[3.396,1.193,-.035],vertical,.446,3.571,10,umber,true)
  for(const x of [-3.662,-.418]){
    cast(g,slag,[x,1.832,2.109],front,.584,3.557,.74,fine,{ties:[1,4],batter:[.123,.027],lot:183,pitch:.113})
    cast(g,marl,[x,1.848,-1.836],front,.623,3.532,.717,fine,{ties:[1,5],batter:[.079,.046],lot:911,pitch:.12})
    g.box(lead,[x,3.571,-.056],[.398,.294,5.249],.022)
    g.box(iron,[x,3.762,-.019],[.481,.103,5.368],.021)
    g.box(steel,[x,3.833,-.002],[.16,.079,5.191],.013)
  }
  for(const z of [-2.322,.043,1.961]){
    g.box(graphite,[-2.038,3.91,z],[3.801,.262,.299],.021)
    g.box(iron,[-2.035,4.067,z],[3.876,.112,.353],.017)
    for(const s of sides){
      g.beam(lead,[-2.034+s*1.63,3.653,z],[-2.035+s*.497,4.592,z],.144,.137,.013)
      g.beam(iron,[-2.035+s*.499,4.594,z],[-2.033,3.912,z],.093,s<0?.092:.077,.009)
    }
  }
  for(const s of sides)g.box(m.panel,[-2.032+s*.459,4.598,-.162],[.136,.162,4.671],.016)
  winch(b,-2.081,3.871,.041,.906)
  g.box(iron,[-2.052,3.731,2.374],[3.684,.583,.219],.033)
  g.box(black,[-2.053,3.728,2.563],[3.553,.499,.241],.019)
  fascia(b,[-2.024,3.743,2.698],3.36,.416,'TRACTION  6',black,wick)
  // Return hose for the hydraulic drive, fixed to a sliding carriage.
  b.tube(lead,[[-3.716,.49,2.044],[-3.722,3.251,2.212],[-3.367,3.884,2.318]],.066,.151)
  g.box(iron,[1.589,2.913,-.044],[3.244,.367,3.914],.038)
  g.box(m.panel,[1.408,3.091,-.134],[3.114,.117,4.283],.019)
  for(let i=0;i<8;i++)g.box(lead,[.104+i*.394,3.16,-.038],[.074,.063,3.913],.011)
  riser(b,2.544,-1.254,.087,4.287,.133,-1.731,wire)
  g.band(black,[2.544,4.233,-1.254],-.112,.191,.213,0,.013,n*2,vertical)
  const p:V=[-1.542,4.001,-1.868],e:V=[2.531,4.273,-1.256]
  strand(g,gum,bezier(p,[.282,4.834,-1.823],[1.287,3.822,-1.523],e,fine?29:12),.034)
  b.tube(lead,[[2.543,4.377,-1.254],[2.548,4.749,-1.264],[3.397,4.773,-1.263],[3.397,4.762,-.029]],.054,.167)
  ring(b,[3.396,4.687,-.035],vertical,.376,.037,iron)
  g.box(lead,[-3.651,1.582,2.166],[.503,.997,.181],.013)
  g.box(black,[-3.652,1.593,2.269],[.432,.831,.074],.011)
  gauge(b,[-3.659,1.719,2.324],.159,.558)
  vernier(b,[-3.659,1.387,2.312],.103,.199)
  tag(b,[-3.659,1.98,2.306],.396,.062,'LIFT')
  g.box(black,[-.431,1.472,2.134],[.346,.926,.143],.017)
  louvre(b,[-.433,1.244,2.211],.269,.314,6)
  handwheel(b,[-.421,1.673,2.253],front,.208,.725,redoxide,false)
  for(const x of [-3.663,-.423]){
    g.box(iron,[x,.427,2.096],[.499,.623,.213],.019)
    g.box(m.inlay,[x,.445,2.216],[.447,.466,.089],.017)
    for(let j=0;j<5;j++){
      const u=x-.144+j*.072
      g.beam(lead,[u,.263,2.251],[u,.631,2.25],.024,.041,.006)
    }
    if(fine)boltSet(g,[x,.445,2.2605],.402,.386,.013)
  }
  for(const x of [1.066,2.533]){
    g.box(iron,[x,3.225,-.671],[.786,.203,1.374],.019)
    g.box(black,[x,3.331,-.674],[.673,.047,1.261],.006)
    for(let j=0;j<9;j++)g.box(lead,[x,3.367,-1.204+j*.13],[.689,.052,.094],.007)
  }
  g.box(lead,[1.643,2.897,1.896],[2.349,.229,.227],.021)
  tag(b,[1.646,2.878,2.0095],2.117,.191,'PORCELAIN')
  pendant(b,[1.729,2.541,.588],2.316,2.923)
  pendant(b,[-2.109,3.181,1.973],2.181,3.912,false)
  if(fine)for(const x of [-.418,-3.662]){
    weep(g,[x,3.381,2.1089],[.016,-1.162,0],Z,.112)
    scuff(g,[x-.181,.384,2.1089],[x+.129,.458,2.1089],Z,.034)
  }
}

// The hoist lives inside a frost hood. Independent desiccant trap, heated
// service desk and sheltered pallet lane. Only the pallet opening is full height.
function dewar(b:Bench){
  const {g,m,n,fine}=b
  pavers(b,-.091,-1.198,7.632,2.803,9,4,14)
  pavers(b,1.452,1.248,4.427,2.083,6,4,39)
  cast(g,basalt,[0,1.884,-2.273],front,7.833,3.559,.412,fine,{ties:[7,3],lot:49,pitch:.181})
  g.box(iron,[-3.688,1.821,-.047],[.434,3.541,5.028],.059)
  g.box(lead,[3.553,1.803,-.46],[.401,3.493,4.171],.047)
  g.box(m.inlay,[-.144,3.543,-.204],[7.389,.457,4.531],.051)
  g.loft(m.panel,[[-3.958,.396,1.923,.173,3.794],[-3.512,.748,2.229,.163,3.789],
    [-.475,.723,2.211,.148,3.773],[.307,.302,1.885,.094,3.604]],[0,0,-.117])
  g.box(iron,[-.428,1.719,1.609],[.443,3.199,.879],.024)
  for(const x of [-3.636,-.459]){
    g.box(lead,[x,1.752,2.164],[.447,3.278,.631],.03)
    g.box(black,[x,1.739,2.469],[.343,2.913,.118],.026)
    g.box(nickel,[x,1.736,2.526],[.192,2.811,.049],.017)
    g.box(m.inlay,[x,1.737,2.557],[.117,2.664,.034],.006)
    for(let j=0;j<3;j++)g.box(arc,[x,1.047+j*.692,2.574],[.034,.579,.012],.004)
  }
  g.box(m.frame,[-2.027,3.417,2.234],[3.72,.688,.623],.057)
  for(let k=0;k<3;k++)g.box(k===0?iron:steel,[-2.018,2.873+k*.087,2.232],[3.013,.081,.407],.011)
  fascia(b,[-2.006,3.421,2.583],2.217,.438,'DRY LOAD',lead,arc)
  for(const x of [-3.427,-.628])purge(b,x,3.453,2.551,.438,.424)
  winch(b,-2.047,3.28,-.632,.446)
  for(const x of [-2.516,-1.559])g.box(iron,[x,3.248,-.353],[.14,.289,3.709],.011)
  for(let i=0;i<6;i++){
    const z=-2.071+i*.697
    g.box(m.frame,[-3.91,1.942,z],[.162,3.362,.487],.044)
    g.box(steel,[-3.965,2.238,z],[.147,1.681,.183],.016)
  }
  reservoir(b,[2.153,.098,-1.737],1.464,1)
  for(const x of [-3.096,-1.939,-.787]){
    g.box(lead,[x,1.507,-1.884],[1.081,2.876,.54],.036)
    purge(b,x,2.282,-1.577,.871,.764)
    for(let i=0;i<2;i++)locker(b,[x,.713+i*.63,-1.591],.937,.561,'R'+(3+i),m.frame)
  }
  g.loft(m.frame,[[3.332,1.81,1.973,.234],[3.894,1.621,1.933,.141],
    [4.174,1.291,1.599,.139]],[1.916,0,-.376],vertical)
  for(const x of [1.041,2.869]){
    const p:V=[x,4.047,-.671]
    g.band(lead,p,-.057,.406,.681,0,.031,n*2,vertical)
    g.band(black,p,.369,.507,.704,0,.017,n*2,vertical)
    g.band(m.panel,p,.476,.833,.61,0,.061,n*2,vertical)
    g.band(iron,p,.799,.913,.577,0,.017,n*2,vertical)
    g.band(gum,p,.886,.967,.493,0,.009,n*2,vertical)
    for(let k=0;k<7;k++){
      const z=-.671+(k-3)*.137
      g.box(steel,[x,5.016,z],[2*Math.sqrt(.542**2-(z+.671)**2),.034,.11],.006)
    }
    b.tube(iron,[[x,4.554,-.531],[x,4.474,.617],[x,3.924,1.046]],.124,.216)
  }
  g.box(m.panel,[2.042,2.981,1.794],[2.732,.744,.391],.037)
  for(const x of [.943,3.336])
    g.box(iron,[x,2.372,1.753],[.211,1.154,.247],.029)
  g.box(m.frame,[2.1,2.635,1.857],[2.469,.141,.152],.011)
  fascia(b,[2.053,2.983,2.038],2.246,.314,'ARC  SERVICE',m.inlay,nacre)
  // Condensate screen and paired frost drains follow the hood's top flat.
  g.box(lead,[-1.954,4.521,.483],[2.314,.189,1.363],.017)
  g.box(black,[-1.958,4.631,.479],[2.128,.061,1.213],.019)
  for(let j=0;j<19;j++){
    const x=-2.921+j*.106
    g.box(j%3===0?steel:iron,[x,4.671,.484],[.073,.049,1.264],.007)
  }
  for(const x of [-3.38,-.567]){
    b.tube(lead,[[x,4.201,-1.411],[x,4.608,-1.303],[x,4.654,.057],[x,4.508,1.676]],.063,.147)
    for(const z of [-.911,-.371,.761])g.band(nickel,[x,4.596,z],-.051,.049,.104,0,.011,n,front)
  }
  for(const x of [-2.941,-1.833,-.724]){
    g.box(lead,[x,3.977,2.089],[.91,.369,.117],.033)
    purge(b,x,3.973,2.156,.769,.278)
  }
  for(const x of [.948,3.336]){
    g.box(lead,[x,2.427,1.854],[.214,.627,.093],.017)
    g.box(black,[x,2.408,1.905],[.152,.489,.042],.013)
    g.box(arc,[x,2.491,1.926],[.047,.247,.012],.004)
    if(fine)for(const s of sides)socketHead(g,[x+s*.051,2.234,1.926],Z,.011)
  }
  for(const z of [-1.619,-.302,1.037]){
    g.box(black,[-3.96,.703,z],[.189,.717,.826],.051)
    for(let k=0;k<7;k++)g.box(m.inlay,[-4.029,.451+k*.086,z],[.057,.046,.734],.009)
  }
  pendant(b,[1.986,2.482,.445],1.853,3.554,true)
  pendant(b,[-2.022,2.582,1.711],1.819,3.223,false)
  if(fine){
    for(const x of [-3.639,-.457]){
      boltSet(g,[x,1.741,2.528],.267,2.732,.013)
      weep(g,[x+.132,3.056,2.5279],[.013,-.867,0],Z,.036,13)
    }
  }
}

// Test yard under a capacitor crown. The dark, raked canopy shades only the
// ledger. An overhead pair of busbars leaves the incoming stock unobstructed.
function crown(b:Bench){
  const {g,m,n,fine}=b
  pavers(b,.002,-1.395,7.119,3.197,8,4,53)
  pavers(b,1.493,1.118,4.51,1.824,6,3,54)
  const c:V=[-2.06,0,-1.858]
  g.band(black,c,.098,.419,1.057,0,.038,n*3,vertical)
  g.band(iron,c,.394,.564,1.127,0,.027,n*3,vertical)
  g.turn(m.frame,c,[[.443,0],[.443,.987],[.62,.927],[.819,.682],[2.129,.689],
    [2.267,.957],[2.45,.939],[2.467,0]],n*3,vertical)
  g.band(lead,c,2.357,2.522,.978,0,.043,n*3,vertical)
  for(let j=0;j<7;j++){
    const a=tau*j/7
    const q=add(c,[.719*Math.sin(a),2.522,.719*Math.cos(a)])
    stack(b,q,vertical,.234,1.673,6,khaki)
    g.band(steel,q,1.633,1.808,.08,0,.008,n,vertical)
  }
  g.band(iron,c,4.319,4.513,.952,0,.026,n*3,vertical)
  g.band(lead,c,4.462,4.768,.411,0,.026,n*2,vertical)
  g.band(nickel,c,4.687,4.897,.316,0,.027,n*2,vertical)
  for(let k=0;k<7;k++){
    const y=.786+k*.206
    g.band(k%2===0?wire:lead,c,y,y+.14,.744,.648,.023,n*3,vertical)
  }
  for(const x of [-3.625,-.492]){
    const post=x< -2?.108:-1.127
    cast(g,sandcrete,[x,1.924,post],front,.517,3.656,.819,fine,
      {ties:[1,5],batter:[.073,.092],lot:x*147,pitch:.14})
    g.box(lead,[x,3.818,post-.431],[.44,.196,1.077],.014)
    g.box(iron,[x,3.743,-.247],[.41,.212,1.525],.016)
    g.beam(m.frame,[x,2.347,post-.172],[x,3.69,.384],.207,.302,.017)
    g.band(iron,[x,1.934,post-.019],-.071,.133,.161,0,.009,n,front)
    g.box(gum,[x,1.237,post+.014],[.29,.197,.116],.017)
    tag(b,[x,1.237,post+.072],.246,.078,'HV')
  }
  for(const z of [-.208,.204]){
    g.box(m.frame,[-2.089,3.885,z],[3.829,.209,.157],.018)
    g.box(bronze,[-2.095,3.937,z+.09],[3.759,.073,.073],.009)
  }
  winch(b,-2.026,3.739,.129,.808)
  bellows(b,[[-3.609,3.865,.147],[-3.114,3.211,.141],[-2.779,3.204,.133],[-2.349,3.697,.117]],.047,.174)
  cast(g,sandcrete,[1.981,1.478,-1.978],front,3.673,2.768,.468,fine,
    {ties:[4,3],batter:[.261,-.169],lot:351,pitch:.101})
  cast(g,slag,[3.593,1.406,1.319],front,.542,2.631,3.594,fine,{ties:[1,4],batter:[.071,.087],lot:31})
  g.box(m.inlay,[2.223,1.32,-1.636],[2.709,2.414,.666],.022)
  for(let k=0;k<3;k++){
    const x=1.284+.877*k
    g.box(lead,[x,1.142,-1.283],[.862,.101,.652],.017)
    chute(b,[x,1.191,-1.212],.637,.743,.533,9,umber)
    locker(b,[x,.695,-1.288],.81,.682,'B'+(23+k),lead)
  }
  for(const x of [.779,2.063,3.554]){
    g.beam(iron,[x,2.642,-2.34],[x,2.453,1.921],.181,.133,.014)
    g.beam(lead,[x,2.671,-1.842],[x,3.278,-.524],.149,.109,.017)
    g.beam(lead,[x,3.287,-.515],[x,2.427,1.819],.117,.136,.009)
  }
  g.loft(graphite,[[-2.336,1.69,.193,.103,0,2.854],[-.523,1.733,.151,.071,0,3.356],
    [2.31,1.864,.098,.044,0,2.468]],[2.048,0,0],front)
  for(let j=0;j<10;j++){
    const x=.587+j*.331
    g.beam(lead,[x,3.499,-.478],[x,2.567,2.257],.049,.034,.004)
    g.beam(lead,[x,3.499,-.478],[x,3.049,-2.282],.039,.036,.003)
  }
  g.box(iron,[2.043,2.417,2.253],[3.621,.238,.141],.021)
  fascia(b,[2.427,2.441,2.381],2.677,.383,'TRACTION',black,khaki)
  hanging(b,[1.315,2.462,2.273],.732,.651,.039,sack,26,.929,.129)
  b.tube(wire,[[-2.048,4.773,-1.851],[-.618,4.852,-1.381],[.698,3.093,-1.432]],.068,.213)
  g.band(iron,[.623,3.142,-1.449],-.199,.257,.198,0,.019,n*2,vertical)
  g.band(black,[.636,3.216,-1.461],-.111,.112,.209,0,.019,n*2,vertical)
  // The inner fly roof intercepts the prevailing grit. Captive brass
  // tabs attach the sacrificial contact strips to the heavier weather blade.
  for(const x of [.79,2.221,3.287]){
    g.box(lead,[x,3.518,-.472],[.876,.086,.497],.017)
    purge(b,x,3.487,-.216,.723,.218)
    g.beam(iron,[x,3.47,-.294],[x,2.657,2.083],.073,.162,.019)
    if(fine){
      for(let i=0;i<6;i++)socketHead(g,[x,3.504-.1271*i,-.293+.377*i],Y,.014)
    }
  }
  for(const x of [-3.625,-.492]){
    const z=x< -2?.108:-1.127
    g.box(m.inlay,[x,2.036,z+.086],[.351,.818,.217],.023)
    g.band(lead,[x,2.168,z+.168],-.088,.129,.138,0,.012,n*2,front)
    g.band(black,[x,2.168,z+.298],-.01,.035,.086,0,.007,n*2,front)
    tag(b,[x,1.769,z+.1945],.302,.094,'FALL')
    g.box(lead,[x,.671,z+.036],[.363,.572,.163],.017)
    louvre(b,[x,.684,z+.114],.271,.472,7)
    if(fine)boltSet(g,[x,2.039,z+.1945],.299,.717,.013)
  }
  for(let j=0;j<5;j++){
    const y=1.084+j*.376
    g.box(lead,[3.602,y,1.297],[.321,.216,.169],.011)
    g.box(iron,[3.593,y,1.389],[.248,.176,.064],.006)
  }
  b.tube(black,[[3.573,1.076,1.381],[3.763,1.113,1.548],[3.763,2.396,1.55],[3.566,2.554,1.316]],.041,.087)
  pendant(b,[2.102,2.229,.414],1.712,3.093)
  pendant(b,[-1.944,3.146,-.107],1.971,3.823,false)
}

export function depot(b:Bench){
  if(b.theme==='alpine')quarry(b)
  else if(b.theme==='ice')dewar(b)
  else crown(b)
  bridge(b)
  assay(b)
}
