import {type V, X, Y, tau, add, sub, mul, unit} from '../../vessel/geometry'
import {metal} from '../../port/metalwork'
import {type Bench, sides, coal, upright, forward} from './craft.ts'
import {aged, ash, bolt, brass, blueing, buff, iron, nickel, noise, scuffs} from './fabrication.ts'
import {linen, mill, oxide, pewter, scale, webbing} from './salvage.ts'
import {cubic, skin, strand} from './tailor.ts'
import {type Fabric, type Pattern, bag, covering, fold, line, stencil} from './weave.ts'

const rough=metal.grit(0x8e7250),thread=metal.cord(0xa59069),warp=metal.cord(0x57402c)
const oil=metal.grit(0x513f30),ink=metal.grit(0x322b24),seal=metal.enamel(0x6d3025)
const foil=metal.grit(0x868b86),film=metal.grit(0x454f4e),fibre=metal.cord(0x343d40)
const salt=metal.enamel(0x335260),isotope=metal.enamel(0x976137),resin=metal.elastic(0x2f3535)
const ochre=metal.grit(0x775138),canopy=metal.grit(0x69644b),lead=metal.carbon(0x3e3835)

// Darn the corner of the bag where it rubs on the side of the belt.
// A hand seam bites through both the new canvas and the worn layer.
function repair(b:Bench,at:Fabric){
  const patch:Pattern=(u,v,h)=>at(-1.28+.547*u+.081*v,.187+.125*v-.012*u+.005*Math.sin(u*4.3),h)
  covering(b,aged(rough,.754),patch,8,6,.0031)
  if(!b.fine)return
  for(let i=0;i<4;i++){
    const p=(t:number,h:number)=>i===0?patch(t,.052,h):i===1?patch(t,.943,h):patch(i===2?.056:.947,t,h)
    for(let j=0;j<9;j++){
      const a=(j+.157)/9,v=(j+.84)/9
      const edge=p(a,.0014),end=p(v,.0012)
      strand(b,j===7?warp:thread,[edge,p(a+.021,.0039),p(v-.023,.0041),end],.00092,5)
    }
  }
  const o=at(-1.155,.204,.002)
  strand(b,thread,cubic(o,add(o,[-.024,-.031,.007]),add(o,[-.017,-.047,-.008]),at(-1.112,.13,.006),8),.001,5)
}

function hopper(b:Bench){
  const {g,fine,n}=b
  const width=fine?64:36
  // Tarred runners lift coarse sacking out of standing water. The tow
  // strap passes underneath the scuffed stop on the front edge.
  for(const s of sides){
    const x=s*.157
    g.box(aged(oil,.712),[x,.018,.001],[.082,.036,.411],.008)
    g.box(mill,[x,.026,.197],[.088,.039,.034],.004)
    g.box(iron,[x,.042,.226],[.086,.061,.024],.004)
    bolt(b,[x,.043,.238],.016)
  }
  for(let i=0;i<5;i++){
    const z=(i-2)*.091
    g.box(aged(oil,.85+.34*noise(i+1.12)),[0,.046,z],[.444-.018*noise(8*i),.027,.085],.003)
    for(const s of sides)bolt(b,[s*.192,.0595,z+.006],.014,Y)
    if(fine)scuffs(b,[-.193,.0595,z+.019],X,Y,.373,.008,i+6,rough,6)
  }
  const cloth=bag(b,rough,[
    [.057,.149,.173,-.008],[.069,.174,.206,-.006],[.092,.205,.233,-.003],
    [.113,.213,.249,0,-.003],[.129,.211,.245,-.001,-.005],[.146,.203,.242,.003,-.01],
    [.16,.211,.236,.008,-.014],[.201,.224,.238,.012,-.018],[.231,.214,.23,.015,-.022],
    [.263,.211,.226,.016,-.023],[.305,.211,.234,.015,-.023],[.366,.198,.224,.013,-.026],
    [.413,.179,.215,.011,-.021],[.428,.17,.21,.009,-.018],[.446,.174,.204,.005,-.013],
    [.465,.168,.193,-.001,-.004],[.511,.132,.142,-.01,.013],[.546,.089,.085,-.018,.024],
    [.568,.051,.052,-.023,.032],[.583,.04,.043,-.028,.038],[.606,.042,.043,-.032,.041],
    [.624,.064,.075,-.035,.041],[.653,.089,.108,-.042,.041],[.68,.097,.126,-.058,.033],
  ],2.24,(a,y,j)=>{
    const heel=fold(y-.137-.034*Math.sin(a*2),.056)
    const shoulder=fold(y-.516,.089)
    const crown=fold(y-.68,.051)
    const pinch=.005*Math.cos(5*a+y*12)+.003*Math.cos(3*a-y*36)
    const flute=.023*Math.sin(9*a+y*8)+.012*Math.cos(13*a-y*13)+.006*Math.sin(17*a+y*21)
    const edge=.027*fold(y-.227-.142*Math.sin(a+2.43),.021)*fold(a-1.34,.933)
    const crush=(.016*Math.sin(7*a-y*18)+.009*Math.sin(3*a+y*36))*heel
    const shell=pinch+flute*(shoulder*.661+.87*crown)*(fine?1:.55)+crush-edge
    const waviness=heel*.018*Math.cos(3*a+1.3)+shoulder*.009*Math.sin(5*a-.44)+crown*(.019*Math.cos(4*a)+.011*Math.sin(3*a))*(fine?1:.67)
    return j===0?[0,0]:[shell,waviness]
  },width,true)
  // The open selvage returns to the knot. A dark folded lining closes
  // the view into the tied neck without an opaque lid on the bag.
  const ring=(y:number,h:number,dy=0)=>line(width,t=>add(cloth(t*tau,y,h),[0,dy,0])).slice(0,-1)
  skin(b,aged(rough,1.117),[ring(.663,.0004),ring(.674,.0028),ring(.68,.001),ring(.68,-.002,.002),ring(.68,-.004)])
  const shade=ring(.605,-.007)
  skin(b,aged(oil,.841),[ring(.68,-.004),ring(.653,-.006),ring(.624,-.006),shade])
  for(let j=0;j<width;j++)g.face([[.041,.586,-.032],shade[j],shade[(j+1)%width]],ink,Y)
  // A stencilled mass and grade follow the lower belly. One ripped seam
  // and an actual replacement panel are separate patterns.
  const printing:Pattern=(x,y,h)=>cloth(x/.225+.045*y,.318+y-.098*x,h)
  stencil(b,aged(ink,.816),'25 KG',.057,printing)
  stencil(b,oil,'RUSK 04',.024,(x,y,h)=>printing(x+.008,y-.047,h))
  const join:Pattern=(u,v,h)=>cloth(1.52+.059*u+.144*Math.sin(v*3.5),.075+v*.476,h)
  covering(b,aged(oil,1.22),join,2,24,.0036,.004)
  repair(b,cloth)
  if(fine){
    const rule:Pattern=(u,v,h)=>printing(u*.241-.124,v*.005+.041+.001*Math.sin(u*7.4),h)
    covering(b,ink,rule,24,1,.001)
    for(let i=0;i<32;i++){
      const u=(i+.19)/32
      g.pipe(thread,join(.34,u,.0014),join(.718,u+.019,.0043),.0014,5)
    }
    // Streaks of wet earth wick upwards from the bottom fold.
    for(let i=0;i<54;i++){
      const a=tau*noise(i+83),h=.013+.058*noise(i+1.77)**3
      const w=.02+.128*noise(91*i+16)**2,base=.076+.037*noise(i+46)
      covering(b,aged(oil,1.215+.32*noise(i+9.61)),
        (u,v,d)=>cloth(a+(u-.5)*w*(1-.46*v)-.009*v,base+v*h+.001*Math.sin(u*8.2+3*i),d),2,4,.0012+.0007*noise(i+8.9),.0026)
    }
  }
  // Continuous turns of coir and two loose tails under the seal.
  const lashing=(t:number):V=>{
    const a=t*tau*3.34-.7
    return [.039+.057*Math.sin(a),.579+.028*t,.06*Math.cos(a)-.028]
  }
  strand(b,warp,line(fine?109:48,lashing),.0057,7)
  if(fine)strand(b,aged(thread,.776),line(89,t=>{
    const a=t*tau+.65
    return [.04+.063*Math.sin(a),.593+.003*Math.cos(7*a),-.029+.065*Math.cos(a)]
  }),.0029,6)
  const knot:V=[.067,.596,.025]
  strand(b,warp,cubic(knot,[.125,.655,.073],[.176,.573,.119],[.083,.589,.013],fine?21:11),.0055,7)
  strand(b,thread,cubic(knot,[.127,.548,.068],[.166,.541,.096],[.139,.491,.127],fine?15:8),.0048,6)
  strand(b,warp,cubic([.042,.582,.018],[.085,.573,.129],[.13,.437,.165],[.086,.417,.178],fine?21:10),.0051,6)
  const wax:V=[.109,.542,.107]
  g.band(brass,wax,-.012,.012,.021,.008,.002,n,forward)
  g.turn(seal,wax,[[.005,0],[.005,.018],[.012,.021],[.016,.017],[.02,.01],[.02,0]],n,forward)
  strand(b,thread,cubic(knot,[.079,.576,.119],[.104,.569,.081],wax,11),.0027,6)
  if(fine){
    for(const t of sides)g.pipe(aged(seal,1.279),[.109,.55,.127],[.109+t*.008,.537,.126],.0019,6)
    for(let i=0;i<5;i++)g.pipe(aged(thread,.731+.38*noise(6+i)),[.139,.492,.125],[.138+.012*noise(i),.462+.013*noise(i+21),.141+.009*noise(71+i)],.0013,5)
  }
}

// A dry argon pillow for the cold belt. Two opposed vacuum shoes hold
// the lower gusset while a lock bar clamps the folded loading seam. No
// loose cord or metal handle is required to open the sample port.
function frost(b:Bench){
  const {g,fine,n,tube}=b
  // Stainless landing frame sized to the return conveyor. The dark
  // wear strip meets the belt. Recesses expose the actual seal layer.
  g.box(resin,[0,.021,.002],[.451,.03,.29],.012)
  g.loft(blueing,[[.017,.157,.231,.039],[.031,.172,.246,.048],[.073,.183,.254,.057],
    [.091,.175,.237,.041],[.096,.16,.221,.037]],[0,0,0],upright)
  for(const s of sides){
    g.box(film,[s*.124,.026,.006],[.097,.037,.356],.012)
    g.box(coal,[s*.124,.013,.005],[.076,.026,.327],.007)
    g.box(salt,[s*.127,.082,.17],[.143,.058,.052],.014)
    g.box(aged(iron,.841),[s*.131,.081,.193],[.121,.039,.016],.006)
    for(const t of sides)bolt(b,[s*.131+t*.043,.082,.201],.017)
  }
  const cloth=bag(b,foil,[
    [.078,.129,.203],[.091,.146,.224],[.108,.167,.231],[.123,.163,.226],
    [.146,.174,.234],[.172,.169,.235,-.003],[.207,.167,.234,-.004],
    [.235,.173,.226,-.006],[.252,.17,.224,-.008],[.294,.169,.219,-.011],
    [.348,.171,.213,-.014],[.394,.167,.21,-.015],[.442,.158,.212,-.016],
    [.468,.154,.219,-.016],[.491,.149,.213,-.018],[.518,.15,.224,-.021],
    [.535,.143,.229,-.024],[.55,.115,.224,-.029],[.564,.092,.217,-.035],
    [.58,.069,.229,-.044],[.594,.023,.238,-.052],[.616,.009,.241,-.054],
  ],6,(a,y,j)=>{
    const ang=Math.atan2(Math.abs(Math.sin(a)),Math.abs(Math.cos(a)))
    const gusset=fold(ang-1.571,.16)
    const top=fold(y-.529,.044),heel=fold(y-.142,.045)
    const pleat=fold(y-.524+.18*(.88-ang),.015)
    const middle=fold(y-.321,.19)
    const deflect=-.024*gusset-.013*fold(y-.25,.031)*Math.abs(Math.sin(a))
    const tear=.007*Math.sin(a*15.67+y*27)+.005*Math.sin(8*a-y*46)
    const wrinkle=deflect*(top+heel*.78+middle*.56)+(top+heel)*tear-.016*pleat
    const stress=.003*Math.sin(7*a+y*35)+.004*Math.cos(3*a-y*27)
    return j===0||y>.587?[0,0]:[wrinkle+stress,.008*(heel+top)*Math.sin(4*a+.29)]
  },fine?56:24)
  // Draw out a doubled silver gusset from the heat seal and fold both
  // layers over the crimp rod. The right-hand jaw is still locked shut.
  const edge=(t:number,y:number,z:number,k:number)=>[
    (t-.5)*.486,y+.0031*Math.sin(27*t)*k,z+.0028*Math.cos(29*t)*k,
  ] as V
  const sleeve=[
    [.602,-.038,1],[.626,-.045,1],[.643,-.039,.7],[.654,-.023,.33],
    [.655,-.001,.81],[.646,.014,1],[.622,.027,1],[.606,.026,1.31],
  ]
  const seam=sleeve.map(([y,z,k])=>line(fine?44:9,t=>edge(t,y,z,k)))
  skin(b,aged(foil,.857),seam.slice().reverse(),false)
  const inner=seam.map((row,j)=>row.map((p,i)=>{
    const [_,dy,dz]=sub(seam[Math.min(seam.length-1,j+1)][i],seam[Math.max(0,j-1)][i])
    return add(p,mul(unit([0,-dz,dy]),.004))
  }))
  skin(b,film,inner,false)
  for(const s of sides){
    const i=s===1?seam[0].length-1:0
    skin(b,salt,seam.map((row,j)=>s<0?[row[i],inner[j][i]]:[inner[j][i],row[i]]),false)
  }
  skin(b,fibre,[...seam.slice(-1),...inner.slice(-1)],false)
  g.pipe(iron,[-.249,.633,-.01],[.252,.633,-.01],.014,n)
  for(const s of sides){
    const x=.206*s
    g.box(film,[x,.619,-.017],[.042,.093,.119],.016)
    g.box(salt,[x,.625,-.014],[.035,.11,.132],.015)
    g.box(s===1?isotope:mill,[x,.658,.049],[.042,.032,.025],.006)
    bolt(b,[x,.611,.052],.016)
  }
  if(fine){
    for(let j=0;j<23;j++){
      const t=.164+j*.03
      g.beam(aged(film,.965+.42*noise(77+j)),edge(t,.61,.028,1.2),edge(t-.01,.63,.024,1),.004,.005)
    }
  }
  // Two insulating side grips swing off the over-centre cam housings.
  for(const s of sides){
    const x=s*.234
    for(const t of sides){
      const z=t*.096-.011
      const brace:Pattern=(u,v,h)=>cloth(s*(1.571-t*.471)+.232*(u-.5),.094+.329*v,h)
      covering(b,film,brace,fine?5:1,fine?14:6,.004,.005)
      g.box(salt,[x,.334,z],[.042,.191,.071],.013)
      g.box(aged(iron,.875),[s*.255,.358,z],[.024,.058,.051],.009)
      g.pipe(pewter,[x,.357,z],[s*.273,.358,z],.019,n)
      bolt(b,[s*.273,.358,z],.022,[s,0,0])
      if(fine)for(const y of [.26,.415])bolt(b,[s*.255,y,z],.016,[s,0,0])
    }
    tube(fibre,[[x,.379,-.107],[s*.279,.51,-.107],[s*.279,.51,.085],[x,.379,.085]],.0114,.037)
    g.pipe(film,[s*.279,.51,-.067],[s*.279,.51,.033],.017,n)
    if(fine)for(let j=0;j<6;j++)g.pipe(aged(film,.756),[s*.279,.51,-.057+j*.015],[s*.279,.51,-.05+j*.015],.018,n)
  }
  // A tensile web keeps pressure off the welded gusset at the bottom.
  const belt:Pattern=(u,v,h)=>cloth((u-.47)*tau,.183+v*.048+.012*Math.cos(5*u+.83),h)
  covering(b,film,belt,fine?88:28,fine?4:1,.006,.006)
  const gauge:V=[.11,.393,.139]
  g.turn(resin,gauge,[[-.031,0],[-.029,.061],[-.003,.068],[.01,.069],[.015,.059],[.014,.039]],n*2,forward)
  g.band(pewter,gauge,.004,.023,.058,.037,.003,n*2,forward)
  g.band(salt,gauge,.013,.034,.046,0,.004,n,forward)
  g.turn(isotope,gauge,[[.028,.038],[.039,.035],[.041,.028],[.04,0]],n,forward)
  g.box(buff,[.117,.407,.18],[.006,.026,.003])
  for(const s of sides)g.box(resin,[.11+s*.037,.394,.173],[.016,.049,.016],.004)
  if(fine){
    for(let i=0;i<8;i++){
      const a=i*tau/8
      bolt(b,add(gauge,[.051*Math.sin(a),.051*Math.cos(a),.023]),.008)
    }
    strand(b,webbing,cubic([.15,.394,.171],[.19,.355,.214],[.139,.32,.201],[.104,.342,.155],17),.0029,6)
    const scan:Pattern=(x,y,h)=>cloth((x-.063)/.221,.377+y,h)
    stencil(b,salt,'32',.077,scan)
    stencil(b,ink,'NITRO',.02,(x,y,h)=>scan(x-.004,y+.058,h))
    for(let i=0;i<31;i++){
      const u=(i-16)*.0056-.043
      const len=.016+.013*noise(739+i)
      covering(b,aged(ash,.896+.15*noise(151+i)),
        (a,d,h)=>cloth((u+a*(i%3?.0022:.0039))/.221,.277+d*len,h),1,3,.0011)
    }
  }
}
export function grain(b:Bench){
  if(b.theme==='ice')frost(b)
  else if(b.theme==='alpine')hopper(b)
  else hoist(b)
}
// On the escarpment they drag sacks through the freight shafts. Split
// steel thimbles carry the weight down to the salvaged runner, leaving
// the sample plug and the smaller fabric handles free.
function hoist(b:Bench){
  const {g,n,fine}=b
  const root:V=[0,0,0]
  g.turn(lead,root,[[0,0],[0,.178],[.008,.191],[.021,.192],[.041,.224],[.072,.241],[.074,.235],[.056,.202],[.03,.178],[.03,0]],n*2,upright)
  g.band(oxide,root,.05,.087,.248,.218,.004,n*2,upright)
  g.band(aged(pewter,.858),root,.069,.084,.251,.243,.002,n*2,upright)
  const ribs=6
  const cloth=bag(b,ochre,[
    [.03,.156,.166],[.061,.213,.215],[.088,.225,.223],[.111,.252,.249],[.146,.266,.259],
    [.163,.263,.265],[.178,.261,.268],[.197,.256,.259],[.211,.253,.256],[.235,.263,.262],
    [.269,.259,.257],[.317,.249,.247],[.342,.227,.237],[.359,.212,.22],
    [.381,.202,.195],[.406,.177,.166],[.426,.132,.125],[.441,.097,.094],
  ],2,(a,y,j)=>{
    const t=fold(y-.251,.172),edge=fold(y-.146,.042)
    const knot=.013*Math.sin(11*a+y*17)+.006*Math.sin(17*a-y*19)
    const dent=-.024*fold(Math.cos(.5*a*ribs),.32)*t
    const seam=-.017*fold(y-.223-.044*Math.sin(a*3),.017)
    const h=.009*t*Math.sin(6*a+.26)
    if(!j||j===17)return [0]
    return [t*(.005*Math.sin(4*a+.31)+.003*Math.cos(9*a-y*47))
      +knot*(edge+fold(y-.394,.045))*.611+dent+seam,h]
  },fine?72:24)
  const port:V=[0,.415,0]
  g.turn(oxide,port,[[-.022,.147],[-.008,.145],[.019,.111],[.04,.104],[.041,.067]],n*2,upright)
  g.band(aged(pewter,.716),port,.027,.051,.119,.062,.005,n*2,upright)
  g.band(coal,port,.046,.057,.097,.055,.002,n,upright)
  g.band(canopy,port,.055,.078,.089,0,.005,12,upright)
  g.box(scale,[0,.496,.013],[.124,.028,.036],.008)
  if(fine){
    for(let j=0;j<8;j++){
      const a=tau*j/8
      bolt(b,[.108*Math.sin(a),.466,.108*Math.cos(a)],.014,Y)
      g.pipe(aged(pewter,.741),[.114*Math.sin(a),.431,.114*Math.cos(a)],[.151*Math.sin(a),.394,.151*Math.cos(a)],.0043,6)
    }
  }
  const belt:Pattern=(u,v,h)=>cloth((u-.5)*tau,.198+v*.034+.009*Math.sin(12.566*u+.1),h)
  covering(b,aged(canopy,.798),belt,fine?91:34,fine?4:1,.006,.008)
  // Form the pockets into which the vertical wire slings bite. Hemmed
  // fabric spreads the point load at each change of angle.
  const pin:V=[0,.587,.004]
  g.pipe(iron,[-.086,pin[1],pin[2]],[.086,pin[1],pin[2]],.016,n)
  for(const s of sides){
    g.pipe(nickel,[.061*s,.587,.004],[.088*s,.587,.004],.026,8)
    bolt(b,[.088*s,.587,.004],.021,[s,0,0])
  }
  const clevis=line(fine?47:22,t=>{
    const a=t*Math.PI
    return [.063*Math.cos(a),.587+.098*Math.sin(a)**.77,.004]
  })
  strand(b,aged(pewter,.737),clevis,.0168,fine?12:7)
  for(let j=0;j<ribs;j++){
    const a=(j+.5)*tau/ribs,s=Math.sin(a)<0?-1:1
    const lug=(r:number,y:number,d=0):V=>[r*Math.sin(a)+d*Math.cos(a),y,r*Math.cos(a)-d*Math.sin(a)]
    g.pipe(scale,lug(.216,.059),lug(.27,.059),.025,8)
    const join:Pattern=(u,v,h)=>cloth(a+(u-.5)*.171,.087+v*.277,h)
    covering(b,aged(canopy,.906),join,fine?4:1,fine?16:8,.008,.009)
    const body:V[]=[
      lug(.264,.052),lug(.27,.09),lug(.269,.136),lug(.267,.179),lug(.267,.235),
      lug(.259,.289),lug(.238,.343),lug(.206,.388),lug(.172,.421),
      [.045*s,.567,.036*Math.cos(a)],[.036*s,.593,.004],
    ]
    strand(b,aged(webbing,1.16),body,.0091,fine?9:6)
    const cover=(r:number,y:number,t:number)=>[
      r*Math.sin(a)+Math.cos(a)*Math.sin(t*14*tau)*.0071,y,
      r*Math.cos(a)-Math.sin(a)*Math.sin(t*14*tau)*.0071,
    ] as V
    if(fine){
      // Heat-shrunk collars keep the hoisting cables from unlaying.
      g.pipe(iron,body[1],body[2],.012,8)
      g.pipe(aged(nickel,.78),body[7],body[8],.013,10)
      const twist=line(70,t=>{
        const f=t*3,i=Math.min(2,Math.floor(f)),u=f-i
        const p=add(mul(body[2+i],1-u),mul(body[3+i],u))
        return cover(Math.hypot(p[0],p[2])+.008*Math.cos(t*14*tau),p[1],t)
      })
      strand(b,aged(pewter,.794),twist,.0025,5)
      for(const h of [.096,.113,.132])g.pipe(pewter,lug(.269,h),lug(.269,h+.004),.0134,7)
    }
    for(const sign of sides){
      const crossed=line(fine?24:7,t=>cloth(a+sign*t*tau/ribs,.09+.242*t,
        .003+Math.sin(Math.PI*t)*(.01+(sign===1?.01:0)*fold(t-.5,.126))))
      strand(b,sign>0?warp:ash,crossed,.0049,fine?7:5)
    }
    if(fine)for(let k=0;k<10;k++){
      const a0=(k+.4)*.096
      g.pipe(linen,join(.16,a0,.007),join(.31,a0+.041,.0091),.0015,5)
    }
  }
  // The quick-release ticket is crimped onto one tether. Identifiers
  // stay on the closure, away from the abrasion zone at the belly.
  g.pipe(aged(iron,.701),[-.016,.573,-.033],[.016,.572,.042],.028,n)
  g.box(lead,[.023,.546,.039],[.071,.049,.036],.006)
  bolt(b,[.044,.539,.057],.02)
  if(fine){
    for(let j=0;j<3;j++)g.box(j===0?brass:oxide,[.004,.533+.008*j,.057],[.021,.004,.003])
    // Paired alignment marks tell the mill which end to unroll.
    stencil(b,aged(linen,.765),'M9',.041,(x,y,h)=>cloth(.026+x/.251,.291+y,h))
  }
}
