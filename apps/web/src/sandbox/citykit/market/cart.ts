import { asset } from '../asset.ts'
import { metal } from '../../port/metalwork'
import { type V, type Coating, X, Y, Z, tau, mul } from '../../vessel/geometry'
import { type Bench, bench, web, sides, forward, upright, steel, tin, cord } from './craft.ts'
import { aged, ash, bolt, boltSet, brass, blueing, iron, label, latch, nickel, noise, plate, scuffs, vent } from './fabrication.ts'
import { haze, linen, mill, oxide, pewter, power, runoff, scale, tar, webbing } from './salvage.ts'
import { cubic, sewn, strand } from './tailor.ts'
import { dial } from './service.ts'
import { bag, covering, fitted, line, stencil } from './weave.ts'
import { letters } from './signs.ts'

const timber=metal.grit(0x60493a), canvas=metal.grit(0x807156), umber=metal.grit(0x65513f)
const rubber=metal.elastic(0x202326), red=metal.enamel(0x773b2c), felt=metal.grit(0x303637)
const skin=metal.enamel(0x697170)

function wheel(b:Bench,s:number,z:number,r:number,x:number,half:number,balloon:boolean){
  const {g,n,fine}=b
  const c:V=[x,r,z],k=fine?n*2:n+4
  // Leave 5 mm for the high block of the tread and the wear band at
  // its foot. The cart sits on these blocks, independent of the rim.
  const tyre=r-.005,ri=r*(balloon?.514:.701)
  g.turn(rubber,c,[[-half*.87,ri],[-half,ri+.022],[-half,r-.027],[-half*.71,tyre],
    [half*.71,tyre],[half,r-.027],[half,ri+.022],[half*.87,ri],[-half*.87,ri]],k)
  g.band(mill,c,-half*.864,half*.864,ri+.008,ri-.027,.004,k)
  g.band(blueing,c,-half-.007,half+.007,.056,0,.007,n)
  for(const t of sides){
    const d=t*half*.799
    g.band(pewter,c,d-.007,d+.007,ri+.014,ri-.011,.003,k)
  }
  const count=balloon?7:10
  for(let j=0;j<count;j++){
    const a=tau*j/count
    const p=(d:number,t:number):V=>[x,r+Math.cos(a+t)*d,z+Math.sin(a+t)*d]
    g.beam(aged(iron,.779+.253*noise(j)),p(.042,0),p(ri-.009,.196),balloon?.029:.019,.026,.003)
    if(fine&&!balloon)g.pipe(steel,p(.041,.136),p(ri-.011,-.22),.004,6)
  }
  for(let j=0;j<k;j++){
    const a=j*tau/k,d=Math.cos(a),v=Math.sin(a)
    const radial:V=[0,d,v],tangent:V=[0,-v,d]
    g.box(j%3?aged(rubber,1.287):tar,[x+(j%2?1:-1)*half*.147,r+tyre*d,z+tyre*v],
      [half*1.214,.01,r*.132],fine?.002:0,[X,radial,tangent])
  }
  g.pipe(nickel,[x+s*half,r,z],[x+s*(half+.018),r,z],.036,12)
  g.pipe(ash,[x+s*(half+.014),r,z],[x+s*(half+.029),r,z],.024,6)
  if(fine){
    g.pipe(tin,[x+s*(half+.024),r-.029,z+.004],[x+s*(half+.024),r+.032,z-.008],.004,6)
    for(let i=0;i<6;i++){
      const a=tau*i/6
      bolt(b,[x+s*(half+.007),r+.046*Math.cos(a),z+.046*Math.sin(a)],.011,mul(X,s))
    }
  }
}

// Front prop and rear axle form a triangle. The brake cable returns
// through the heel of the footplate, clear of the sack's webbing.
function axle(b:Bench,balloon:boolean){
  const {g,m,n,fine,tube}=b
  const r=balloon?.211:.165,z=balloon?-.149:-.207,x=balloon?.319:.296,half=balloon?.071:.042
  g.pipe(iron,[-x-half,r,z],[x+half,r,z],.021,n)
  for(const s of sides){
    wheel(b,s,z,r,x*s,half,balloon)
    const u=s*.19
    g.pipe(m.frame,[u,r,z],[u,.277,-.218],.036,n)
    g.box(iron,[u,.214,z],[.083,.122,.094],.012)
    g.box(rubber,[u,.015,.349],[.079,.03,.113],.01)
    g.beam(nickel,[u,.023,.348],[u,.217,.236],.033,.04,.006)
    g.beam(iron,[u,.049,.334],[u,.201,.084],.024,.03,.004)
    for(const y of [.054,.187]){
      const q=y<.1?.327:.253
      g.pipe(aged(iron,.71),[u-.031,y,q],[u+.031,y,q],.022,n)
      bolt(b,[u+s*.031,y,q],.021,[s,0,0])
    }
    if(balloon){
      const cover=Array.from({length:13},(_,j):[number,number]=>{
        const a=Math.PI*(j/12-.5)*.86
        return [r+.241*Math.cos(a),z+.241*Math.sin(a)]
      })
      web(b,aged(m.inlay,.773),x*s,.154,.024,cover)
      for(const t of sides)g.beam(mill,[s*.211,.203,z+t*.169],[x*s,r+.114,z+t*.212],.037,.047,.008)
    }
  }
  for(const s of sides){
    g.box(blueing,[s*.191,.191,.079],[.076,.067,.663],.013)
    g.pipe(tin,[s*.188,.153,.318],[s*.188,.233,.318],.018,n)
  }
  g.box(mill,[0,.221,.082],[.469,.041,.632],.012)
  g.box(m.tread,[0,.244,.083],[.451,.022,.613],.008)
  g.box(iron,[0,.233,.397],[.46,.076,.029],.008)
  if(fine){
    scuffs(b,[-.192,.251,.4115],X,Z,.39,.014,42,scale,11)
    boltSet(b,[0,.234,.4115],.398,.041,.018)
  }
  tube(steel,[[-.19,.218,-.221],[-.19,.898,-.221],[-.19,1.182,-.308],[.19,1.182,-.308],[.19,.898,-.221],[.19,.218,-.221]],.017,.056)
  for(const y of [.401,.733,.934])g.box(mill,[0,y,-.222],[.383,.043,.037],.008)
  g.pipe(rubber,[-.131,1.182,-.308],[.131,1.182,-.308],.024,n)
  g.pipe(iron,[-.157,1.182,-.308],[-.117,1.182,-.308],.031,n)
  g.beam(mill,[-.143,1.188,-.303],[.065,1.12,-.324],.018,.014,.004)
  strand(b,power,cubic([-.142,1.168,-.309],[-.327,.951,-.427],[-.156,.829,-.214],[-.19,.208,z],fine?22:11),.006,7)
  // Ratchet straps terminate around the high crossbar. Keep the thumb
  // releases behind the load and below the fingers on the pull bar.
  for(const x of balloon?[-.101]:[-.139,.139]){
    g.box(iron,[x,.935,-.224],[.066,.063,.054],.006)
    g.pipe(steel,[x-.041,.951,-.246],[x+.041,.951,-.246],.011,8)
    g.beam(m.inlay,[x,.947,-.248],[x,.883,-.278],.012,.043,.003)
    bolt(b,[x,.926,-.251],.014,[0,0,-1])
  }
  for(const s of sides){
    const x=.19*s
    g.box(aged(m.panel,.75),[x,.742,-.222],[.06,.106,.058],.009)
    bolt(b,[x,.749,-.251],.017,[0,0,-1])
    g.box(blueing,[x,.323,-.222],[.066,.174,.059],.008)
    g.pipe(pewter,[x-.044,.375,-.223],[x+.044,.375,-.223],.024,8)
    bolt(b,[x,.295,-.2515],.021,[0,0,-1])
  }
  if(fine)for(let i=-7;i<=7;i++)g.band(felt,[0,1.182,-.308],i*.015,i*.015+.005,.0255,.022,0,n)
}

export function crate(b:Bench,[x,y,z]:V,w:number,d:number,h:number,stock:Coating,code:string){
  const {g,fine}=b
  const front=z+d*.5,side=w*.5
  g.box(aged(stock,.657),[x,y+h*.5,z],[w-.023,h,d-.028],.008)
  const boards=Math.ceil(h/.099)
  for(const s of sides){
    for(let j=0;j<boards;j++){
      const v=y+h*(j+.5)/boards,wood=aged(stock,.851+.254*noise(13*s+j))
      g.box(wood,[x,v,z+s*(d*.5-.009)],[w-.002,h/boards-.004,.018],fine?.003:.001)
      g.box(aged(wood,.863),[x+s*(side-.009),v,z],[.018,h/boards-.006,d-.039],.003)
      if(fine){
        scuffs(b,[x+s*side,v+.018,z-d*.378],Z,[s,0,0],d*.776,.009,7.31*j+s,aged(wood,1.35),9)
        for(const t of sides)bolt(b,[x+s*side,v,z+t*(d*.5-.043)],.014,[s,0,0])
      }
      if(fine&&s===1)scuffs(b,[x-w*.389,v+.017,front],X,Z,w*.743,.007,9.51*j,aged(wood,1.386),12)
    }
    const q=x+s*(side-.028)
    g.box(aged(mill,1.102),[q,y+h*.49,front+.003],[.039,h*.951,.021],.005)
    if(fine)for(const t of sides)bolt(b,[q,y+h*(.5+t*.339),front+.0135],.014)
  }
  g.box(mill,[x-side+.002,y+.507*h,z+.046],[.013,.126,d*.436],.004)
  g.box(aged(linen,.858),[x-side-.005,y+.49*h,z+.051],[.006,.103,d*.39],.002)
  if(fine){
    for(let i=0;i<11;i++)g.box(tar,[x-side-.008,y+.496*h,z+.108-i*.006],[.002,.062,.0024+.0017*(i%2)])
    for(let i=0;i<4;i++)g.box(oxide,[x-side-.0082,y+.49*h+.027-i*.017,z+.009],[.002,(i%2?.003:.006),.062])
  }
  g.box(iron,[x,y+h*.537,front+.002],[w*.471,.09,.013],.004)
  label(b,[x,y+h*.542,front+.0085],w*.423,.063,code,linen,mill,true)
  g.box(aged(stock,.799),[x,y+h-.007,z],[w-.034,.02,d-.047],.003)
}

function alpine(b:Bench){
  const {g,fine}=b
  axle(b,false)
  flourMeasure(b)
  crate(b,[0,.254,.076],.431,.534,.289,timber,'OATS')
  crate(b,[.009,.544,.034],.394,.451,.233,aged(timber,.876),'F7')
  // Loose bindle laid sideways on the old return crate.
  sewn(b,canvas,[-.176,.846,.032],[
    [0,.048,.081],[.024,.077,.147],[.114,.096,.184],[.237,.104,.162,.014],
    [.298,.089,.149],[.346,.052,.096],[.366,.022,.069],[.381,.031,.082],
  ],[X,[0,1,0],Z],fine?28:14,(h,a,i)=>i===0||i===7?0:.006*Math.cos(9*a+8*h),true)
  for(const s of sides){
    const x=s*.139
    web(b,webbing,x,.033,.009,[[.216,.397],[.283,.347],[.541,.343],[.556,.262],[.778,.264],[.86,.201],[.90,.152],[.924,.09],[.931,.035],[.936,-.223]])
    g.box(iron,[x,.449,.347],[.051,.077,.026],.007)
    g.box(mill,[x,.451,.36],[.038,.046,.011],.004)
    g.box(nickel,[x,.443,.365],[.037,.009,.005])
    if(fine)for(let j=0;j<5;j++)g.box(tar,[x,.295+j*.023,.351],[.009,.005,.005])
  }
  g.box(felt,[-.176,.844,.032],[.016,.024,.128],.006)
  for(const s of sides)g.pipe(aged(linen,.74),[-.182,.842,.038+s*.049],[-.187,.816,.04+s*.073],.003,6)
  runoff(b,[.022,.512,.343],Z,.209,.133,aged(oxide,.9),31,13)
}

function ice(b:Bench){
  const {g,m,n,tube}=b
  compressor(b)
  // Sled runners are folded strips, with cold-formed metal shoes under
  // both runners. The short runner tails keep the transfer upright.
  for(const s of sides){
    const x=s*.236
    web(b,m.frame,x,.101,.035,[[.148,-.477],[.031,-.314],[.031,.294],[.103,.426],[.213,.464]])
    g.box(pewter,[x,.012,.01],[.087,.024,.568],.008)
    for(const t of sides){
      const z=t*.199
      g.beam(blueing,[x,.032,z],[x,.225,z+t*.079],.061,.082,.011)
      g.beam(m.trim,[x,.045,z],[x,.212,z-t*.124],.045,.046,.006)
      g.pipe(mill,[x-.061,.171,z+t*.054],[x+.061,.171,z+t*.054],.036,n)
      bolt(b,[x+s*.061,.171,z+t*.054],.029,[s,0,0])
    }
  }
  g.box(aged(m.inlay,.677),[0,.223,.018],[.596,.074,.707],.028)
  g.box(blueing,[0,.471,.017],[.561,.471,.633],.037)
  g.loft(aged(m.panel,.826),[[.279,.338,.287,.052],[.344,.356,.311,.052],
    [.688,.349,.304,.051],[.734,.336,.291,.049]],[0,0,.019],upright)
  g.box(blackSeal,[0,.741,.021],[.599,.049,.697],.021)
  g.box(m.frame,[0,.794,.021],[.623,.084,.711],.027)
  g.box(haze,[0,.839,.013],[.569,.034,.663],.012)
  for(const s of sides){
    const x=.206*s
    g.box(iron,[x,.529,.366],[.093,.38,.041],.013)
    g.box(mill,[x,.722,.371],[.074,.174,.042],.015)
    latch(b,[x,.711,.385])
    g.box(skin,[x,.861,.044],[.083,.049,.558],.017)
    tube(steel,[[x,.312,-.302],[x,.907,-.418],[x,1.182,-.308],[s*.022,1.182,-.308]],.019,.073)
  }
  g.pipe(rubber,[-.129,1.182,-.308],[.129,1.182,-.308],.029,n)
  g.box(haze,[.016,.966,-.396],[.438,.081,.097],.017)
  plate(b,[0,.527,.377],.319,.264,.061,blueing,.033)
  g.box(m.glass,[0,.57,.406],[.24,.101,.014],.006)
  letters(b,'04C',[0,.567,.415],.062,m.signal)
  vent(b,[0,.455,.402],.231,.082,mill,3)
  label(b,[.033,.309,.372],.193,.055,'COLD',aged(linen,.816),tar,true)
  for(const s of sides){
    g.box(m.inlay,[s*.289,.516,-.193],[.096,.36,.189],.033)
    tube(m.trim,[[s*.313,.621,-.176],[s*.365,.621,-.176],[s*.365,.389,-.176],[s*.313,.389,-.176]],.012,.037)
  }
  runoff(b,[.021,.807,.3765],Z,.423,.027,tar,19,17)
  scuffs(b,[-.17,.839,.3445],X,Z,.347,.003,7,pewter,11)
}
const blackSeal=metal.elastic(0x272d30)

export function sack(b:Bench,[x,y,z]:V,r:number,h:number,tag=true){
  const {g,fine,n}=b
  const warp=(d:number,a:number,i:number)=>i===0||i===9?0:r*(.036*Math.sin(6*a+d*11)+.022*Math.cos(11*a-d*6.14))
  const c:V=[x,y,z]
  sewn(b,umber,c,[
    [0,r*.686,r*.731],[.051*h,r*.871,r*.903],[.186*h,r*.988,r*1.029],
    [.472*h,r*1.039,r*.943,.011],[.662*h,r*.961,r*.951,-.018,.004],
    [.794*h,r*.814,r*.819,-.007,.026],[.855*h,r*.661,r*.677,.018,.02],
    [.916*h,r*.32,r*.351,.01],[.963*h,r*.361,r*.497,-.016],[h,r*.209,r*.419,-.038,.009],
  ],upright,fine?28:14,warp,true)
  g.band(cord,c,.903*h,.94*h,.457*r,.267*r,.004,n,upright)
  if(fine){
    for(let j=0;j<3;j++)g.pipe(webbing,[x+r*.298,y+.92*h,z+.008],[x+r*(.63+j*.109),y+.762*h,z+.041-j*.013],.007,7)
    if(tag){
      g.box(aged(linen,.763),[x,y+.417*h,z+1.013*r],[r*.817,h*.201,.069],.009)
      label(b,[x,y+.418*h,z+1.013*r+.0345],r*.76,h*.136,'DRY',linen,tar,true)
    }
  }
}

function badlands(b:Bench){
  const {g,n,tube,fine}=b
  axle(b,true)
  patchedLoad(b)
  jerrycan(b)
  for(const s of sides){
    const x=s*.221
    tube(iron,[[x,.242,-.111],[x,.482,-.111],[x,.482,.299],[x,.241,.299]],.014,.061)
    strand(b,webbing,cubic([x,.484,-.037],[x,.672,-.077],[x,.624,.209],[x,.483,.246],9),.009,7)
  }
  // The loose wheel cover has been replaced by a battered can carrier
  // clipped to the lower push tube.
  g.box(aged(red,.618),[.146,.61,.312],[.219,.294,.163],.031)
  g.box(mill,[.153,.402,.312],[.249,.176,.172],.023)
  g.pipe(pewter,[.188,.742,.31],[.188,.796,.31],.044,n)
  g.pipe(iron,[.188,.786,.31],[.188,.826,.31],.046,n)
  tube(haze,[[.077,.721,.308],[.077,.821,.308],[.126,.821,.308],[.126,.738,.308]],.012,.022)
  label(b,[.146,.552,.3935],.136,.069,'R8',linen,tar)
  web(b,webbing,-.101,.047,.011,[[.213,.393],[.494,.335],[.62,.319],[.737,.308],[.824,.279],[.887,.221],[.938,.153],[.956,.057],[.952,-.064],[.932,-.224]])
  plate(b,[-.103,.534,.32],.074,.107,.031,ash,.011)
  g.box(nickel,[-.103,.531,.336],[.041,.037,.009],.003)
  if(fine){
    scuffs(b,[.079,.602,.3935],X,Z,.13,.013,7,scale,8)
    for(const s of sides){
      const x=s*.319
      g.box(iron,[x,.328,.066],[.108,.064,.014],.005)
      g.box(aged(red,.821),[x,.33,.073],[.074,.032,.007],.003)
      boltSet(b,[x,.328,.073],.092,.044,.009)
    }
    g.pipe(iron,[.189,.807,.302],[.189,.84,.302],.029,8)
    g.box(aged(pewter,.713),[.19,.841,.302],[.069,.012,.017],.004)
    for(let j=0;j<9;j++){
      const a=j*tau/9
      const p=(t:number):V=>[.188+Math.cos(a)*.046,.791+t*.031,.31+Math.sin(a)*.046]
      g.pipe(mill,p(0),p(1),.003,6)
    }
  }
}

// Two catches bridge the gap between the upper and lower packing cases.
// The measuring pot rides in a sprung ring on the outward face, away
// from the folding prop and from the travel of the wheel.
function flourMeasure(b:Bench){
  const {g,fine,m,n,tube}=b
  const cup:V=[-.305,.376,.097]
  g.box(m.panel,[-.233,.478,.103],[.063,.251,.217],.012)
  g.box(aged(m.panel,.71),[-.278,.378,.097],[.164,.022,.154],.006)
  g.turn(aged(steel,.82),cup,[[.008,0],[.008,.066],[.018,.071],[.191,.082],[.194,.087],
    [.203,.087],[.206,.079],[.028,.065],[.026,0]],n*2,upright)
  for(const h of [.027,.141]){
    g.band(aged(m.panel,.811),cup,h,h+.029,.09,.069,.004,n,upright)
    g.box(iron,[-.305,.389+h,.184],[.056,.043,.021],.005)
    bolt(b,[-.305,.389+h,.1945],.019)
  }
  tube(brass,[[-.299,.538,.029],[-.299,.538,-.047],[-.299,.413,-.047],[-.299,.413,.027]],.009,.026)
  for(const s of sides){
    const x=s*.139
    g.box(aged(m.panel,.844),[x,.609,.265],[.057,.073,.021],.006)
    g.box(blueing,[x,.606,.276],[.039,.045,.006],.002)
    g.pipe(brass,[x-.027,.612,.28],[x+.027,.612,.28],.006,8)
    g.box(aged(iron,.82),[x,.245,.397],[.065,.047,.038],.006)
    bolt(b,[x,.246,.416],.021)
    // Raised edges on the re-used timber crate keep the lower load
    // off a wet loading dock. The clasps are bolted through the cleats.
    for(const y of [.285,.513]){
      g.box(aged(m.panel,.703),[s*.215,y,.053],[.016,.032,.458],.003)
      for(const z of [-.148,.259])bolt(b,[s*.223,y,z],.019,[s,0,0])
    }
  }
  // Cord and forked lead seal catching the gathered end of the cloth.
  for(const x of [.159,.167])g.band(cord,[x,.846,.032],-.004,.004,.089,.047,.002,n)
  strand(b,cord,cubic([.163,.865,.114],[.207,.875,.228],[.031,.807,.22],[.059,.742,.26],fine?18:8),.005,6)
  g.box(aged(m.accent,.747),[.059,.732,.263],[.041,.049,.013],.005)
  bolt(b,[.059,.745,.2695],.011)
  if(!fine)return
  for(let j=0;j<7;j++){
    const y=.445+.009*j,x=-.379-.00057*j
    g.box(aged(oxide,1.16),[x,y,.095],[.003,.002,j%3?.019:.036])
  }
  label(b,[-.039,.742,.2595],.122,.031,'MILL',aged(linen,.939),tar,true)
  scuffs(b,[-.186,.33,.343],X,Z,.359,.016,61,scale,19)
  scuffs(b,[-.2,.258,.4115],X,Z,.372,.007,19,steel,16)
  runoff(b,[.062,.666,.2595],Z,.103,.094,oxide,15,12)
}

// The removable compressor is carried between the raised runners on the
// lid. Two ferrules conduct the return line down into the insulated wall.
function compressor(b:Bench){
  const {g,n,m,fine,tube}=b
  const c:V=[-.026,.944,.056]
  g.box(blueing,[-.026,.861,.056],[.231,.034,.472],.009)
  g.turn(aged(m.inlay,.869),c,[[-.247,0],[-.23,.059],[-.194,.09],[.165,.09],[.199,.074],[.224,.064],[.224,0]],2*n,forward)
  g.band(aged(steel,.69),c,-.129,.106,.092,.088,.003,2*n,forward)
  for(const z of [-.104,.195]){
    g.box(aged(m.trim,.721),[-.026,.884,z],[.21,.059,.043],.007)
    g.band(iron,[-.026,.944,z],-.016,.016,.101,.088,.003,n,forward)
    for(const s of sides){
      g.box(aged(m.accent,.756),[-.026+s*.104,.942,z],[.036,.039,.047],.007)
      bolt(b,[-.026+s*.104,.942,z+.0235],.018)
    }
  }
  dial(b,[-.026,.944,.278],.059)
  g.box(aged(m.frame,.893),[.122,.909,.152],[.083,.109,.218],.016)
  g.band(pewter,[.119,.961,.147],-.007,.024,.027,0,.003,6,upright)
  strand(b,power,cubic([.12,.979,.147],[.133,1.084,.057],[.336,.902,.131],[.331,.525,-.185],fine?22:10),.012,8)
  tube(steel,[[-.023,.94,-.163],[-.023,.94,-.24],[-.14,.94,-.24],[-.14,.807,-.24]],.016,.034)
  for(const s of sides){
    const x=s*.306, normal:V=[s,0,0],hub:V=[x,.526,.104]
    g.box(aged(m.frame,.797),[x,.525,.104],[.041,.313,.319],.017)
    g.band(tar,hub,-.025,.025,.139,0,.005,n*2)
    g.band(nickel,hub,-.031,.031,.136,.116,.004,n*2)
    g.band(m.inlay,hub,-.042,.042,.044,0,.007,n)
    bolt(b,[x+s*.042,.526,.104],.035,normal)
    for(let j=0;j<9;j++){
      const a=j*tau/9
      const p=(r:number,t:number):V=>[x+s*.028,.526+r*Math.cos(a+t),.104+r*Math.sin(a+t)]
      g.beam(aged(haze,.896+.263*noise(13+j)),p(.034,0),p(.123,.38),.029,.012,.003)
    }
    // Return the skid lip past the rolled nose to protect the lower
    // corners. The small reflector is crimped between the two flanges.
    g.box(blueing,[.236*s,.196,.457],[.118,.052,.043],.007)
    g.box(aged(m.accent,.865),[.236*s,.197,.48],[.077,.023,.008],.003)
    tube(aged(iron,.777),[[.236*s,.196,.454],[.236*s,.163,.306],[.236*s,.22,.22]],.014,.031)
    if(!fine)continue
    for(const t of sides){
      const y=.525+t*.128
      for(const z of [-.026,.234])bolt(b,[s*.3265,y,z],.02,normal)
      g.beam(aged(steel,.859),[x+s*(.033+.002*t),.426,.104+t*.089],[x+s*(.033+.002*t),.625,.104-t*.089],.012,.012,.002)
    }
    for(const r of [.066,.092])g.band(iron,hub,-.035,.035,r,r-.005,0,24)
    runoff(b,[s*.147,.676,.368],Z,.088,.256,scale,61+s,11)
    scuffs(b,[s*.206,.8855,-.204],Z,Y,.48,.025,51+s,nickel,24)
  }
  if(fine){
    label(b,[.122,.916,.261],.065,.047,'P2',linen,tar)
    for(let j=0;j<5;j++)g.box(j<3?m.signal:mill,[.095+j*.013,.884,.262],[.007,.01,.004])
    g.box(iron,[0,.946,-.32],[.319,.061,.074],.011)
    for(let j=0;j<8;j++)g.box(mill,[-.121+j*.035,.947,-.357],[.018,.031,.007])
  }
}

// The flour sack has been opened, re-stitched and signed back into the
// mill. Match the canvas panel and its stitches to the actual pleats so
// they still lie against the low-detail bag.
function patchedLoad(b:Bench){
  const {fine,g,m}=b
  const canvas=bag(b,umber,[[.254,.168,.148,.077],[.282,.194,.187,.077],[.401,.218,.213,.077],
    [.572,.225,.224,.077,.008],[.731,.222,.218,.067],[.824,.189,.198,.077],
    [.874,.151,.164,.072],[.917,.086,.107,.06],[.938,.071,.074,.057],
    [.962,.088,.086,.058],[.997,.099,.089,.054,-.007]],2.27,
    (a,y,i)=>[.007*Math.cos(11*a+8*y)+.008*Math.sin(6*a-3*y)+.003*Math.cos(i+19*a),
      i?(i>7?.002:.007)*Math.cos(a*4-7*y):0],fine?72:32)
  for(const a of [-1.942,1.573]){
    strand(b,aged(oxide,.904),line(fine?31:13,t=>canvas(a-.119*t,.266+t*.653,.001)),.006,6)
  }
  const tag=fitted((u,v,h)=>canvas(-1.611+u*.862+.052*v,.553+.201*v-.02*u,h),13,6)
  covering(b,aged(linen,.847),tag,13,6,.005,.005)
  stencil(b,tar,'GRIST',.033,(x,y,h)=>tag(.51+x*5,.717+y*4.3,.005+h))
  stencil(b,oxide,'09',.069,(x,y,h)=>tag(.49+x*5,.34+y*4.4,.005+h))
  if(fine)for(const v of [.059,.946])for(let j=0;j<14;j++){
    const u=.058+j*.063
    g.pipe(aged(oxide,.82),tag(u,v,.004),tag(u+.032,v+.003,.006),.0016,5)
  }
  // The doubled cord follows the cinched neck, then returns under the
  // spliced eye. Slack hangs down the free side of the sack.
  for(const y of [.924,.939])strand(b,webbing,line(fine?40:20,t=>canvas(t*tau,y,.002)),.009,7,false)
  strand(b,cord,cubic([-.07,.935,.069],[-.218,.955,.004],[-.232,.856,.274],[-.195,.743,.216],fine?19:9),.006,7)
  g.box(aged(m.accent,.783),[-.195,.747,.214],[.032,.052,.013],.005)
  bolt(b,[-.195,.755,.2205],.011)
}

function jerrycan(b:Bench){
  const {g,m,fine,tube}=b
  // Spill lip, stamped ribs and a retainer cable on the filler plug.
  g.box(aged(red,.671),[.146,.634,.392],[.171,.091,.009],.003)
  for(const s of sides){
    g.beam(aged(red,1.19),[.071,.633+s*.034,.399+s*.001],[.221,.633-s*.034,.399+s*.001],.009,.011,.002)
    const x=.146+.082*s
    g.box(aged(m.trim,.836),[x,.565,.392],[.019,.279,.025],.005)
    bolt(b,[x,.489,.4045],.013)
    bolt(b,[x,.685,.4045],.013)
  }
  g.box(aged(m.frame,.814),[.151,.467,.311],[.261,.026,.189],.006)
  g.box(iron,[.15,.396,.399],[.192,.083,.014],.004)
  label(b,[.153,.396,.406],.15,.052,'OIL',linen,tar,true)
  tube(aged(iron,.756),[[.082,.377,.318],[.08,.278,.317],[.08,.236,.324]],.012,.022)
  strand(b,power,cubic([.209,.811,.313],[.309,.828,.339],[.312,.687,.314],[.252,.565,.318],fine?14:7),.006,6)
  g.box(iron,[-.104,.511,.338],[.071,.079,.014],.006)
  g.pipe(pewter,[-.146,.527,.347],[-.06,.527,.347],.011,8)
  g.beam(aged(m.accent,.718),[-.103,.532,.351],[-.103,.455,.382],.014,.054,.004)
  if(fine){
    runoff(b,[.17,.72,.3935],Z,.098,.099,oxide,92,12)
    scuffs(b,[.071,.466,.4055],X,Z,.158,.006,27,pewter,9)
    for(let j=0;j<4;j++)g.box(tar,[-.103,.456+j*.016,.333],[.011,.007,.018])
  }
}

export const handcart = asset('daily-life','daily-life-mill-cart',[.848,.986,1.217],{
  use:'Park a flour delivery against a stall. Tip wheeled loads toward the pull bar. Leave a straight run ahead for sled extraction.',
  clearance:[.19,.57,.91,.32],
  sockets:[{name:'pull-bar',at:[0,1.182,-.308],normal:[0,0,-1]}],
},(w,theme,fine)=>{
  const b=bench(w,theme,fine)
  if(theme==='alpine')alpine(b)
  else if(theme==='ice')ice(b)
  else badlands(b)
})
