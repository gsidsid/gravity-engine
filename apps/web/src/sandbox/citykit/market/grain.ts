import {type V, type Coating, X, Z, add, tau} from '../../vessel/geometry'
import {type Bench, sides, coal, forward, upright, web} from './craft.ts'
import {aged, iron, ash, label, nickel, bolt, blueing, noise, scuffs, brass} from './fabrication.ts'
import {linen, mill, tar, pewter, mesh, oxide, scale, runoff, harness} from './salvage.ts'
import {dispenser, dryScales} from './rationLine.ts'
import {bagLine, coldArcade} from './grainCounters.ts'
import {flourBag,packet} from './bakery.ts'
import {jobs,workBar,bins} from './trade.ts'
import {counter, counterTop} from './booth.ts'
import {register, orderRail, handwheel} from './orders.ts'
import {flaps, push, cheek} from './machinery.ts'

export function hopper(b:Bench,c:V,r:number,h:number,stock:Coating){
  const {g,n,fine}=b
  g.turn(stock,c,[[0,0],[0,.27*r],[h*.136,.27*r],[h*.497,r],[h*.984,r],[h,.883*r],[h,.837*r],
    [h*.51,.837*r],[h*.15,.187*r],[h*.125,0]],n*2,upright)
  g.band(mill,c,.061,.16,r*.381,0,.015,n,upright)
  g.band(aged(iron,.777),c,h*.483,h*.514,r*1.028,r*.924,.004,n*2,upright)
  g.band(ash,c,h-.071,h+.013,r*1.041,r*.802,.009,n*2,upright)
  const [x,y,z]=c
  if(fine){
    for(let i=0;i<8;i++){
      const a=i*tau/8
      const p=(v:number):V=>[x+r*Math.sin(a),y+h*v,z+r*Math.cos(a)]
      g.pipe(aged(iron,.726),p(.501),p(.956),.011,7)
    }
    g.box(mill,[x,y+.736*h,z+r],[.227,.137,.047],.009)
    label(b,[x,y+.736*h,z+r+.0235],.182,.077,'G2',linen,tar,true)
  }
}

export function grain(b:Bench){
  const {m,theme}=b
  if(theme==='ice'){
    coldArcade(b)
    dispenser(b)
    return
  }
  grinder(b)
  flourBag(b,[-1.562,.102,1.299],.286,.456)
  reserves(b)
  if(theme==='badlands'){
    bagLine(b)
    dryScales(b)
  }else{
    counter(b,.886,.896,2.69,.966,m.panel)
    retail(b)
  }
}
// A belt drives the first pair of rollers. The second turns through a
// smaller reduction wheel behind the screen. The wheel centres stay put
// across all three buildings so the egress and service route can be shared.
function grinder(b:Bench){
  const {g,m,n,fine,theme}=b
  const x=-1.552,body=aged(m.panel,.689)
  g.box(blueing,[x,.207,.232],[1.207,.219,.962],.035)
  g.box(aged(iron,.677),[x,.428,.166],[1.104,.328,.963],.019)
  g.box(m.frame,[x,.981,.091],[1.262,.934,.749],.021)
  g.box(mill,[x,.594,.221],[1.319,.104,.994],.021)
  for(const s of sides){
    const u=x+.549*s
    g.box(body,[u,.366,.612],[.182,.479,.233],.029)
    g.box(iron,[u,.187,.671],[.201,.118,.166],.014)
    g.box(aged(ash,.718),[u,.98,.566],[.107,.747,.324],.009)
    if(fine){
      bolt(b,[u,.184,.754],.047)
      runoff(b,[u,.515,.7285],Z,.111,.226,aged(oxide,.791),55+s,9)
    }
  }
  g.box(body,[x,1.417,.154],[1.363,.169,1.15],.024)
  g.box(aged(iron,.887),[x,1.491,.174],[1.329,.066,1.146],.014)
  g.box(mill,[x,1.398,.732],[1.151,.104,.038],.009)
  label(b,[x+.106,1.4,.751],.412,.074,'ROLLER 6',linen,tar,true)
  const throat:V=[x,1.514,.127]
  if(theme==='alpine'){
    hopper(b,throat,.472,.933,oxide)
    g.pipe(mill,[x,2.379,.127],[x,2.483,.127],.367,n)
    g.pipe(aged(iron,.869),[x,2.437,.127],[x,2.806,.127],.099,n)
    g.band(body,throat,1.176,1.258,.166,0,.012,n,upright)
  }else{
    // The roof cyclones drop into separate lock tubes. A removable
    // clean-out gate catches grit upstream of the common roller set.
    g.box(m.frame,[x,1.703,.141],[1.062,.392,.712],.031)
    g.box(iron,[x,1.719,.508],[.898,.221,.069],.011)
    for(const s of sides){
      const u=x+.263*s
      g.pipe(aged(m.trim,.726),[u,1.811,.189],[u,2.802,.189],.173,n)
      for(const h of [1.916,2.591])g.pipe(mill,[u,h,.189],[u,h+.068,.189],.207,n)
      g.box(aged(m.inlay,.819),[u,2.284,.359],[.139,.517,.043],.009)
      g.box(linen,[u,2.222-s*.054,.378],[.063,.272-s*.132,.019],.004)
      g.box(ash,[u,1.729,.544],[.296,.114,.041],.009)
      g.pipe(nickel,[u,1.728,.548],[u,1.728,.642],.036,n)
      g.beam(m.trim,[u,1.728,.631],[u+s*.178,1.864,.631],.033,.042,.006)
    }
  }
  // Rollers and bearings under a wire cover. The two runs of belting
  // reach tangencies instead of penetrating the hub centres.
  const wheels=[[x-.201,1.008,.228],[x+.239,.891,.145]]
  for(const [u,y,r] of wheels){
    const c:V=[u,y,.534]
    g.pipe(ash,[u,y,.407],[u,y,.649],r*.74,n)
    g.band(aged(m.trim,.633),c,.003,.102,r,0,.012,n*2,forward)
    g.band(mill,c,.099,.125,r*.84,0,.008,n*2,forward)
    g.band(nickel,c,.113,.146,r*.276,0,.005,8,forward)
    if(fine){
      for(let j=0;j<6;j++){
        const p=(r0:number):V=>add(c,[r0*Math.cos(j*tau/6),r0*Math.sin(j*tau/6),.125])
        g.beam(pewter,p(.237*r),p(.712*r),.016,.023)
        bolt(b,p(r*.74),.015)
      }
      bolt(b,add(c,[0,0,.146]),.039)
    }
  }
  for(const a of [.071,3.588]){
    const path=wheels.map(([u,y,r]):V=>[u+Math.sin(a)*r,y+Math.cos(a)*r,.584])
    g.beam(coal,path[0],path[1],.026,.071)
  }
  mesh(b,[x,.968,.714],Z,1.226,.73,.109,aged(iron,.816))
  // The oversize dial reads load on the motor. The smaller wheel trims
  // the gap between stones, with a positive stop behind it.
  const gauge:V=[-.81,1.112,.569]
  g.box(blueing,[-.814,.986,.331],[.349,.922,.558],.026)
  g.band(iron,gauge,-.102,.11,.187,0,.018,n*2,forward)
  g.band(linen,gauge,.083,.118,.159,0,.006,n*2,forward)
  g.band(mill,gauge,.106,.129,.174,.153,.004,n*2,forward)
  const p=(a:number,r:number,d:number)=>add(gauge,[Math.sin(a)*r,Math.cos(a)*r,d])
  for(let j=-7;j<=7;j++)g.beam(tar,p(j*.297,j%2?.124:.101,.118),p(j*.297,.144,.118),.006,.0065)
  g.pipe(oxide,p(-.718,-.033,.124),p(-.718,.135,.123),.012,9,.004)
  g.band(nickel,gauge,.114,.138,.022,0,.003,n,forward)
  g.pipe(ash,[-.794,.786,.553],[-.794,.786,.704],.031,n)
  handwheel(b,[-.794,.786,.691],.092)
  if(fine){
    push(b,[-.9,.624,.61],.035,m.signal)
    g.box(ash,[-.795,.569,.59],[.229,.038,.059],.008)
    harness(b,[-.827,1.339,.147],[-1.545,1.955,.419],.271,tar,2,.013)
  }
  // Formed chute with side lips and a rolled end above the filled sack.
  web(b,aged(iron,.841),x,.359,.023,[[.552,.589],[.494,.805],[.443,1.019],[.396,1.043]])
  for(const s of sides)cheek(b,pewter,x+.167*s,.022,[[.541,.587],[.428,1.044],[.494,1.038],[.655,.609]])
}

function reserves(b:Bench){
  const {g,m,fine}=b
  const x=-1.027
  bins(b,[x,.107,-1.326],2.324,.494,4,aged(m.panel,.749),1)
  g.box(aged(iron,.858),[x,.931,-1.329],[2.385,.094,.544],.014)
  for(const s of sides)g.box(iron,[x+1.088*s,1.733,-1.529],[.067,1.552,.209],.014)
  for(let k=0;k<3;k++){
    const y=1.019+k*.463
    g.box(blueing,[x,y,-1.356],[2.296,.073,.466],.011)
    g.box(m.trim,[x,y+.019,-1.128],[2.265,.071,.021],.004)
    for(let j=0;j<7;j++){
      if((k===2&&j===1)||(k===1&&j===5))continue
      const key=173*j+39*k,h=.247+.116*noise(key+.047)
      packet(b,[x+(j-3)*.305+.032*noise(key),y+.036,-1.344+.037*Math.sin(91*key)],.218,h,.224,key,'G'+(j+1))
    }
    if(fine)for(const s of sides)g.beam(ash,[x+s*1.082,y-.243,-1.501],[x+s*1.082,y-.018,-1.174],.026,.031)
  }
}

function retail(b:Bench){
  const {g,m,n,fine}=b
  const x=.117,y=counterTop,z=.951
  g.box(blueing,[x,y+.059,z],[.52,.126,.417],.026)
  g.box(aged(m.trim,.771),[x,y+.122,z],[.422,.058,.349],.013)
  const c:V=[x,y+.138,z]
  g.band(mill,c,0,.051,.119,0,.012,n,upright)
  g.turn(nickel,c,[[.039,0],[.039,.138],[.087,.22],[.1,.223],[.106,.208],[.066,.129],[.067,0]],n*2,upright)
  g.turn(scale,c,[[.067,.071],[.075,.156],[.103,.119],[.119,.056],[.127,0]],n,upright)
  flaps(b,[x,y+.063,z+.208],.063,'620',linen,tar)
  if(fine){
    for(let j=0;j<23;j++){
      const a=j*2.399,r=.146*Math.sqrt(noise(j+37))
      const slope=r<.056?.127-.143*r:r<.119?.119-(r-.056)*.254:.103-(r-.119)*.756
      const p:V=[x+r*Math.cos(a),y+.141+slope,z+r*Math.sin(a)]
      g.pipe(aged(linen,.817+.26*noise(a+9)),add(p,[.008*Math.sin(j),-.005,.008*Math.cos(j)]),p,.005,5)
    }
    scuffs(b,[x-.177,y+.063,z+.2085],X,Z,.072,.011,143,ash,5)
    bolt(b,[x+.178,y+.065,z+.2085],.024)
  }
  // Wrapped half-kilo orders wait in a lip tray beneath the carbon slips.
  g.box(ash,[.788,y+.023,.909],[.755,.05,.593],.011)
  for(let i=0;i<2;i++)for(let j=0;j<3;j++){
    if(i===1&&j===2)continue
    const h=.273+.044*Math.cos(4.6*j+3.91*i)
    packet(b,[.55+.231*j,y+.047,.787+i*.221+.01*Math.sin(j)],.179,h,.171,13*i+j,String(20+i*3+j))
  }
  jobs(b,[.799,y,.615],.977,['20','21','24'],.719)
  register(b,[1.736,y,.917],'634')
  orderRail(b,[1.732,2.061,.839],.783,['43','52'])
  workBar(b,[.236,2.304,.644],1.249,.471)
  if(fine){
    g.box(brass,[-.211,y+.053,1.152],[.077,.111,.081],.009)
    g.pipe(iron,[-.211,y+.074,1.152],[-.211,y+.164,1.152],.017,n)
  }
}
