import {metal,milled,press} from '../../../port/metalwork'
import {add,Y,Z,tau,type V,type Axes} from '../../../vessel/geometry'
import {lateral,vertical,front,shade,socketHead,sides,steel} from '../form.ts'
import {cast,marl,slag,basalt} from '../mineral.ts'
import {scuff,weep} from '../wear.ts'
import {black,iron,bronze,gum,boltSet,sector,type Bench} from '../kiosk/fixtures.ts'
import {lead,japanned,pitch,oak,bone,wick,arc,vermilion,nickel,tag,handwheel,
  gauge,coil,rubbedTop} from './hardware.ts'
import {flax,indigo,sack,beet,salt,linen,hanging,roll} from './textiles.ts'
import {clog} from './clogs.ts'
import {sandcrete,dark,char,cement,pavers,gutter,pendant,fascia,riser,purge,locker} from './yards.ts'

const west:Axes=[[-1,0,0],Z,Y]
const verdigris=metal.enamel(0x43554f),pool=metal.ceramic(0x586965)
const blued=metal.satin(0x475760),copper=metal.satin(0x87604a)
const opal=metal.glass(0x395458),jar=metal.glass(0x62513a)
const brick=metal.grit(0x773d2b)

// Token press and a short stack of blank seals. The steel jaw under the
// lever sits open over the last die, with a used tally book under its lip.
function tokens(b:Bench,[x,y,z]:V){
  const {g,n,fine}=b,o:V=[x,y,z],p=(a:number,v:number,d:number)=>add(o,[a,v,d])
  g.box(gum,p(0,.017,0),[.392,.034,.266],.009)
  g.loft(iron,[[.027,.183,.124,.019],[.066,.154,.108,.023],
    [.131,.138,.101,.019,-.016,.014]],[x,y,z],vertical)
  g.box(lead,p(0,.177,-.056),[.309,.122,.141],.019)
  g.band(black,p(.019,.201,.006),-.14,.139,.08,0,.007,n*2,lateral)
  g.band(steel,p(.018,.201,.006),-.177,.17,.03,0,.004,n,lateral)
  g.box(bone,p(0,.149,.054),[.246,.022,.12],.004)
  for(const s of sides){
    g.beam(japanned,p(.166*s,.196,.006),p(.169*s,.358,.149),.024,.031,.003)
    g.band(bronze,p(.163*s,.197,.006),-.019,.019,.043,0,.003,n,lateral)
  }
  g.band(gum,p(0,.358,.149),-.197,.197,.023,0,.002,n,lateral)
  g.band(vermilion,p(0,.358,.149),-.077,.077,.024,.02,.001,n,lateral)
  g.box(black,p(0,.062,.112),[.239,.057,.028],.004)
  tag(b,p(0,.062,.126),.21,.033,'CLAIM')
  g.box(pitch,p(.305,.012,.016),[.177,.025,.252],.008)
  for(let k=0;k<3;k++){
    const q=p(.307,.0234,-.058+k*.074)
    g.band(nickel,q,-.002,.087,.009,0,.002,n,vertical)
    for(let i=0;i<(fine?5-k:2);i++){
      const h=fine?.011:.022
      g.band(k===1?bronze:steel,q,.001+i*h,.001+(i+1)*h,.032,.014,.0008,n,vertical)
    }
  }
  if(fine){
    for(let k=0;k<11;k++){
      g.box(k%2===1?lead:iron,p(-.108+.019*k,.16,.081),[.012,.0009,.017],.0002)
      g.box(k%2===0?black:iron,p(-.107+.019*k,.1597,.105),[.012,.0013,.005])
    }
    for(const s of sides)socketHead(g,p(.173*s,.034,.113),Y,.008)
    for(let k=0;k<12;k++){
      const z=.126-k*.021
      g.box(k===1?indigo:sack,p(-.31+.004*Math.sin(k*.99),.0055+k*.009,z),[.172,.011,.162],.003)
    }
  }else g.box(indigo,p(-.299,.029,.01),[.171,.058,.201],.009)
}

function salts(b:Bench,p:V,count:number){
  const {g,n,fine}=b
  for(let j=0;j<count;j++){
    const q=add(p,[j*.128,0,.023*Math.sin(j*2.29)])
    const h=.231+.037*Math.sin(4.23*j)
    g.turn(j%3===1?pool:jar,q,[[0,0],[0,.043],[.016,.052],[h-.073,.052],
      [h-.046,.031],[h-.013,.031],[h-.013,0]],n,vertical)
    g.band(j%2===1?bronze:lead,q,h-.026,h,.038,0,.002,n,vertical)
    g.band(j===2?brick:flax,q,.046,.116,.053,.047,.001,n,vertical)
    if(fine)tag(b,add(q,[0,.081,.051]),.064,.044,j===2?'LIME':'LYE')
  }
}

// Keep x 1.084..2.156 and z .912..1.658 on the top for the bar mill.
// The wear slab and worktop share their finished height in all three shops.
function till(b:Bench){
  const {g,fine,n,m,theme}=b
  if(theme==='alpine'){
    cast(g,slag,[.286,.511,1.564],front,2.287,.85,.713,fine,{ties:[4,2],batter:[-.202,-.062],lot:71,pitch:.105})
    cast(g,basalt,[2.46,.498,1.618],front,1.015,.86,.674,fine,{ties:[2,3],batter:[-.106,.011],lot:37})
    g.box(japanned,[1.113,.631,1.056],[3.771,.573,.301],.023)
    for(let i=0;i<9;i++){
      const a=-.608+i*.222
      g.box(shade(oak,.823+.161*Math.cos(i)),[a,.499,1.594],[.217,.734,.068],.006)
      if(fine)for(const s of sides)socketHead(g,[a,.499+s*.301,1.628],Z,.008)
    }
    g.box(lead,[1.153,.936,1.254],[4.218,.089,1.034],.017)
    g.box(oak,[1.158,.992,1.253],[4.202,.042,1.011],.008)
    rubbedTop(b,[.475,1.013,1.216],1.098,.848,23)
    hanging(b,[.468,1.014,1.756],.346,.481,.022,salt,71,.89,.064)
    b.tube(iron,[[2.143,.634,1.591],[2.143,.627,1.817],[2.879,.627,1.817],[2.879,.631,1.584]],.024,.068)
    hanging(b,[2.503,.645,1.817],.423,.397,.032,indigo,14,1.09,.052)
  } else if(theme==='ice'){
    g.loft(lead,[[.103,1.801,.314,.084],[.246,1.922,.357,.072],
      [.831,1.993,.421,.13],[.937,1.964,.419,.113]],[1.212,0,1.24],vertical)
    g.box(m.inlay,[1.217,.574,1.611],[3.807,.592,.097],.028)
    for(let i=0;i<5;i++){
      const x=-.196+.701*i
      locker(b,[x,.574,1.676],.663,.511,'B '+(51+i),i===3?blued:iron,i!==3)
    }
    g.box(black,[1.219,.949,1.245],[4.084,.096,1.012],.029)
    g.box(steel,[1.219,.993,1.245],[4.08,.04,1.006],.012)
    g.box(lead,[1.222,.929,1.751],[3.864,.091,.031],.006)
    g.box(arc,[1.228,.922,1.767],[3.719,.021,.007],.002)
  }else{
    for(const x of [-.535,1.046,2.84])
      cast(g,sandcrete,[x,.517,1.706],front,.492,.842,.901,fine,{ties:[1,3],batter:[.062,-.061],lot:78})
    g.box(dark,[1.168,.530,1.152],[3.571,.756,.216],.036)
    g.box(iron,[1.206,.889,1.256],[4.043,.101,.94],.012)
    for(let i=0;i<5;i++){
      const x=-.422+.805*i
      g.box(shade(cement,.855+.19*Math.sin(i*14)),[x,.974,1.256],[.802,.078,.99],.011)
    }
    // Small linked clay water traps below the reclaimed stone counter.
    for(let j=0;j<2;j++)for(let i=0;i<4;i++){
      const q:V=[-.132+.241*i+j*1.641,.102,1.434]
      g.turn(i===2?brick:m.panel,q,[[0,0],[0,.07],[.032,.101],[.452,.113],
        [.549,.082],[.565,.041],[.605,.041],[.613,.057],[.633,.058],[.633,0]],n,vertical)
      g.band(copper,q,.612,.734,.042,0,.003,n,vertical)
      g.band(iron,q,.403,.454,.118,.107,.002,n,vertical)
      if(fine)g.band(sack,q,.331,.357,.115,.098,.002,n,vertical)
    }
  }
  tokens(b,[-.194,1.013,1.269])
  // Bath shoe pair set out to loan and a numbered receipt.
  for(const s of sides)clog(b,[.648+s*.093,1.013,1.405],-.123+s*.042,16)
  linen(b,[2.613,1.013,1.224],.571,.548,4,theme==='badlands'?sack:flax,18,.066)
  roll(b,[2.585,1.382,1.214],.107,.433,indigo,8)
  g.box(black,[2.784,1.07,1.643],[.463,.121,.081],.011)
  tag(b,[2.784,1.065,1.6835],.421,.092,'LINEN')
}

function boiler(b:Bench,x:number,z:number,r:number,tall:number){
  const {g,fine,n,m}=b,p:V=[x,.094,z]
  const wall:V=[x,tall*.56,z+r]
  g.band(pitch,p,0,.172,r*.91,0,.016,n*2,vertical)
  g.turn(m.frame,p,[[.091,0],[.092,r*.76],[.148,r*.91],[.279,r],
    [tall-.308,r],[tall-.216,r*.953],[tall-.126,r*.751],[tall-.056,r*.447],[tall-.054,0]],n*3,vertical)
  for(const q of [.191,.741]){
    const y=tall*q
    g.band(iron,p,y-.09,y+.072,r*1.034,r*.986,.008,n*2,vertical)
    g.band(copper,p,y-.064,y+.053,r*1.044,r*.968,.006,n*2,vertical)
    if(fine)for(let j=0;j<18;j++){
      const t=tau*j/18,u=Math.sin(t),v=Math.cos(t)
      socketHead(g,add(p,[r*1.039*u,y,r*1.039*v]),[u,0,v],.011)
    }
  }
  g.band(lead,wall,-.09,.044,r*.516,0,.014,n*2,front)
  g.band(black,wall,.028,.088,r*.435,0,.008,n*2,front)
  gauge(b,add(wall,[0,0,.111]),r*.394,.686)
  handwheel(b,[x,tall*.307,z+r+.04],front,r*.363,.562,vermilion)
  g.band(steel,[x,tall*.307,z+r],-.03,.15,r*.093,0,.004,n,front)
  for(const s of sides){
    const u=x+s*.752*r
    b.tube(bronze,[[u,tall*.359,z+.527*r],[u,tall*.359,z+1.115*r],
      [u,tall*.708,z+1.115*r],[u,tall*.708,z+.513*r]],.026,.054)
    for(const f of [.379,.661])
      g.band(nickel,[u,tall*f,z+1.115*r],-.045,.046,.043,0,.005,6,vertical)
    g.band(opal,[u,tall*.54,z+1.115*r],-.101*tall,.103*tall,.038,0,.003,n,vertical)
  }
  g.band(lead,p,tall-.111,tall+.16,r*.271,0,.014,n*2,vertical)
  g.band(iron,p,tall+.11,tall+.195,r*.368,0,.007,n*2,vertical)
  if(fine)coil(b,p,vertical,r+.011,.237,.421,3,.022,copper)
}

// Towel cubbies cut into the back of the teller bay. The left side opens onto
// the clear dry passage. No figures or silhouettes are used as shop signage.
function stores(b:Bench,x:number,z:number){
  const {g,fine,m}=b
  g.box(m.frame,[x,1.342,z],[1.593,2.476,.231],.026)
  for(const s of sides)g.box(lead,[x+s*.794,1.301,z+.252],[.068,2.417,.624],.009)
  for(let k=0;k<4;k++){
    const y=.426+k*.537
    g.box(iron,[x,y-.023,z+.28],[1.611,.046,.567],.005)
    if(k===0){
      for(let i=0;i<3;i++)locker(b,[x+(i-1)*.497,y+.221,z+.47],.47,.443,'W'+(31+i),i===1?lead:m.panel)
    }else if(k===1){
      linen(b,[x-.313,y,z+.313],.651,.387,4,indigo,84,.087)
      salts(b,[x+.154,y,z+.382],5)
    }else if(k===2){
      for(let j=0;j<6;j++)
        roll(b,[x-.632+j*.251,y+.119,z+.326],.119,.336,j%2?salt:flax,j)
    }else{
      salts(b,[x-.641,y,z+.259],6)
      linen(b,[x+.454,y,z+.264],.426,.417,4,sack,901,.062)
    }
    if(fine)for(const s of sides)socketHead(g,[x+s*.733,y-.023,z+.5635],Z,.008)
  }
  if(fine)for(const s of sides)
    weep(g,[x+s*.793,2.376,z+.564],[.004,-1.127,0],Z,.044,23)
}

function passage(b:Bench,z:number,top:number){
  const {g,fine,m}=b
  // Closed service door beyond the documented entry path.
  milled(g,black,[-2.247,1.347,z],1.519,2.625,.149,.143,.028,fine?6:2)
  milled(g,m.frame,[-2.247,1.343,z+.097],1.389,2.519,.091,.119,.013,fine?6:2)
  press(g,iron,[-2.247,1.645,z+.138],[[-.017,.818,.51,.13],[.043,.786,.484,.134],
    [.058,.728,.429,.116,nickel],[.051,.652,.363,.109],[.015,.642,.347,.091]],fine?7:2)
  milled(g,opal,[-2.247,1.644,z+.164],.684,.394,.061,.098,.009,fine?7:2)
  g.box(lead,[-2.247,.448,z+.15],[1.231,.442,.023],.008)
  b.tube(nickel,[[-1.754,.952,z+.14],[-1.754,.952,z+.25],[-1.754,1.47,z+.25],[-1.754,1.47,z+.14]],.022,.043)
  g.box(black,[-2.247,2.207,z+.153],[.802,.207,.034],.008)
  tag(b,[-2.247,2.207,z+.17],.762,.173,'WASH')
  g.box(m.frame,[-2.247,top-.135,z+.049],[1.72,.24,.219],.022)
  if(fine)boltSet(g,[-2.247,.448,z+.1615],1.147,.371,.011)
}

// Gravity-fed sulphur spring. The concrete legs are tapered to carry a single
// offset collector roof. The spill rail and both brass drops remain exposed.
function springs(b:Bench){
  const {g,m,n,fine}=b
  pavers(b,0,-.307,7.454,4.086,12,7)
  gutter(b,0,1.865,7.454,.258)
  pavers(b,0,2.264,7.454,.54,9,1,19)
  cast(g,slag,[0,1.642,-2.003],front,7.311,3.241,.312,fine,{ties:[6,3],lot:153,pitch:.149})
  g.box(verdigris,[-1.31,2.876,-.068],[.426,1.221,4.236],.039)
  g.box(lead,[-1.319,1.273,-1.673],[.468,2.451,.721],.039)
  for(const x of [-3.459,-1.329]){
    cast(g,marl,[x,1.674,2.087],front,.619,3.244,x< -2?4.307:.872,fine,{ties:[1,4],batter:[.134,.041],lot:x*371,pitch:.088})
    g.box(lead,[x,2.997,2.116],[.492,.486,.131],.013)
    purge(b,x,2.991,2.191,.37,.308)
  }
  cast(g,basalt,[3.556,1.751,.692],front,.511,3.408,2.86,fine,{ties:[1,3],batter:[.129,.012],lot:12})
  g.box(lead,[-.565,3.252,-.259],[6.297,.299,4.092],.024)
  g.loft(iron,[[-3.83,.126,2.372,.054,3.388],[-3.44,.139,2.461,.054,3.406],
    [.885,.193,2.462,.082,3.663],[2.27,.122,2.467,.061,3.761]],[0,0,.126])
  for(const x of [-3.49,-1.362,.219,1.874]){
    const y=3.606+.061*x
    g.box(lead,[x,y,.059],[.071,.31,5.109],.013)
    g.beam(m.frame,[x,3.184,1.185],[x,y-.114,2.519],.183,.118,.009)
    g.box(nickel,[x,y-.053,2.612],[.151,.277,.037],.009)
    if(fine)boltSet(g,[x,y-.053,2.6305],.094,.203,.012)
  }
  b.tube(iron,[[-3.607,.327,2.224],[-3.607,3.389,2.224],[-3.607,3.649,2.601],
    [2.182,3.976,2.601]],.073,.115)
  g.box(lead,[.157,3.264,2.146],[4.231,.348,.224],.019)
  fascia(b,[.23,3.118,2.301],4.011,.51,'DEEPWELL  BATHS',verdigris,wick)
  hanging(b,[-.552,2.912,2.257],.54,.481,.039,indigo,47,.966,.079)
  hanging(b,[.017,2.885,2.253],.508,.371,.045,salt,12,.911,.062)
  for(let i=0;i<5;i++){
    const x=.814+i*.454
    g.box(iron,[x,3.429,-.948],[.068,.497,2.511],.009)
  }
  // Collector header turns down into the back of the deepwell cylinder.
  boiler(b,2.533,-.96,.686,2.938)
  b.tube(copper,[[2.533,3.045,-.96],[2.533,4.211,-.96],[1.938,4.211,-.96],[1.938,3.674,-.96]],.132,.188)
  g.band(iron,[2.533,4.064,-.96],-.093,.028,.187,0,.014,n*2,vertical)
  riser(b,3.349,-1.343,.091,4.52,.117,-2.025,copper)
  g.band(lead,[3.349,4.487,-1.343],-.031,.108,.209,0,.011,n*2,vertical)
  g.band(black,[3.349,4.502,-1.343],.057,.116,.171,0,.005,n,vertical)
  b.tube(steel,[[3.349,3.877,-1.343],[3.349,3.877,-.966],[2.537,3.877,-.966]],.066,.113)
  for(const s of sides)riser(b,-.638+s*.208,-1.737,.079,3.363,.081,-2.014,s<0?copper:lead)
  stores(b,.729,-1.936)
  passage(b,-1.991,2.87)
  for(const s of sides){
    const x=-2.255+s*.664
    if(s===1){
      b.tube(bronze,[[x,.103,1.248],[x,.874,1.248],[x,.874,1.735],[x,.177,1.773]],.037,.099)
      continue
    }
    b.tube(bronze,[[x,.525,-1.991],[x,.525,.23],[x,.874,.512],[x,.874,1.735],[x,.177,1.773]],.037,.099)
  }
  // On the outer passage a sluice screen and hosedown apron serve the
  // maintenance stair. Broken planes follow the joints between the castings.
  for(let i=0;i<4;i++){
    const z=-1.64+i*.988
    cast(g,shade(slag,.877+.041*i),[-3.792,1.622,z],west,.963,2.771,.196,fine,
      {ties:[1,3],lot:31+i,pitch:.107})
    if(fine){
      for(const y of [.553,1.969]){
        socketHead(g,[-3.792,y,z-.391],[-1,0,0],.027)
        weep(g,[-3.792,y,z-.39],[0,-.278,.019],[-1,0,0],.063,i+1)
      }
    }
  }
  b.tube(lead,[[-3.671,.656,1.795],[-3.837,.656,1.795],[-3.837,.656,-1.882],[-3.831,2.827,-1.882],
    [-3.831,2.827,1.74],[-3.671,2.824,1.74]],.037,.098)
  for(const z of [-1.503,-.698,.211,1.412])for(const y of [.656,2.827])
    g.band(iron,[-3.833,y,z],-.047,.047,.056,0,.006,n,front)
  for(let i=0;i<14;i++){
    const z=-2.051+i*.324
    for(const [x0,y0,x1,y1] of [[-3.738,3.523,-3.44,3.549],[-3.44,3.549,.885,3.862],[.885,3.862,2.196,3.888]]){
      g.beam(lead,[x0,y0,z],[x1,y1,z],.049,.044,.004)
    }
  }
  g.box(iron,[-1.228,3.763,-.836],[1.901,.213,1.148],.017)
  g.box(black,[-1.209,3.876,-.832],[1.753,.031,.962],.009)
  for(let i=0;i<17;i++){
    const x=-2.033+i*.103
    g.beam(steel,[x,3.892,-1.309],[x,3.901,-.354],.038,.024,.004)
  }
  for(let i=0;i<5;i++){
    const z=-1.214+.189*i
    g.beam(lead,[-2.14,3.913,z],[-.28,3.915,z],.031,.024,.003)
  }
  pendant(b,[.676,2.691,.681],2.319,3.246)
  pendant(b,[-2.291,2.689,.902],1.134,3.203,false)
  if(fine){
    for(const x of [-3.459,-1.329])for(const s of sides){
      weep(g,[x+s*.164,2.842,2.0869],[.018*s,-1.221,0],Z,.073,71)
      if(s===1)scuff(g,[x-.124,.327,2.0869],[x+.156,.372,2.0869],Z,.028,103)
    }
    for(let j=0;j<7;j++){
      const x=-3.046+j*.703,y=3.641+.0565*(x+3.607)
      g.band(lead,[x,y,2.601],-.029,.029,.092,0,.003,n,lateral)
    }
  }
}

// Heated pressure gallery. The round lock and rectilinear exchanger box
// are on separate foundations with a dry gap behind the thermal curtains.
function glacier(b:Bench){
  const {g,m,n,fine}=b
  pavers(b,-2.309,.034,2.821,5.25,4,8)
  pavers(b,1.393,-.286,4.583,4.423,8,7)
  cast(g,basalt,[1.42,1.741,-2.088],front,4.548,3.413,.382,fine,{ties:[5,3],pitch:.142})
  g.box(m.inlay,[-2.245,1.374,-2.147],[2.913,2.689,.521],.081)
  g.box(lead,[3.459,1.742,-.193],[.469,3.293,4.411],.057)
  g.box(blued,[1.372,3.229,-.314],[4.594,.807,4.721],.133)
  g.loft(m.panel,[[2.927,2.053,1.873,.184],[3.299,2.281,2.069,.149],
    [3.684,2.14,1.938,.198]],[1.384,0,.102],vertical)
  for(const x of [-3.458,-1.042]){
    if(x< -2)g.box(iron,[x,1.196,.009],[.536,2.296,4.671],.059)
    else {
      g.box(iron,[x,1.196,1.809],[.536,2.296,1.09],.048)
      g.box(iron,[x,2.406,-.117],[.598,.253,4.791],.037)
    }
    for(let k=0;k<5;k++){
      if(k===2&&x> -2)continue
      const z=-1.887+k*1.059
      g.box(lead,[x,1.311,z],[.661,2.513,.126],.021)
      if(k!==4)g.box(m.inlay,[x,1.043,z+.074],[.585,1.892,.042],.008)
    }
  }
  const axis:V=[-2.248,2.359,0]
  sector(g,m.inlay,axis,[[-2.397,.889],[-2.397,1.353],[-2.284,1.419],[2.326,1.419],[2.354,.889]],3*n,front,.009,3.132)
  for(const z of [-2.302,-1.122,.001,1.105,2.306]){
    sector(g,lead,add(axis,[0,0,z]),[[-.092,1.29],[-.066,1.493],[.077,1.493],[.101,1.29]],3*n,front,.014,3.127)
  }
  // Keyboard seal between lock hoops, with visible relief dog positions.
  sector(g,m.panel,axis,[[2.328,.901],[2.297,1.334],[2.483,1.344],[2.541,1.152],[2.516,.901]],n*3,front,.056,3.087)
  sector(g,black,axis,[[2.414,.818],[2.461,.927],[2.565,.966],[2.587,.872],[2.55,.818]],n*3,front,.073,3.067)
  for(let j=0;j<10;j++){
    const a=.221+j*.298
    const p=add(axis,[1.153*Math.cos(a),1.153*Math.sin(a),2.516])
    g.band(iron,p,-.031,.074,.084,0,.009,n,front)
    g.band(nickel,p,.062,.092,.056,0,.006,6,front)
    if(fine)socketHead(g,add(p,[0,0,.092]),Z,.026)
  }
  g.box(black,[-2.243,2.588,2.472],[1.898,.33,.151],.027)
  fascia(b,[-2.243,2.581,2.568],1.934,.303,'THERMAL 09',lead,arc)
  g.box(lead,[-.683,1.461,1.708],[.361,2.894,.464],.038)
  g.box(iron,[1.344,2.816,1.833],[4.129,.385,.445],.047)
  fascia(b,[1.301,2.885,2.085],3.683,.556,'DEEPWELL',blued,bone)
  // Hanging aperture with insulated slats and folding end seals.
  for(let i=0;i<4;i++){
    g.box(i===0?steel:lead,[1.356,2.32+.082*i,1.782],[3.773,.073,.173],.009)
    g.box(black,[1.356,2.308+.082*i,1.862],[3.665,.019,.044],.004)
  }
  for(const x of [-.669,3.339]){
    g.box(black,[x,1.427,1.953],[.211,2.66,.143],.019)
    g.box(m.inlay,[x,1.552,2.038],[.189,1.993,.051],.012)
    handwheel(b,[x,1.547,2.091],front,.181,1.564,vermilion,false)
    for(const s of sides){
      g.box(lead,[x,1.555+s*.63,2.079],[.141,.604,.048],.007)
      g.box(arc,[x,1.556+s*.63,2.103],[.039,.521,.014],.002)
    }
  }
  boiler(b,.052,-1.114,.619,2.467)
  stores(b,2.263,-1.978)
  b.tube(steel,[[.052,2.692,-1.114],[.052,3.936,-1.114],[2.29,3.936,-1.114],
    [2.29,3.38,-1.114]],.169,.281)
  g.box(lead,[2.423,3.823,-.494],[1.519,.569,1.857],.047)
  purge(b,2.384,3.833,.433,1.373,.424)
  for(const z of [-1.056,-.467,.125]){
    const p:V=[2.451,4.071,z]
    g.band(iron,p,0,.279,.244,0,.022,n*2,vertical)
    g.band(black,p,.229,.311,.276,0,.014,n*2,vertical)
    g.band(gum,p,.278,.324,.22,0,.011,n*2,vertical)
    g.band(blued,p,.312,.354,.249,.211,.008,n*2,vertical)
    if(fine)for(let j=0;j<6;j++){
      const x=2.275+.067*j
      g.pipe(lead,[x,4.393,z-.19],[x,4.395,z+.19],.009,6)
    }
  }
  for(const x of [-3.458,-1.042]){
    g.box(black,[x,1.241,2.343],[.529,1.867,.146],.068)
    g.box(m.inlay,[x,1.196,2.436],[.459,1.698,.077],.027)
    g.box(gum,[x,1.587,2.475],[.337,.531,.037],.011)
    gauge(b,[x,1.699,2.498],.117,.809)
    tag(b,[x,1.415,2.4935],.259,.072,'LOCK')
    purge(b,x,.612,2.481,.324,.373)
    if(fine){
      boltSet(g,[x,1.196,2.4745],.389,1.562,.014)
      weep(g,[x+.162,1.976,2.4745],[.004,-.862,0],Z,.047)
    }
  }
  for(let i=0;i<4;i++){
    const z=-1.345+1.058*i
    g.box(lead,[-3.727,.534,z],[.136,.812,.916],.056)
    g.box(black,[-3.771,.524,z],[.083,.572,.791],.04)
    for(let j=0;j<5;j++){
      const y=.338+.086*j
      g.box(blued,[-3.821,y,z],[.043,.064,.717],.006)
    }
    b.tube(iron,[[-3.683,1.245,z-.342],[-3.815,1.246,z-.342],[-3.81,2.117,z-.342],
      [-3.81,2.117,z+.342],[-3.693,2.117,z+.342]],.029,.067)
  }
  g.box(iron,[.306,3.651,.632],[1.101,.209,1.221],.036)
  g.box(black,[.306,3.749,.632],[.911,.051,1.038],.023)
  for(let j=0;j<9;j++)g.box(blued,[.306,3.785,.195+.111*j],[.947,.034,.073],.004)
  passage(b,-1.823,2.827)
  pendant(b,[-2.232,2.919,-.072],1.243,3.397,false)
  pendant(b,[1.537,2.55,.803],2.424,3.094)
  if(fine){
    boltSet(g,[1.353,3.239,2.0465],3.811,.463,.016)
    for(const s of sides){
      const x=-2.245+s*1.089
      b.tube(black,[[x,1.725,1.626],[x,2.493,1.622],[x-s*.218,3.07,1.609]],.039,.182)
    }
    for(let j=0;j<6;j++){
      const x=-.29+j*.552
      weep(g,[x,2.789,2.0555],[.018,-.083,0],Z,.029,17+j)
    }
  }
}

// The windward treatment tower condenses water above a shaded open-air
// counter. The supply passes through coarse settling bells on the street side.
function cistern(b:Bench){
  const {g,n,m,fine}=b
  pavers(b,-1.119,-.162,5.28,4.663,7,6,42)
  pavers(b,2.537,-.246,2.031,4.311,3,5)
  cast(g,sandcrete,[-1.124,1.558,-1.993],front,5.281,3.057,.512,fine,{ties:[5,3],batter:[.103,-.237],lot:407,pitch:.141})
  cast(g,slag,[2.643,2.119,.054],front,2.218,4.112,2.489,fine,{ties:[3,5],batter:[.173,-.086],lot:381,pitch:.138})
  cast(g,sandcrete,[-3.449,1.562,1.315],front,.646,3.037,3.516,fine,{ties:[1,5],batter:[.108,-.166],lot:91,pitch:.093})
  cast(g,basalt,[-1.129,1.562,-.281],front,.501,3.044,1.957,fine,{ties:[1,4],batter:[-.092,.126],lot:33,pitch:.101})
  g.box(char,[-1.239,3.054,-.541],[5.171,.177,3.217],.023)
  cast(g,sandcrete,[-1.146,3.293,.736],front,5.41,.466,2.928,fine,{ties:[6,1],batter:[-.047,-.128],lot:208,pitch:.113})
  for(let k=0;k<4;k++){
    const x=-3.297+.977*k
    g.loft(lead,[[-1.23,.394,.462,.052,0,3.598],[-.566,.373,.224,.041,0,3.618],
      [-.225,.387,.121,.042,0,3.602]],[x,0,0],front)
    purge(b,x,3.813,-1.228,.618,.292)
  }
  g.box(iron,[2.669,4.136,-1.28],[2.166,.243,2.489],.039)
  for(const x of [2.08,3.199]){
    g.band(japanned,[x,4.144,-1.184],0,.361,.451,0,.023,n*2,vertical)
    g.band(m.panel,[x,4.214,-1.184],.127,.303,.472,.411,.014,n*2,vertical)
    for(let i=0;i<3;i++)
      g.band(iron,[x,4.459,-1.184],i*.08,i*.08+.034,.497,.193,.009,n*2,vertical)
    g.band(black,[x,4.444,-1.184],.02,.208,.234,0,.009,n*2,vertical)
  }
  // Fixed outriggers seat the patched cloth sail. Each catenary runs from
  // the heated tower to the low fascia, with a separate stitched lower edge.
  for(const x of [-3.64,-1.068,1.332,3.526]){
    g.beam(lead,[x,3.043,.218],[x,2.728,2.448],.137,.11,.009)
    g.beam(iron,[x,2.523,.138],[x,2.836,1.706],.074,.065,.006)
  }
  g.box(lead,[-.106,2.791,2.432],[7.259,.141,.127],.012)
  for(let j=0;j<6;j++){
    const x=-3.024+j*1.176
    const dye=shade(j===2?indigo:sack,.874+.126*Math.sin(j*13.71))
    const strips=fine?13:5
    for(let k=0;k<strips;k++){
      const t=k/strips,u=(k+1)/strips
      const level=(q:number)=>3.273-.319*q-.143*Math.sin(Math.PI*q)
      g.loft(dye,[[t*2.319,.582,.015,.006,0,level(t)],
        [u*2.319,.582,.015,.006,0,level(u)]],[x,0,.148],front)
    }
    g.box(iron,[x,2.903,2.453],[1.172,.117,.075],.009)
    if(j!==0)hanging(b,[x,2.864,2.469],1.143,.271+.064*Math.sin(j*.964),.037,dye,j,.982,.096)
  }
  fascia(b,[-2.337,2.618,2.594],2.227,.433,'DEEPWELL',brick,bone)
  for(const s of sides)g.box(copper,[-2.337+s*.743,2.71,2.541],[.048,.273,.142],.007)
  for(const x of [-3.464,3.563]){
    b.tube(iron,[[x,.09,1.316],[x,1.969,1.366],[x,2.846,2.415]],.067,.219)
    g.band(lead,[x,.098,1.316],-.018,.236,.136,0,.015,n,vertical)
    if(fine)coil(b,[x,0,1.345],vertical,.077,.783,1.537,14,.011,sack)
  }
  for(let k=0;k<3;k++){
    const x=1.958+k*.671
    riser(b,x,.272,.102,3.937,.091,.031,copper)
    const q:V=[x,1.154,.281]
    g.turn(k===2?m.panel:copper,q,[[.497,.101],[.564,.149],[.903,.292],[1.392,.287],[1.464,.199],[1.487,.081]],n*2,vertical)
    g.band(iron,q,.896,.972,.301,.237,.006,n*2,vertical)
    gauge(b,add(q,[0,1.139,.287]),.126,.27+.18*k)
    handwheel(b,add(q,[0,.646,.189]),front,.109,1.524,copper,false)
  }
  for(const z of [-1.604,-.542,.519]){
    cast(g,shade(sandcrete,.891),[-3.829,1.607,z],west,1.049,2.811,.267,fine,{ties:[1,4],lot:z*125,pitch:.071})
    for(let k=0;k<5;k++)
      g.box(k===0?lead:char,[-3.844,.297+k*.109,z],[.051,.067,.94],.006)
    if(fine)for(const s of sides)weep(g,[-3.829,2.78,z+s*.288],[0,-1.217,.084],[-1,0,0],.097)
  }
  for(let j=0;j<2;j++){
    const y=3.823+.133*j
    g.band(lead,[0,y,-1.746],-3.446,.141,.051,0,.004,n,lateral)
    for(let k=0;k<4;k++){
      const x=-3.297+.977*k
      g.band(iron,[x,y,-1.746],-.049,.049,.066,0,.004,n,lateral)
      g.pipe(copper,[x,y,-1.746],[x,y,-1.163],.034,n)
    }
  }
  for(let k=0;k<3;k++){
    const x=1.958+k*.671
    b.tube(copper,[[x,3.834,.272],[x,4.114,.272],[x,4.136,-.745]],.062,.114)
    g.band(lead,[x,3.593,.272],-.111,.127,.129,0,.008,n,vertical)
    g.band(iron,[x,3.961,.272],-.067,.019,.099,0,.004,n,vertical)
  }
  stores(b,.216,-1.931)
  passage(b,-1.934,2.86)
  b.tube(japanned,[[-1.423,2.281,-1.999],[-1.423,2.278,1.233],[-1.423,2.804,1.813]],.027,.068)
  g.pipe(lead,[-1.423,2.271,.903],[-1.422,2.373,.903],.027,8)
  g.pipe(lead,[-1.438,2.365,.91],[-.864,2.365,.91],.026,8)
  hanging(b,[-1.231,2.371,.917],.389,1.629,.035,beet,34,1.134,.188)
  pendant(b,[.421,2.479,1.385],1.964,3.008)
  pendant(b,[-2.344,2.573,-.79],1.232,3.112,false)
}

export function baths(b:Bench){
  if(b.theme==='alpine')springs(b)
  else if(b.theme==='ice')glacier(b)
  else cistern(b)
  till(b)
  const feed:V=[.148,.521,-2.661]
  b.g.band(lead,feed,0,.513,.079,0,.007,b.n*2,front)
  b.g.band(iron,feed,.033,.128,.146,0,.011,b.n*2,front)
  b.g.band(copper,feed,.092,.233,.102,0,.005,6,front)
  if(b.fine)for(let i=0;i<6;i++)
    socketHead(b.g,add(feed,[.119*Math.cos(tau*i/6),.119*Math.sin(tau*i/6),.033]),[0,0,-1],.012)
}
