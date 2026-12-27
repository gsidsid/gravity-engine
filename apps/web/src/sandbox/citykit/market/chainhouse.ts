// A pull test yard fitted into several generations of sheds. The raised
// sawtooth has a through gantry. The refrigerated shop winds cable onto a
// heated sheave. The dry yard has an open pressure rig under an old viaduct.
import { type V, type Coating, X, Z, tau } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { type Bench, sides, forward, upright } from './craft.ts'
import { aged, ash, blueing, bolt, boltSet, iron, label, nickel, noise, vent } from './fabrication.ts'
import { black, cutout, extract, harness, haze, linen, mesh, mill, oxide, patch, runoff, tar } from './salvage.ts'
import { type Point, arch, endWall, plank } from './architecture.ts'
import { casting, jobs, signCase, sill, truss, workBar } from './trade.ts'
import { cheek, flaps, push } from './machinery.ts'
import { deck, rear } from './structure.ts'
import { register, serviceBin } from './orders.ts'
import { dial } from './service.ts'
import { chain, dull, forged, hangers, hook, rope, shackle, snatch, swageTable, traveller, zinc } from './rigging.ts'

const billet=metal.grit(0x414643), grit=metal.grit(0x695649)

function gantry(b:Bench){
  const {g,m,fine}=b
  g.box(aged(iron,.712),[0,2.721,1.333],[4.927,.3,.106],.017)
  for(const s of sides)g.box(aged(m.trim,.781),[0,2.724+s*.139,1.333],[4.973,.057,.343],.009)
  traveller(b,[.966,2.571,1.337],5,.649)
  if(fine){
    for(let j=-5;j<=5;j++){
      const x=j*.351
      g.box(aged(m.inlay,.611),[x,2.707,1.395],[.024,.23,.039])
      if(j===2||j===3)continue
      for(const u of sides)bolt(b,[x,2.716+u*.079,1.4145],.017)
    }
    harness(b,[-2.433,2.698,1.367],[.811,2.394,1.331],.263,tar,3,.018)
  }
}

// Daylight from the short faces of the two northlights. The zinc seams
// are folded at the high edge, with a shared valley gutter between bays.
function sawtooth(b:Bench){
  const {g,m,fine}=b
  for(const s of sides){
    const x=2.467*s
    g.box(aged(m.frame,.696),[x,1.437,-.587],[.149,2.763,2.873],.019)
    g.box(aged(m.inlay,.559),[x,.536,.84],[.147,.913,1.581],.017)
    mesh(b,[x,1.849,1.116],[s,0,0],1.279,1.771,.149,aged(ash,.752))
    for(const z of [-1.814,-.536,.564,1.581]){
      g.box(aged(mill,.827),[x,1.512,z],[.217,2.879,.227],.013)
      g.box(aged(blueing,.716),[x,.34,z],[.314,.479,.362],.017)
      g.box(aged(iron,.73),[x,2.729,z],[.271,.327,.318],.013)
      if(fine){
        for(const y of [.248,.473,2.663,2.784])bolt(b,[x+s*(y<1?.157:.1355),y,z],.051,[s,0,0])
      }
    }
    if(fine){
      for(let j=0;j<8;j++)g.box(aged(m.inlay,.597+.112*noise(j)),[x+s*.081,1.316,-1.606+j*.274],[.054,2.358,.267],.006)
      patch(b,[x+s*.109,1.866,-.961],[s,0,0],.629,.452,aged(haze,.661))
      runoff(b,[x+s*.108,2.4,-1.341],[s,0,0],.169,1.181,aged(oxide,.674),9,12)
    }
  }
  for(const s of sides){
    const x=s*1.247
    const a:Point=[x-1.272,2.856],c:Point=[x+.796,3.872],d:Point=[x+1.211,2.851]
    plank(b,aged(m.panel,.537),a,c,-.11,.147,4.106,.018)
    plank(b,m.glass,c,d,-.115,.091,4.039,.017)
    for(const z of [-1.88,1.608])endWall(b,aged(billet,.875),[a,c,d],z,.168)
    for(const z of [-1.973,-.789,.217,1.021,1.766]){
      arch(b,aged(zinc,.693),[[a[0]+.026,a[1]+.006],c,[d[0]-.021,d[1]+.019]],z+.011*s,.196,.073)
      if(fine){
        g.box(aged(m.frame,.814),[c[0]-.019,3.856,z],[.192,.317,.106],.021)
        bolt(b,[c[0]-.019,3.874,z+.053],.046)
      }
    }
    g.box(aged(dull,.723),[c[0],3.913,-.102],[.174,.117,4.142],.017)
    if(fine)for(let j=1;j<5;j++){
      const t=j*.163,u=a[0]+(c[0]-a[0])*t,v=a[1]+(c[1]-a[1])*t
      g.box(aged(iron,.72),[u-.025,v+.058,-.134],[.033,.063,4.014],.008)
    }
  }
  g.box(mill,[0,2.835,-.171],[5.179,.213,3.843],.023)
  truss(b,0,3.052,1.778,4.944,.323)
  signCase(b,[-.53,3.046,1.831],3.114,.366,'TACKLE',aged(m.panel,.531),aged(linen,1.161))
  gantry(b)
  swageTable(b)
  // Returned lifting blocks are secured below the rack while awaiting a pin.
  g.box(aged(m.inlay,.63),[1.696,.234,1.084],[1.049,.274,.806],.019)
  for(const s of sides){
    const x=1.71+s*.257
    g.box(iron,[x,.357,1.013],[.427,.091,.634],.013)
    snatch(b,[x,.594,1.033],.225,s<0?haze:aged(m.panel,.811))
  }
  if(fine){
    label(b,[1.708,.242,1.487],.407,.094,'HOLD',linen,tar,true)
    g.pipe(iron,[2.326,.134,1.689],[2.325,2.845,1.671],.061,11)
    harness(b,[2.371,2.627,1.61],[1.703,2.808,.657],.233,oxide,2,.011)
  }
}

function sheave(b:Bench,c:V,r:number,stock:Coating){
  const {g,m,n,fine}=b,[x,y,z]=c
  g.band(aged(iron,.762),c,-.324,.189,r*.957,r*.69,.031,n*3,forward)
  g.band(aged(stock,.679),c,.161,.249,r,r*.851,.022,n*3,forward)
  g.band(aged(nickel,.816),c,.234,.266,r*.958,r*.916,.007,n*3,forward)
  g.pipe(mill,[x,y,z-.343],[x,y,z+.236],.226*r,n*2)
  g.pipe(aged(m.trim,.734),[x,y,z+.174],[x,y,z+.322],.163*r,n)
  g.pipe(black,[x,y,z+.313],[x,y,z+.335],.084*r,9)
  for(let i=0;i<8;i++){
    const a=i*tau/8+.024
    const point=(l:number):V=>[x+r*l*Math.cos(a),y+r*l*Math.sin(a),z+.113]
    g.beam(aged(m.frame,.832),point(.174),point(.886),.108,.157,.017)
    if(fine){
      bolt(b,[x+.124*r*Math.cos(a),y+.124*r*Math.sin(a),z+.322],.022)
      const u=x+.813*r*Math.cos(a),v=y+.813*r*Math.sin(a)
      g.pipe(aged(iron,.752),[u,v,z+.145],[u,v,z+.218],.066,10)
      g.pipe(aged(m.trim,.873),[u,v,z+.212],[u,v,z+.235],.041,7)
      bolt(b,[u,v,z+.235],.026)
      const p=x+.564*r*Math.cos(a),q=y+.564*r*Math.sin(a)
      g.beam(aged(zinc,.913),[p-.043*Math.sin(a),q+.043*Math.cos(a),z+.181],[p+.043*Math.sin(a),q-.043*Math.cos(a),z+.181],.029,.051,.008)
    }
  }
  if(fine)for(let j=0;j<8;j++){
    const d=-.297+j*.056
    g.band(aged(forged,.73+.253*noise(j*3.13)),c,d,d+.054,.976*r,.927*r,.011,n*3,forward)
  }
}

function winding(b:Bench){
  const {g,m,fine,tube}=b
  // A bank of insulated air curtains is folded into the roof edge.
  g.loft(aged(m.panel,.749),[[2.665,1.686,2.32,.242,-.126],[2.916,2.028,2.649,.289,-.094],[3.421,2.014,2.628,.369,-.112],[3.513,1.889,2.471,.381,-.115]],[0,0,0],upright)
  for(const s of sides){
    const x=s*2.461
    g.box(aged(m.inlay,.712),[x,1.437,-.513],[.296,2.816,3.117],.081)
    cheek(b,aged(m.panel,.761),x,.378,[[.092,.664],[.095,1.589],[2.867,1.883],[2.912,.711]])
    g.box(aged(m.frame,.826),[x,.413,1.286],[.433,.635,.876],.056)
    for(let j=0;j<3;j++)g.box(aged(m.panel,.811),[x+s*.121,1.342,-1.423+j*.811],[.161,2.099,.788],.043)
    if(fine){
      patch(b,[x+s*.2015,1.284,-.577],[s,0,0],.552,.821,haze)
      g.box(mill,[x,.927,1.733],[.293,.577,.167],.019)
      vent(b,[x,.964,1.8165],.184,.377,m.inlay,6)
    }
  }
  for(let j=-5;j<=5;j++){
    const x=.423*j
    g.box(blueing,[x,2.848,1.794],[.398,.129,.34],.017)
    g.box(aged(m.trim,.86),[x,2.796,1.951],[.36,.084,.053],.008)
  }
  signCase(b,[.857,3.157,1.891],2.357,.344,'REEL',aged(m.inlay,.642),m.signal)
  for(const x of [-1.847,-1.103])extract(b,[x,3.169,1.873],.269)
  if(fine){
    tube(aged(nickel,.677),[[-1.82,3.337,-1.29],[-1.823,3.767,-1.271],[1.743,3.775,-1.269],[1.741,3.321,-1.244]],.071,.125)
    g.box(aged(iron,.773),[-.119,3.554,.309],[3.58,.231,1.547],.043)
    for(let j=-6;j<=6;j++)g.box(aged(m.trim,.713),[-.119+j*.241,3.658,.287],[.109,.122,1.29],.014)
  }
  g.box(aged(m.inlay,.761),[-1.149,.432,1.113],[1.951,.667,1.143],.076)
  g.box(aged(m.panel,.891),[-1.118,1.413,.793],[1.681,1.648,.573],.096)
  sheave(b,[-1.127,1.453,1.294],.871,m.inlay)
  g.box(aged(m.frame,.766),[-1.868,1.384,1.566],[.283,.514,.311],.051)
  g.box(aged(m.inlay,.813),[-1.857,1.396,1.691],[.219,.441,.131],.019)
  for(const s of sides){
    g.pipe(iron,[-1.859,1.384+s*.143,1.745],[-1.859,1.384+s*.143,1.789],.057,7)
    bolt(b,[-1.859,1.384+s*.143,1.789],.032)
  }
  label(b,[-1.86,1.383,1.7565],.162,.074,'LOCK',linen,tar,true)
  rope(b,[-.272,1.281,1.233],[-.281,.784,1.291],[-.167,.531,1.396],[.328,.602,1.487],.028)
  g.box(aged(m.frame,.832),[.767,.514,1.186],[1.603,.891,.977],.037)
  g.box(aged(m.panel,.88),[.426,.451,1.66],[.799,.643,.192],.049)
  dial(b,[.428,.484,1.749],.237)
  cutout(b,[1.175,.517,1.659],.542,.584,'ICE')
  sill(b,[.77,.992,1.227],1.677,1.081,aged(m.trim,.832))
  register(b,[1.033,.992,1.326],'71')
  jobs(b,[.763,.992,.881],1.273,['38','39','44'],.746)
  g.box(blueing,[.296,1.067,1.379],[.491,.163,.521],.027)
  snatch(b,[.286,1.257,1.393],.166,aged(m.panel,.882))
  if(fine){
    for(let j=0;j<7;j++)g.box(aged(m.inlay,.744),[-1.732+.193*j,.357,1.686],[.086,.192,.041],.011)
    runoff(b,[-1.211,.485,1.6845],Z,1.152,.286,aged(m.inlay,.383),64,17)
    boltSet(b,[.425,.456,1.756],.692,.53,.028)
    harness(b,[.628,.468,.917],[-1.262,.691,.679],.215,tar,3,.016)
  }
}
function jack(b:Bench){
  const {g,m,n,fine,tube}=b
  const x=1.522,z=1.208
  g.box(dull,[x,.219,z],[1.298,.236,1.229],.031)
  g.box(aged(m.panel,.786),[x,.498,z],[1.187,.411,1.084],.039)
  g.box(aged(m.frame,.789),[x,.692,z],[1.243,.116,.994],.011)
  for(const s of sides){
    const u=x+s*.452
    g.band(aged(iron,.767),[u,0,z],.641,2.362,.094,0,.014,n,upright)
    g.band(aged(m.trim,.741),[u,0,z],.673,.802,.167,0,.009,8,upright)
    g.band(mill,[u,0,z],2.119,2.311,.139,0,.017,8,upright)
  }
  g.box(aged(m.inlay,.729),[x,2.151,z],[1.161,.181,.497],.034)
  const c:V=[x,0,z]
  g.band(aged(iron,.882),c,1.911,2.4,.207,0,.023,n*2,upright)
  g.band(zinc,c,1.747,2.032,.122,0,.013,n,upright)
  g.band(aged(m.panel,.764),c,.69,.961,.241,0,.041,n,upright)
  g.box(aged(iron,.714),[x,1.007,z],[.334,.246,.219],.012)
  g.box(aged(iron,.647),[x,1.727,z],[.302,.211,.204],.017)
  for(const s of sides){
    const u=x+s*.452
    g.band(aged(m.trim,.624),[u,0,z],1.732,1.887,.119,.087,.012,n,upright)
    g.band(aged(mill,.774),[u,0,z],.972,1.121,.113,.084,.017,n,upright)
    g.band(zinc,[u,0,z],1.091,1.154,.129,.101,.011,n,upright)
    g.band(ash,[u,0,z],2.019,2.107,.134,.08,.014,n,upright)
    if(fine)for(const v of [1.042,1.813,2.068]){
      g.pipe(mill,[u,v,z+.076],[u,v,z+.143],.032,7)
      bolt(b,[u,v,z+.143],.024)
    }
  }
  for(const [v,d] of [[1.013,.1095],[1.708,.102]]){
    g.pipe(zinc,[x,v,z-.138],[x,v,z+.131],.055,11)
    g.pipe(aged(iron,.763),[x,v,z+.127],[x,v,z+.163],.037,6)
    if(fine)boltSet(b,[x,v,z+d],.217,.117,.024)
  }
  g.box(aged(iron,.744),[x-.367,1.448,z+.091],[.108,.811,.067],.009)
  g.box(aged(linen,.863),[x-.368,1.448,z+.124],[.067,.76,.012],.004)
  if(fine)for(let j=0;j<=28;j++){
    const w=j%5?.027:.056
    g.box(tar,[x-.341-w*.5,1.102+j*.024,z+.13],[w,.005,.002])
  }
  chain(b,[x,1.612,z],6)
  g.box(ash,[x,.497,1.766],[.788,.302,.111],.019)
  flaps(b,[x-.134,.512,1.82],.157,'682')
  push(b,[x+.222,.489,1.82],.067,m.accent)
  tube(aged(oxide,.84),[[x,2.283,1.233],[x+.63,2.367,1.171],[x+.649,.713,1.158],[x+.36,.489,1.184]],.037,.069)
  if(fine){
    g.box(mill,[x,2.119,1.447],[.609,.129,.047],.014)
    label(b,[x,2.116,1.4705],.491,.083,'PROOF',linen,black,true)
    for(const s of sides)boltSet(b,[x+.446*s,.498,1.75],.091,.291,.023)
    harness(b,[x-.542,2.165,1.094],[x+.472,1.994,1.193],.421,tar,2,.013)
  }
}

function underpass(b:Bench){
  const {g,m,fine}=b
  const z=1.431
  g.box(aged(grit,.743),[0,2.892,-.232],[5.131,.337,3.593],.038)
  for(const s of sides){
    const x=2.458*s
    g.box(aged(m.panel,.608),[x,.531,-.629],[.252,.921,2.804],.011)
    mesh(b,[x,1.817,-.536],[s,0,0],2.61,1.96,.164,aged(iron,.617))
    for(const u of [-1.841,-.543,.715])g.box(aged(dull,.781),[x,1.461,u],[.197,2.837,.18],.016)
    casting(b,[x,.083,z+.011],.417,3.136,1.022,aged(m.panel,.653))
    g.box(aged(mill,.82),[x,.319,z],[.453,.47,1.057],.019)
    g.box(aged(oxide,.74),[x,2.381,z],[.47,.287,1.104],.018)
    g.box(aged(mill,.843),[x,3.21,z],[.484,.254,1.121],.017)
  }
  const roof:Point[]=[[-2.426,2.194],[-2.039,2.769],[-1.309,3.177],[.172,3.376],[1.411,3.174],[2.077,2.819],[2.442,2.204]]
  arch(b,aged(grit,.871),roof,1.351,.424,1.107)
  arch(b,aged(mill,.724),roof.map(([x,y])=>[x,y+.014]),1.913,.457,.127)
  arch(b,aged(m.trim,.648),roof.map(([x,y])=>[x,y-.012]),1.975,.351,.057)
  g.box(aged(mill,.784),[0,3.116,-.212],[5.114,.326,3.542],.027)
  g.box(dull,[0,3.428,-.134],[5.192,.417,3.728],.013)
  for(let j=-4;j<=4;j++){
    const x=j*.556,h=.271+.021*noise(j+4)
    g.box(aged(grit,.751+.191*noise(j*.817)),[x,3.693,-.078],[.547,h,3.909],.017)
    if(fine){
      g.box(aged(iron,.68),[x,3.591,1.889],[.197,.347,.096],.012)
      boltSet(b,[x,3.593,1.937],.136,.267,.044)
    }
  }
  signCase(b,[-.327,2.963,1.918],1.682,.293,'LIFT',aged(m.inlay,.787),linen)
  truss(b,0,2.81,.711,4.998,.278)
  harness(b,[-2.341,2.576,1.81],[2.316,2.635,1.786],.299,tar,4,.021)
  for(let i=0;i<3;i++){
    const x=-1.684+i*.409
    g.box(aged(iron,.81),[x,2.635,1.233],[.136,.271,1.211],.014)
    chain(b,[x,2.51,1.231],5-i)
    hook(b,[x,1.97+i*.095,1.232],.156,i===1?zinc:forged)
  }
  jack(b)
  casting(b,[-.742,.097,1.144],2.687,.789,.883,aged(m.panel,.817))
  sill(b,[-.759,.948,1.113],2.811,1.047,aged(m.trim,.774))
  register(b,[.172,.948,1.221],'26')
  jobs(b,[-.379,.948,.749],.797,['14','51'],.731)
  g.box(aged(iron,.782),[-1.293,1.036,1.224],[1.263,.198,.553],.019)
  for(let j=0;j<4;j++){
    const x=-1.735+.292*j
    g.box(ash,[x,1.141,1.056],[.183,.099,.31],.013)
    shackle(b,[x,1.264,1.219],.123,j%2?forged:zinc)
  }
  if(fine){
    label(b,[-1.272,1.041,1.5005],.284,.083,'PINS',linen,tar,true)
    mesh(b,[2.221,1.357,1.212],X,1.027,1.556,.131,aged(mill,.748))
    g.box(ash,[2.211,1.417,1.633],[.113,1.943,.106],.008)
    runoff(b,[-.21,3.346,1.73],Z,1.872,.217,oxide,16,21)
  }
}

export function chainHouse(b:Bench){
  const {g,m,fine}=b
  deck(b,5.461,4.36)
  rear(b,2.497,-1.947,1,aged(m.panel,.607))
  hangers(b,[-1.297,1.586,-1.805],1.949)
  g.box(aged(m.inlay,.71),[-1.314,.411,-1.429],[1.973,.627,.643],.017)
  g.box(mill,[-1.294,.728,-1.421],[2.071,.101,.729],.011)
  serviceBin(b,[.074,.102,-1.299],'SCRAP')
  if(b.theme==='alpine')sawtooth(b)
  else if(b.theme==='ice')winding(b)
  else underpass(b)
  workBar(b,[-1.25,2.412,-.406],1.719,.376)
  if(fine){
    cutout(b,[-1.719,.432,-1.116],.569,.478,'TEST',haze)
    vent(b,[-.893,.457,-1.106],.72,.378,aged(m.frame,.821),7)
    g.box(ash,[-.947,2.675,-1.86],[1.937,.218,.116],.011)
    harness(b,[-1.824,2.682,-1.831],[.947,2.633,-1.862],.207,aged(m.trim,.661),3,.012)
  }
}
