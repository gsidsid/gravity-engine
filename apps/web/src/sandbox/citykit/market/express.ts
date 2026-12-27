import {type Axes,type V,type Coating,X,Y,Z,add,mul,roll,tilt,tau} from '../../vessel/geometry'
import {metal} from '../../port/metalwork'
import {type Bench, sides, upright} from './craft.ts'
import {aged, ash, blueing, bolt, brass, buff, iron, nickel, scuffs} from './fabrication.ts'
import {linen, mill, oxide, pewter, tar, webbing} from './salvage.ts'
import {cubic, skin, strand} from './tailor.ts'
import {type Pattern, covering, fitted, flap, line, stencil} from './weave.ts'
import {letters} from './signs.ts'

const green=metal.enamel(0x344b42),felt=metal.grit(0x534b3c),bronze=metal.turned(0x836541)
const bond=metal.grit(0xb2a17f),paper=metal.grit(0x9f957d),seal=metal.enamel(0x7e312a)
const chalk=metal.ceramic(0x858f92),liner=metal.enamel(0x2c444f), boot=metal.elastic(0x222524)
const worn=metal.carbon(0x47382f),clay=metal.grit(0x72523b),bloom=metal.enamel(0x3d404c)

export function tubeCase(b:Bench){
  if(b.theme==='alpine')openCase(b)
  else if(b.theme==='ice')charger(b)
  else inclined(b)
}

// Open the complete barrel shell along one longitudinal cut. The rings
// on the ends carry the pneumatic seal and stay in the lower bed. All
// four turnbacks around the opening are independent visible surfaces.
function half(b:Bench,c:V,axes:Axes,paint:Coating,top:boolean){
  const [axis,up,left]=axes,t=top?-.25:.25,steps=b.fine?29:13
  const row=(x:number,r:number)=>line(steps,i=>{
    const a=tau*(t+.5*i)
    return add(c,add(mul(axis,x),add(mul(up,r*Math.cos(a)),mul(left,r*Math.sin(a)))))
  })
  const a=row(-.159,.084),d=row(.159,.084),p=row(-.159,.077),q=row(.159,.077)
  skin(b,paint,[a,d],false)
  skin(b,aged(mill,.726),[q,p],false)
  skin(b,aged(nickel,.87),[p,a],false)
  skin(b,aged(nickel,.87),[d,q],false)
  skin(b,iron,[[p[0],a[0]],[q[0],d[0]]],false)
  skin(b,iron,[[q[steps],d[steps]],[p[steps],a[steps]]],false)
}

function openCase(b:Bench){
  const {g,n,fine}=b
  const c:V=[0,.146,.023],cap=.084
  const at=(x:number,y:number,z:number):V=>add(c,[x,y,z])
  // Bakelite plinth with two recesses for the seals to clear the
  // leather-faced saddles. The wide foot is stable with the lid open.
  g.box(aged(felt,.657),[0,.009,.009],[.363,.018,.209],.006)
  g.box(aged(iron,.691),[0,.022,.014],[.368,.026,.214],.008)
  for(const s of sides){
    const x=s*.132
    g.box(aged(green,.911),[x,.045,.01],[.071,.052,.221],.009)
    for(const t of sides){
      g.beam(aged(iron,.864),[x,.049,.023+t*.082],[x,.116,.023+t*.085],.029,.044,.005)
      g.pipe(bronze,[x-.033,.107,.023+t*.08],[x+.033,.107,.023+t*.08],.013,n)
      bolt(b,[x,.071,.103*t+.013],.013,Y)
    }
    g.box(ash,[s*.166,.036,-.064],[.047,.042,.071],.01)
  }
  half(b,c,[X,Y,Z],green,false)
  const hinge=at(0,0,-cap)
  const lid=roll(-1.179)
  half(b,add(hinge,mul(lid[2],cap)),lid,green,true)
  for(const s of sides){
    const stop=s*.18
    // The telescoping cups protect a replaceable felt piston. Concentric
    // steps seat the rubber ring, with a square drive on the end cap.
    g.band(aged(green,.886),c,stop-.021,stop+.021,.084,0,.004,n*2)
    g.band(aged(nickel,.841),c,s*.173-.007,s*.173+.007,.087,.078,.002,n*2)
    g.band(felt,c,s*.206-.013,s*.206+.013,.103,0,.004,n*2)
    g.band(aged(ash,.693),c,s*.21-.003,s*.21+.003,.105,.097,.001,n*2)
    g.band(aged(iron,.841),c,s*.225-.009,s*.225+.009,.091,0,.003,n*2)
    g.band(aged(green,.816),c,s*.238-.007,s*.238+.007,.072,0,.004,n*2)
    g.pipe(aged(brass,.696),at(s*.239,0,0),at(s*.251,0,0),.038,10)
    g.box(tar,at(s*.251,0,0),[.007,.037,.017],.002)
    if(fine)for(let j=0;j<6;j++){
      const a=tau*j/6
      bolt(b,at(s*.245,.056*Math.cos(a),.056*Math.sin(a)),.011,[s,0,0])
    }
  }
  // Knuckle hinge uses alternating leaves, and a pair of sprung clips
  // lie down against the front while the carrier is being emptied.
  g.pipe(brass,at(-.172,0,-.085),at(.172,0,-.085),.0049,n)
  for(let i=-2;i<=2;i++)g.pipe(i%2?pewter:aged(bronze,.834),at(i*.061-.028,0,-.085),at(i*.061+.029,0,-.085),.009,n)
  for(const s of sides){
    const x=s*.091
    g.box(aged(iron,.823),at(x,-.019,.081),[.041,.032,.012],.004)
    g.pipe(aged(brass,.767),at(x-.026,-.009,.088),at(x+.026,-.009,.088),.007,n)
    g.beam(pewter,at(x,-.009,.091),at(x,-.047,.112),.008,.021,.002)
    g.box(aged(iron,.712),at(x,-.046,.111),[.037,.014,.012],.004)
    bolt(b,at(x,-.045,.117),.008)
    const lock=add(hinge,mul(lid[2],.167))
    g.box(aged(iron,.897),add(lock,[x,0,0]),[.051,.017,.013],.002,lid)
    g.pipe(bronze,add(lock,[x-.021,.008,0]),add(lock,[x+.021,.008,0]),.005,9)
  }
  // Inside the opening, an addressed manifest remains rolled around a
  // narrow sample vial. Several turns are visible under the broken seal.
  const order=at(-.013,-.023,.012)
  g.band(paper,order,-.123,.141,.051,0,.002,n*2)
  g.band(aged(iron,.734),order,-.14,-.12,.037,0,.003,n*2)
  g.band(aged(bronze,.83),order,.134,.158,.042,0,.004,n*2)
  for(const s of sides)g.band(webbing,order,s*.081-.009,s*.081+.009,.055,.049,.002,n*2)
  const face:Pattern=(u,v,h)=>{
    const a=1.511-v*1.394,r=.053+.003*v+.002*Math.sin(6.31*u)+h
    return add(order,[u*.14-.071,r*Math.cos(a),r*Math.sin(a)])
  }
  flap(b,bond,ash,face,10,9,.005)
  const form=fitted(face,10,9)
  if(fine){
    stencil(b,tar,'ST 82',.019,(x,y,h)=>form(.468+x/.14,.741+y/.075,h))
    for(let j=0;j<5;j++){
      const v=.093+j*.091
      covering(b,ash,(s,t,h)=>form(.084+s*(j%2?.55:.716),v+t*.021,h),5,1,.00091)
    }
    g.pipe(seal,at(.074,.012,.038),at(.079,.034,.042),.015,10)
    // A steel index card is fixed to the inside of the lifted cover.
    const card:Pattern=(u,v,h)=>{
      const a=-.788+v*1.523,r=.076-h
      return add(add(hinge,mul(lid[2],.084+r*Math.sin(a))),add(mul(lid[1],r*Math.cos(a)),[.234*(u-.5),0,0]))
    }
    covering(b,aged(iron,.833),card,5,14,.0016,.002)
    for(let j=0;j<5;j++)covering(b,j%3?aged(ash,.737):linen,(u,v,h)=>card(.114+u*(j%2?.583:.77),.111+j*.083+v*.026,.0016+h),6,1,.001)
    stencil(b,aged(buff,.811),'PUSH LOCK',.017,(x,y,h)=>card(.5+x/.234,.691+y/.116,.0016+h))
    strand(b,webbing,cubic(at(.079,.024,.043),at(.106,.036,.037),at(.099,.042,.016),at(.069,.028,.013),11),.0022,5)
    for(let k=0;k<11;k++){
      const u=-.139+.023*k
      const belt:Pattern=(t,v,h)=>{
        const a=1.781+.151*v-.068*t,r=.084+h
        return at(u+t*(k%3?.0129:.007),r*Math.cos(a),r*Math.sin(a))
      }
      covering(b,aged(iron,.703+.161*Math.cos(6.247*k)),belt,2,3,.0008,.0017)
    }
    bolt(b,[0,.035,-.074],.019,Y)
    scuffs(b,[-.169,.024,.121],X,Z,.336,.008,37,aged(pewter,.741),7)
  }
}


// Vertical inductive desk. A short return capsule waits for a thaw cycle
// on the left while the spring contacts in the heated block stay live.
// The keeper above the bore swings clear of the piston seals.
function charger(b:Bench){
  const {g,n,fine,tube}=b
  const x=-.098,z=.016,c:V=[x,.028,z]
  g.box(boot,[0,.011,.017],[.4,.022,.224],.01)
  g.box(aged(liner,.817),[.006,.029,-.001],[.466,.041,.27],.019)
  g.box(aged(iron,.786),[.018,.039,.129],[.388,.027,.027],.005)
  // Water drain, annular return brush and ceramic charging ring.
  g.turn(aged(pewter,.814),c,[[.003,0],[.003,.126],[.024,.126],[.041,.117],[.054,.113],
    [.052,.101],[.031,.098],[.018,.077],[.018,0]],n*2,upright)
  g.band(boot,c,.036,.053,.113,.101,.002,n*2,upright)
  g.band(liner,c,.013,.045,.104,.071,.003,n*2,upright)
  const piston=[.058,.244]
  for(let i=0;i<piston.length;i++){
    const y=piston[i]
    g.band(aged(nickel,.862),c,y-.021,y+.022,.091,0,.006,n*2,upright)
    for(const s of sides){
      const h=y+s*.009
      g.band(boot,c,h-.007,h+.005,.102,.086,.002,n*2,upright)
      if(fine)g.band(aged(ash,.723),c,h-.003,h+.001,.103,.099,.0008,n*2,upright)
    }
    g.band(aged(liner,.863),c,y-.006,y+.006,.094,.089,.001,n*2,upright)
  }
  // Cell shell in two insulated halves. Longitudinal ribs protect the
  // mating seam, and the cap is keyed below the full seal diameter.
  g.turn(chalk,c,[[.067,.069],[.076,.085],[.102,.087],[.116,.084],[.192,.084],[.214,.09],[.231,.084],[.235,.059]],n*2,upright)
  g.band(liner,c,.128,.178,.086,.08,.002,n*2,upright)
  g.band(aged(iron,.89),c,.259,.274,.078,.039,.003,n*2,upright)
  g.band(blueing,c,.264,.279,.059,0,.004,n,upright)
  g.box(aged(nickel,.867),[x,.307,z],[.093,.017,.029],.003)
  for(let j=0;j<10;j++){
    const a=tau*j/10
    const p=(r:number,y:number)=>add(c,[r*Math.sin(a),y,r*Math.cos(a)])
    g.pipe(j%4?aged(iron,.778):aged(liner,.744),p(.086,.086),p(.086,.214),.0056,7)
    bolt(b,p(.069,.274),.011,Y)
  }
  // Three external claws retract independently. The front jaw remains
  // down on this side of the ring, clear of the extraction path.
  for(const s of sides){
    const u=x+.115*s
    g.box(aged(iron,.85),[u,.132,z],[.039,.173,.063],.012)
    g.pipe(pewter,[u,.188,z-.046],[u,.188,z+.039],.019,n)
    g.beam(liner,[u,.184,z],[u-s*.023,.25,z],.021,.046,.004)
    g.box(aged(chalk,.819),[u-s*.02,.233,z],[.023,.046,.063],.006)
    bolt(b,[u,.188,z+.039],.015)
  }
  g.pipe(iron,[x-.036,.064,.131],[x+.036,.064,.131],.009,n)
  g.box(aged(brass,.796),[x,.077,.132],[.032,.038,.018],.003)
  // Heated vertical back and converter with an open strap link.
  g.box(aged(iron,.757),[.111,.153,-.074],[.216,.24,.112],.023)
  g.box(aged(chalk,.888),[.136,.135,.012],[.173,.195,.219],.021)
  g.box(blueing,[.139,.142,.122],[.144,.147,.024],.007)
  g.box(b.m.glass,[.138,.176,.132],[.123,.059,.014],.005)
  g.box(aged(nickel,.798),[.139,.104,.134],[.116,.043,.012],.004)
  for(let j=0;j<4;j++){
    const u=.097+.028*j
    g.box(boot,[u,.101,.141],[.022,.02,.007],.003)
    if(fine)g.box(j===2?b.m.signal:ash,[u,.111,.143],[.009,.005,.005])
  }
  if(fine){
    letters(b,'THAW',[.139,.178,.14],.022,b.m.signal)
    for(let j=0;j<7;j++)g.box(aged(iron,.838),[.22,.137,-.048+.018*j],[.017,.131,.009],.002)
    for(let j=0;j<3;j++)g.box(ash,[.12,.116+j*.029,-.131],[.131,.014,.008])
    for(const y of [.084,.213])for(const u of [.079,.198])bolt(b,[u,y,.134],.01)
    scuffs(b,[-.161,.041,.1425],X,Z,.323,.006,28,pewter,7)
    const terminal:V=[.022,.11,-.089]
    g.pipe(aged(iron,.779),terminal,[.022,.269,-.089],.011,n)
    strand(b,webbing,cubic([.022,.26,-.089],[-.089,.299,-.154],[-.214,.21,-.151],[-.212,.131,.006],18),.0051,6)
  }
  // Cooling hoop doubles as a carry handle.
  tube(iron,[[.061,.222,-.056],[.061,.307,-.056],[.197,.307,-.056],[.197,.22,-.056]],.011,.027)
  g.pipe(boot,[.094,.307,-.056],[.164,.307,-.056],.017,n)
}


// A sloping catch for a smaller gravity return line. The ram nose points
// downhill. Three thin sacrificial wipers and the tapered shoulder deflect
// fines into the tray, leaving the latch and serial drum at the high end.
function inclined(b:Bench){
  const {g,n,fine}=b
  const frame=tilt(.323),c:V=[.004,.174,.006]
  const point=(u:number,v:number,d:number):V=>add(c,add(mul(frame[0],u),add(mul(frame[1],v),[0,0,d])))
  const radius=(x:number,a:number,r:number)=>point(x,Math.cos(a)*r,Math.sin(a)*r)
  // Three surfaces of the sheet metal drip tray and a separate bed.
  g.box(aged(oxide,.801),[0,.009,.017],[.435,.018,.232],.007)
  g.box(aged(felt,.727),[0,.021,.012],[.407,.015,.23],.005)
  for(const s of sides){
    const z=.012+s*.113
    g.box(aged(nickel,.713),[.012,.035,z],[.427,.038,.024],.005)
    for(const x of [-.158,.112,.189])bolt(b,[x,.054,z],.012,Y)
  }
  // Left hand end stop and a tall two-sided swing gate.
  for(const s of sides){
    const z=.006+s*.064
    g.beam(aged(iron,.81),[-.161,.024,z],[-.132,.117,z],.026,.024,.004)
    g.beam(aged(clay,.894),[.066,.037,z],[.173,.201,z],.028,.037,.005)
    g.beam(aged(iron,.714),[.209,.027,z],[.168,.196,z],.022,.031,.004)
    g.pipe(blueing,[.168,.193,z-s*.026],[.168,.193,z+s*.029],.025,n)
    bolt(b,[.168,.193,z+s*.029],.016,[0,0,s])
    g.box(aged(iron,.798),[.112,.063,z],[.123,.071,.043],.009)
  }
  g.pipe(iron,[-.134,.116,-.074],[-.134,.116,.087],.017,n)
  g.box(aged(mill,.884),[.143,.056,-.001],[.112,.096,.14],.009)
  g.pipe(iron,[.164,.14,-.064],[.164,.141,.074],.022,n)
  g.pipe(aged(iron,.762),[.164,.176,-.072],[.163,.174,.097],.016,n)
  g.beam(aged(bloom,.867),[.167,.176,.098],[.222,.216,.108],.022,.013,.003)
  g.pipe(oxide,[.214,.21,.108],[.241,.227,.118],.017,n)
  // A pressure-equalised carrier body with generous rotational clearance
  // between the catches and the dispatch bores.
  g.turn(aged(clay,.83),c,[[-.243,0],[-.243,.019],[-.231,.036],[-.202,.055],[-.147,.06],[-.137,.058],
    [.078,.059],[.139,.062],[.173,.065],[.221,.061],[.237,.049],[.237,0]],n*2,frame)
  g.band(steelGrey,c,-.215,-.198,.052,.034,.003,n*2,frame)
  for(const s of sides){
    const u=s<0?-.168:.176
    g.band(aged(iron,.833),c,u-.034,u+.034,.066,.053,.003,n*2,frame)
    for(let i=-1;i<=1;i++){
      const h=u+.017*i
      g.band(i===0?worn:boot,c,h-.006,h+.006,.082,.064,.002,n*2,frame)
    }
  }
  // Axial guard bars stand off the stained textile isolation sleeve.
  g.band(aged(felt,.849),c,-.109,.092,.061,.056,.002,n*2,frame)
  for(let j=0;j<11;j++){
    const a=tau*j/11
    g.pipe(j===4?bronze:aged(iron,.879),radius(-.131,a,.063),radius(.117,a,.063),.004,6)
  }
  for(const x of [-.118,.105])g.band(worn,c,x-.014,x+.014,.067,.051,.004,n*2,frame)
  g.band(aged(bronze,.872),c,.129,.145,.069,.055,.003,n*2,frame)
  g.band(blueing,c,.213,.231,.064,.027,.005,n*2,frame)
  g.band(iron,c,.229,.245,.046,0,.006,n*2,frame)
  g.box(aged(brass,.836),point(.246,.002,.003),[.012,.068,.017],.003,frame)
  for(let j=0;j<8;j++){
    const a=tau*j/8
    bolt(b,radius(.231,a,.054),.009,frame[0])
    if(fine)g.pipe(j===4?aged(brass,.919):ash,radius(.105,a,.066),radius(.109,a,.07),.004,n)
  }
  // A single punched paper strip is captured by both guard ferrules.
  // Follow the curvature of the pressure tube instead of adding a plate.
  const strip:Pattern=(u,v,h)=>radius((u-.542)*.214,1.869-v*.894,.067+h)
  covering(b,aged(bond,.764),strip,8,10,.0018,.007)
  if(fine){
    stencil(b,tar,'309',.026,(x,y,h)=>strip(.384+x/.214,.542+y/.059,.0018+h))
    for(let j=0;j<9;j++){
      const u=.61+j*.029
      covering(b,aged(ash,.789),(a,v,h)=>strip(u+a*(j%2?.01:.016),.241+.559*v,.0018+h),1,6,.0011)
    }
    for(const x of [-.114,.108])for(let j=0;j<13;j++){
      const a=tau*j/13
      g.pipe(aged(iron,.71),radius(x-.006,a,.065),radius(x+.004,a,.066),.0037,6)
    }
    const tension=line(53,t=>{
      const a=tau*8*t
      return [.128+.063*t+.009*Math.cos(a),.179-.089*t+.006*Math.cos(a),-.095+.011*Math.sin(a)]
    })
    strand(b,aged(iron,.893),tension,.003,5)
    g.pipe(aged(pewter,.816),[.161,.178,-.073],tension[0],.0048,n)
    g.pipe(aged(pewter,.816),[.188,.053,-.097],tension.at(-1)!, .0058,n)
    scuffs(b,[-.154,.04,.137],X,Z,.337,.009,136,aged(oxide,.819),9)
  }
}
const steelGrey=metal.satin(0x606364)
