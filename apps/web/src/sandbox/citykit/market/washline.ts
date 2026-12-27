import {type Coating, type V, X, Y, Z, mul, add, tau} from '../../vessel/geometry'
import {metal} from '../../port/metalwork'
import {type Bench, sides, upright, forward, coal, web} from './craft.ts'
import {aged, ash, blueing, bolt, brass, iron, nickel, scuffs} from './fabrication.ts'
import {mill, linen, pewter, scale, tar, webbing} from './salvage.ts'
import {cubic, skin, strand} from './tailor.ts'
import {type Fabric, type Pattern, bag, covering, flap, fitted, line, fold, stencil} from './weave.ts'
import {drape} from './domestic.ts'
import {letters} from './signs.ts'

const wax=metal.grit(0x4d5044),sail=metal.grit(0x756b56),duck=metal.grit(0x3d4844)
const charcoal=metal.grit(0x333739),chalk=metal.ceramic(0x8b9494),skid=metal.elastic(0x222524)
const wool=metal.grit(0x5d5047),denim=metal.grit(0x35414a),navy=metal.enamel(0x314956)
const clay=metal.grit(0x725038),felt=metal.grit(0x594338)
const tape=metal.cord(0x524f41),hemp=metal.cord(0x978364)

// The shared rail socket remains clear just inside the folded cover.
// The sorting sling, condensate dryer and line basket support it differently.
export function hamper(b:Bench){
  if(b.theme==='alpine')trolley(b)
  else if(b.theme==='ice')dryer(b)
  else yoke(b)
}

// A folded work towel, folded edges exposed. Its top pitches toward the
// centre when the next towel is placed on it. Keep enough thickness to
// displace the sling and hide the inside seam of the basket.
function bundle(b:Bench,[x,y,z]:V,stock:Coating,w:number,d:number,h:number,phase:number){
  const field=bag(b,stock,[
    [y,.357*d,.393*w,z,x],[y+.223*h,.493*d,.482*w,z,x],
    [y+.473*h,.51*d,.512*w,z+.015,x+.002],[y+.736*h,.47*d,.47*w,z+.004,x-.009],
    [y+.898*h,.427*d,.438*w,z-.011,x-.016],[y+h,.249*d,.27*w,z-.01,x-.02],
  ],4.6,(a,t,j)=>{
    if(!j||j===5)return [0]
    return [.011*Math.cos(6*a+t*11+phase),h*.089*Math.sin(5*a+phase)]
  },b.fine?28:16)
  const turn:Pattern=(u,v,k)=>field(-1.626+u*3.31,y+h*(.337+.166*v+.061*Math.sin(8*u+phase)),k)
  covering(b,aged(stock,.712),turn,b.fine?20:10,1,.0026,.003)
}

// A timber or spring-steel clamp reaches over the rod at a slight skew.
// Rather than floating in the cloth both jaws terminate under the roll.
function clamp(b:Bench,x:number,stock:Coating,throat=.078){
  const {g,n}=b
  const d=throat*.5
  for(const s of sides)g.beam(stock,[x,.891,-.142+d*s],[x+.007,.952,-.142+d*.43*s],.013,.023,.003)
  g.pipe(aged(nickel,.787),[x-.013,.931,-.142],[x+.019,.931,-.142],.009,n)
  for(const s of sides)g.pipe(aged(iron,.779),[x,.931,-.142],[x,.929,-.142+s*d*.781],.006,7)
}

// Inside return across a gathered bag lip. The underside and the folded
// edge enclose the cut end so the lining reads from above as well as below.
function lip(b:Bench,field:Fabric,stock:Coating,y:number,n:number,drop:number,bed:V){
  const row=(a:number,d:number,h=0)=>line(n,t=>add(field(t*tau,a,d),[0,h,0])).slice(0,-1)
  skin(b,stock,[row(y-.022,.0006),row(y-.012,.006),row(y,.006),row(y,0,.004),row(y,-.006)])
  const hem=row(y-drop,-.004)
  const inner=hem.map(([x,_,z]):V=>[(x+bed[0])*.5,bed[1],(z+bed[2])*.5])
  const shade=aged(stock,.627)
  skin(b,shade,[row(y,-.006),row(y-.024,-.005),hem,inner])
  for(let i=0;i<n;i++)b.g.face([bed,inner[i],inner[(i+1)%n]],shade,Y)
}

// Fold-up washer's cart. The rear posts extend to the service bar, and
// a riveted scissor linkage on each side holds the stretcher open.
function trolley(b:Bench){
  const {g,fine,tube,n}=b
  for(const s of sides){
    const x=s*.232
    for(const t of sides){
      const z=.04+.173*t
      const c:V=[x,.043,z]
      g.band(skid,c,-.019,.019,.043,.019,.006,n)
      g.band(aged(iron,.811),c,-.02,.021,.024,0,.003,n)
      g.pipe(nickel,[x-.031,.043,z],[x+.031,.043,z],.009,n)
      bolt(b,[x+.031*s,.043,z],.013,[s,0,0])
      for(const k of sides)g.beam(aged(iron,.891),[x+k*.024,.044,z],[x+k*.024,.103,z-.022],.009,.021)
      g.box(mill,[x,.108,z-.023],[.062,.041,.058],.011)
      g.pipe(aged(scale,.813),[x,.112,z-.023],[x,.144,z-.023],.02,n)
      g.box(aged(iron,.76),[x,.142,z-.024],[.052,.044,.046],.009)
    }
    // Four diagonal links pass each other on steel spacers.
    g.pipe(iron,[x,.132,-.161],[x,.563,.232],.015,n)
    g.pipe(aged(pewter,.9),[x+s*.028,.119,.184],[x+s*.028,.561,-.136],.013,n)
    g.pipe(blueing,[x,.137,.19],[x+s*.029,.168,.149],.019,n)
    g.pipe(blueing,[x,.515,-.113],[x+s*.033,.523,-.112],.019,n)
    g.pipe(aged(pewter,.794),[x+s*.039,.331,.02],[x-s*.022,.331,.02],.026,n)
    bolt(b,[x+s*.039,.331,.02],.023,[s,0,0])
    g.pipe(aged(iron,.931),[x,.121,-.152],[x,.921,-.142],.016,n)
    g.pipe(aged(steelGrey,.866),[x,.528,-.144],[x,.579,-.144],.029,n)
    tube(iron,[[x,.543,-.144],[x,.57,-.144],[x,.57,.226],[x,.514,.226]],.014,.022)
    g.box(aged(wax,.722),[x,.544,.217],[.069,.044,.056],.008)
  }
  g.pipe(pewter,[-.271,.921,-.142],[.271,.921,-.142],.022,n)
  for(const z of [-.145,.227])g.pipe(aged(iron,.871),[-.244,.559,z],[.244,.559,z],.013,n)
  g.pipe(mill,[-.241,.131,-.155],[.241,.131,-.155],.016,9)
  for(const s of sides){
    g.pipe(aged(iron,.796),[.212*s,.921,-.142],[.261*s,.921,-.142],.027,n)
    bolt(b,[.271*s,.921,-.142],.021,[s,0,0])
  }
  const sections=fine?56:24
  const laundry=bag(b,wax,[
    [.139,.098,.117,.024],[.156,.149,.159,.027],[.221,.182,.184,.026],
    [.23,.177,.186,.032],[.267,.167,.179,.039],[.308,.187,.181,.038],
    [.372,.19,.196,.036],[.402,.185,.197,.033],[.427,.182,.2,.033],
    [.467,.177,.204,.032],[.518,.16,.215,.033],
  ],4.26,(a,y,j)=>{
    if(!j)return [0,0]
    const top=fold(y-.518,.092)
    const d=.009*Math.cos(6*a-y*21)+.01*Math.sin(9*a+6*y)*top-.012*fold(y-.228-.054*Math.sin(5*a),.028)
    return [d,.011*Math.sin(4*a-.913)*(.6+top)]
  },sections,true)
  lip(b,laundry,aged(duck,.824),.518,sections,.136,[0,.341,.034])
  const worn:Pattern=(u,v,h)=>laundry(tau*(u-.5),.21+.063*v+.016*Math.cos(u*17.8),h)
  covering(b,aged(wax,.715),worn,sections,3,.002,.005)
  // Four retaining straps wrap over real longitudinal rails, fixing the
  // canvas to the opening even when the load pulls its centre down.
  for(const t of sides)for(const s of sides){
    const x=.147*s,z=t===1?.227:-.145
    web(b,aged(duck,.879),x,.042,.007,[
      [.336,z-t*.061],[.373,z+t*.009],[.409,z+t*.015],[.441,z+t*.021],[.546,z+t*.021],[.575,z+t*.013],
      [.579,z-t*.012],[.554,z-t*.025],[.456,z-t*.047],
    ])
    if(t===1){
      g.box(aged(iron,.77),[x,.434,z+.025],[.058,.036,.014],.004)
      g.pipe(aged(brass,.75),[x-.034,.434,z+.033],[x+.034,.434,z+.033],.005,8)
      bolt(b,[x,.409,.2455],.011)
    }
  }
  stencil(b,aged(linen,.733),'WASH 4',.037,(x,y,h)=>laundry(x/.198,.331+y-.064*x,h))
  bundle(b,[.001,.339,.031],wool,.286,.219,.108,.17)
  bundle(b,[.014,.436,.024],sail,.309,.208,.098,.773)
  bundle(b,[-.006,.52,.04],charcoal,.324,.231,.105,1.1)
  drape(b,[-.018,.921,-.142],.346,.549,duck,.27)
  clamp(b,-.139,aged(iron,.84))
  clamp(b,.111,aged(iron,.81))
  if(fine){
    const cordage:Pattern=(u,v,h)=>laundry(.822+.139*u,.194+.293*v,h)
    covering(b,aged(sail,.883),cordage,4,13,.004,.006)
    const sewing=fitted(cordage,4,13)
    for(let j=0;j<21;j++)g.pipe(tape,sewing(.343,(j+.077)/21,.0031),sewing(.411,(j+.771)/21,.0045),.0015,5)
    for(const s of sides)g.box(mill,[s*.228,.29,-.149],[.044,.077,.055],.01)
  }
}
const steelGrey=metal.satin(0x666966)


// The heavy padded cover packs flat between trips. A welded grid in the
// facing holds insulation in individual cells. The seam wraps the bar at
// a larger radius than the unlined cloth used on the older carts.
function duvet(b:Bench){
  const {g,fine}=b
  const face:Pattern=(u,v,h)=>{
    const tilt=v<.461?0:v>.56?Math.PI:Math.PI*(v-.461)/.099
    const drop=v<.461?(.461-v)*.93:v>.56?(v-.56)*.739:0
    const roll=.03+h+.0018*Math.sin(9*u)
    const quilt=.014*Math.sin(3*Math.PI*u)**2*Math.sin(8.4*Math.PI*v)**2
    const crease=drop*(.046+.023*Math.sin(6.1*u+4*v)+.024*Math.cos(21*u+1.11*v))
    return [-.03+(u-.5)*(.366+.009*Math.sin(19*v))+.029*drop,
      .921-drop+Math.sin(tilt)*roll+.077*drop**2*Math.sin(u*7.31+v*6.76),
      -.142+Math.cos(tilt)*(roll+crease+quilt*Math.min(1,drop*7.1))]
  }
  const cols=fine?28:12,rows=fine?42:22
  flap(b,aged(denim,1.188),tar,face,cols,rows,.007)
  const cloth=fitted(face,cols,rows)
  for(const u of [0,1])strand(b,aged(mill,.871),line(rows,v=>cloth(u,v,0)),.0041,6)
  for(const v of [0,1])strand(b,tar,line(cols,u=>cloth(u,v,0)),.0046,7)
  for(let i=1;i<3;i++){
    const seam:Pattern=(u,v,h)=>cloth(i/3+.019*(u-.5),.014+v*.963,h)
    covering(b,i===1?aged(denim,.831):aged(denim,1.071),seam,2,rows,.0023,.005)
  }
  if(fine){
    // One mended hem and a heat-repair square sit near the worn edge.
    for(let j=0;j<36;j++)g.pipe(hemp,cloth((j+.116)/36,.018,-.0008),cloth((j+.77)/36,.018,.0011),.00096,5)
    const patch:Pattern=(u,v,h)=>cloth(.696+.179*u,.049+.061*v,h)
    covering(b,aged(ash,.893),patch,6,5,.0026,.003)
  }
}

function blower(b:Bench){
  const {g,n,fine}=b
  const c:V=[-.091,.181,.224]
  g.band(aged(iron,.777),c,-.038,.019,.119,0,.009,n*2,forward)
  g.band(coal,c,.008,.029,.113,0,.006,n*2,forward)
  g.band(aged(navy,.762),c,.021,.051,.116,.099,.005,n*2,forward)
  for(let i=0;i<7;i++){
    const a=i*tau/7
    const p=(t:number,r:number):V=>add(c,[Math.sin(t)*r,Math.cos(t)*r,.031])
    g.beam(aged(iron,.883),p(a,.019),p(a+.44,.105),.019,.012)
  }
  g.band(nickel,c,.018,.044,.031,0,.003,n,forward)
  // A welded spiral screen is held off the blades by four radial spokes.
  const turns=fine?7:4
  const grille=line((fine?23:17)*turns,t=>{
    const r=.014+.098*t,a=turns*t*tau
    return add(c,[r*Math.sin(a),r*Math.cos(a),.047])
  })
  strand(b,aged(pewter,.868),grille,.0029,5)
  for(let k=0;k<2;k++){
    const a=.639+k*Math.PI*.5
    const p=(r:number)=>add(c,[Math.sin(a)*r,Math.cos(a)*r,.048+.003*k])
    g.pipe(aged(pewter,.811),p(-.108),p(.108),.0039,6)
    for(const s of sides)bolt(b,add(p(s*.107),[0,0,.002]),.011)
  }
}

function dryer(b:Bench){
  const {g,n,fine,tube}=b
  for(const s of sides){
    const x=.177*s
    g.box(skid,[x,.019,-.008],[.081,.038,.476],.014)
    g.box(aged(iron,.881),[x,.041,.006],[.091,.038,.492],.012)
  }
  g.loft(navy,[
    [.034,.183,.226,.049],[.093,.209,.244,.048],[.265,.205,.243,.062],[.317,.182,.212,.05],
  ],[0,0,.016],upright)
  g.box(aged(chalk,.906),[-.012,.172,.204],[.467,.246,.067],.032)
  g.box(aged(iron,.699),[.137,.174,.236],[.135,.184,.031],.009)
  g.box(blueing,[.139,.22,.253],[.104,.052,.012],.004)
  if(fine)letters(b,'42 C',[.137,.221,.26],.022,b.m.signal)
  g.pipe(tar,[.137,.139,.245],[.137,.139,.268],.039,n)
  g.pipe(nickel,[.137,.139,.259],[.137,.139,.281],.031,n)
  g.beam(ash,[.117,.121,.281],[.156,.154,.281],.005,.005)
  blower(b)
  // Warm return riser keyed into the rear moulding, with an exposed
  // condensation tube and a quick-release joint at the top of the rail.
  g.box(blueing,[.194,.265,-.14],[.142,.41,.179],.021)
  g.box(chalk,[.216,.583,-.139],[.097,.684,.139],.029)
  g.box(aged(iron,.841),[.262,.529,-.143],[.021,.551,.097],.01)
  g.pipe(aged(navy,.831),[.226,.33,-.236],[.226,.871,-.236],.032,n)
  tube(pewter,[[.229,.104,-.14],[.229,.104,-.263],[.226,.888,-.236],[.226,.888,-.169]],.014,.038)
  for(const y of [.373,.716,.804]){
    g.band(aged(iron,.763),[.226,y,-.236],-.011,.011,.037,.025,.002,n,upright)
    g.box(aged(iron,.857),[.214,y,-.191],[.079,.018,.083],.005)
    if(fine)bolt(b,[.207,y,-.2325],.012,[0,0,-1])
  }
  g.pipe(pewter,[-.244,.921,-.142],[.263,.921,-.142],.022,n)
  g.band(navy,[.213,.921,-.142],-.041,.06,.035,0,.004,n)
  g.band(iron,[-.234,.921,-.142],-.019,.02,.028,0,.003,n)
  duvet(b)
  // Louvered warming bed with rollers, partly covered by one pressed
  // work sheet and a damp cleaning cloth drying on the extended hook.
  g.box(mill,[-.004,.319,.041],[.448,.056,.397],.017)
  for(let j=0;j<10;j++){
    const z=-.096+.034*j
    g.pipe(j%3?aged(nickel,.771):iron,[-.217,.342,z],[.209,.342,z],.014,8)
  }
  bundle(b,[-.023,.351,.048],sail,.324,.241,.068,2.86)
  for(const s of sides){
    const x=.212*s
    tube(aged(iron,.781),[[x,.305,.114],[x,.497,.17],[x,.51,.231]],.014,.03)
    g.pipe(blueing,[x-.023,.51,.22],[x+.023,.51,.22],.03,n)
  }
  g.pipe(aged(pewter,.731),[-.225,.51,.221],[.225,.51,.221],.016,n)
  drape(b,[-.06,.51,.221],.218,.127,wool,1.079)
  if(!fine)return
  g.box(aged(iron,.748),[.217,.694,-.069],[.061,.278,.014],.006)
  g.box(navy,[.217,.733,-.061],[.044,.149,.009],.004)
  for(let j=0;j<8;j++)g.box(j===6?b.m.glow:aged(pewter,.796),[.217,.677+j*.016,-.056],[j%3?.021:.028,.004,.003])
  g.pipe(mill,[.216,.601,-.065],[.216,.601,-.051],.019,n)
  bolt(b,[.273,.921,-.142],.021,X)
  for(const i of [-1,0,1])bolt(b,[.2725,.528+.184*i,-.147],.024,X)
  for(let j=0;j<6;j++)g.box(aged(iron,.813),[.244,.166,.023+.022*j],[.016,.154,.012],.004)
  g.box(blueing,[-.041,.164,-.193],[.312,.178,.061],.011)
  for(let i=-3;i<=3;i++)g.box(pewter,[-.038,.167+.019*i,-.224],[.241,.009,.007])
  scuffs(b,[.086,.094,.2515],X,Z,.103,.008,73,iron,6)
}


// A net sling for the dust sheds. It swings from the crossarm rather
// than touching the catch tray. The sloping end frames take the load on
// the runners, and two pads on the rear prevent side sway while sorting.
function yoke(b:Bench){
  const {g,n,fine,tube}=b
  for(const s of sides){
    const x=.245*s
    g.box(aged(mill,.799),[x,.023,-.017],[.072,.046,.567],.012)
    g.box(aged(iron,.716),[x,.054,-.014],[.056,.046,.577],.009)
    tube(aged(pewter,.886),[[x,.047,-.274],[x,.16,-.274],[x,.921,-.142]],.015,.047)
    g.pipe(aged(iron,.849),[x,.921,-.142],[x,.077,.214],.016,n)
    g.pipe(aged(iron,.769),[x,.137,-.269],[x,.138,.188],.012,n)
    g.box(aged(scale,.736),[x,.087,.207],[.062,.103,.097],.009)
    g.box(aged(scale,.669),[x,.087,-.263],[.059,.091,.077],.009)
    if(fine)for(const z of [-.263,.207])bolt(b,[x+s*(z<0?.0295:.031),.087,z],.024,[s,0,0])
  }
  g.pipe(aged(iron,.887),[-.271,.921,-.142],[.271,.921,-.142],.022,n)
  for(const s of sides){
    g.pipe(aged(ash,.951),[s*.226,.921,-.142],[s*.26,.921,-.142],.03,n)
    bolt(b,[s*.271,.921,-.142],.02,[s,0,0])
  }
  g.box(blueing,[.004,.041,-.039],[.466,.037,.498],.009)
  if(fine)for(let j=0;j<13;j++){
    const z=-.26+.036*j
    g.pipe(aged(iron,.749),[-.223,.061,z],[.219,.061,z],.009,8)
  }
  g.pipe(iron,[-.253,.084,.232],[.251,.084,.232],.013,n)
  g.pipe(aged(iron,.797),[-.252,.114,-.268],[.253,.114,-.268],.018,n)
  // The reinforced heel of the sling tilts toward the loading edge.
  const width=fine?44:22
  const floor=bag(b,clay,[
    [.157,.094,.114,-.11,.019],[.17,.117,.147,-.105,.014],[.204,.142,.178,-.1,.009],
    [.234,.162,.185,-.097,.006],[.259,.165,.181,-.095,.006],[.298,.172,.187,-.091,.004],
  ],2.7,(a,y,i)=>!i?[0]:[.007*Math.cos(8*a+11*y)+.006*Math.sin(4*a+y*21),.01*Math.sin(2*a+y*12)],width,true)
  lip(b,floor,aged(felt,.834),.298,width,.039,[.012,.187,-.103])
  // Occupied volume, visible through the mesh rather than painted onto
  // a solid. Each piece of folded clothing has its own rolled edge.
  bundle(b,[.009,.184,-.104],aged(denim,.868),.263,.196,.101,.64)
  bundle(b,[.019,.274,-.086],wool,.282,.233,.095,.13)
  bundle(b,[.008,.358,-.106],aged(hemp,.774),.288,.247,.093,.987)
  bundle(b,[-.003,.439,-.081],duck,.307,.236,.104,1.61)
  bundle(b,[.01,.526,-.071],aged(clay,.762),.327,.232,.093,2.72)
  const rim=(a:number,d:number):V=>[
    .198*Math.sin(a)+d*Math.sin(a),.592+.009*Math.sin(a+.403)-.025*Math.cos(a),-.089+.175*Math.cos(a)+d*Math.cos(a),
  ]
  const net=(a:number,t:number,d:number):V=>{
    const w=Math.sin(Math.PI*t)
    return add(add(mul(floor(a,.286,d),1-t),mul(rim(a,d),t)),[
      .009*w*Math.sin(a),-.011*w,.011*w*Math.cos(a),
    ])
  }
  const hoop=line(fine?44:26,t=>rim(t*tau,0))
  strand(b,aged(iron,.762),hoop,.013,n,false)
  const count=fine?16:10
  for(const s of sides)for(let i=0;i<count;i++){
    const angle=tau*i/count
    const path=line(fine?19:9,t=>net(angle+t*tau*3/count*s,t,.0032*s))
    strand(b,s>0?tape:aged(hemp,.698),path,.0039,5)
  }
  // Four wide straps fold back over the upper yoke. Each strap has
  // separate return faces, with a dark keeper at the mouth of the net.
  for(const s of sides){
    const x=s*.149
    g.band(webbing,[x,.921,-.142],-.024,.024,.03,.02,.003,n)
    for(const t of sides){
      const a=s*(t===1?.83:Math.PI-.83),v=rim(a,.011)
      const start:V=[x,.925,-.142+.027*t]
      const bend=cubic(start,[x,.836,-.142+.064*t],[v[0],.653,v[2]],v,11)
      const strips=bend.map(([u,y,z])=>[[u-.019,y,z],[u+.019,y,z]] as V[])
      const inset=strips.map(row=>row.map(p=>add(p,[0,-.001,-.006*t])))
      skin(b,aged(t===1?felt:clay,.732),t===1?strips.slice().reverse():strips,false)
      skin(b,aged(ash,.847),t===1?inset:inset.slice().reverse(),false)
      for(const k of [0,1]){
        const seam=strips.map((row,j)=>[row[k],inset[j][k]])
        skin(b,aged(ash,.896),t===(k?1:-1)?seam:seam.slice().reverse(),false)
      }
      g.box(aged(iron,.837),v,[.051,.048,.031],.006)
      bolt(b,add(v,[0,0,t*.0155]),.014,[0,0,t])
    }
  }
  const edge=net(-.294,.984,.009)
  drape(b,edge,.173,.225,aged(sail,.844),2.741)
  strand(b,webbing,cubic([.112,.921,-.142],[.02,.879,-.027],[-.008,.644,.199],edge,fine?21:10),.006,6)
  stencil(b,aged(linen,.783),'12',.041,(x,y,h)=>floor(x/.187,.242+y,h))
  if(fine){
    g.box(aged(iron,.826),edge,[.061,.057,.049],.005)
    g.pipe(brass,add(edge,[-.039,0,.025]),add(edge,[.039,0,.025]),.006,n)
    for(let j=0;j<12;j++){
      const a=tau*(j+.27)/12
      const p=rim(a,0)
      g.pipe(aged(hemp,.676),add(p,[0,-.016,0]),add(p,[0,.014,0]),.006,6)
    }
  }
}
