// Hopper-feed mill. The front working line stays at the same height.
// Above it an independent local plant takes the load of grain delivery.
import { X, Z } from '../../vessel/geometry'
import { type Bench, sides, upright, web, coal } from './craft.ts'
import { aged, ash, blueing, bolt, iron, label, vent } from './fabrication.ts'
import { cutout, downpipe, extract, harness, haze, linen, mesh, mill, oxide, patch, pewter, runoff, scale, tar } from './salvage.ts'
import { arch, bow, endWall } from './architecture.ts'
import { cheek } from './machinery.ts'
import { deck, rear } from './structure.ts'
import { casting, signCase, truss } from './trade.ts'
import { grain, hopper } from './grain.ts'
import { wheel } from './editions.ts'

function stone(b:Bench){
  const {g,m,n,fine}=b
  // The wheel abutment is a relic of the earlier water-powered plant.
  // A later catwalk and lighter monitor roof bear on rolled steel.
  for(const s of sides){
    const x=s*2.337
    casting(b,[x,.067,-.283],.351,2.77,3.026,ash)
    g.box(aged(m.panel,.713),[x,2.809,-.258],[.436,.233,3.244],.016)
    g.box(mill,[x,.237,-.206],[.443,.337,3.111],.012)
    if(fine){
      const u=s*2.5125
      for(let j=-2;j<=2;j++){
        const z=.526*j-.243
        g.box(aged(mill,.81),[u,1.65,z],[.061,2.421,.126],.008)
        for(const y of [.537,2.43])bolt(b,[u+s*.0305,y,z],.047,[s,0,0])
      }
    }
  }
  const archLine=bow(.052,2.257,2.257,.723,fine?25:13)
  endWall(b,aged(m.inlay,.653),[[-2.287,2.824],[-2.291,3.057],[2.351,3.059],[2.355,2.837]],1.152,.244)
  arch(b,mill,archLine,1.248,.194,.338)
  arch(b,aged(m.trim,.74),archLine.slice(1,-1),1.416,.111,.041)
  for(let j=1;j<archLine.length-1;j+=2){
    const [x,y]=archLine[j]
    g.box(aged(iron,.859),[x,y+.056,1.429],[.091,.173,.047],.008)
    bolt(b,[x,y+.052,1.4525],.027)
  }
  // Monitor roof with a zinc cap and a row of high-level vent lights.
  for(const x of [-2.341,-1.407,-.471,.457,1.393,2.329]){
    g.box(iron,[x,3.238,-.043],[.063,.836,1.412],.011)
    g.box(ash,[x,3.447,-.032],[.111,.411,1.099],.016)
  }
  g.box(aged(m.frame,.777),[0,3.282,-.19],[4.786,.817,.146],.021)
  for(let i=0;i<5;i++){
    const x=(i-2)*.934
    g.box(aged(m.panel,.624),[x,3.391,.119],[.937,.423,1.343],.02)
    vent(b,[x,3.402,.79],.788,.351,aged(iron,.883),5)
    if(fine)runoff(b,[x,3.569,.7905],Z,.751,.271,aged(m.panel,.419),21+i,14)
  }
  web(b,aged(iron,.771),0,5.235,.082,[[2.996,-1.833],[3.548,-.735],[3.756,.838],[3.687,.967]])
  web(b,mill,0,5.267,.077,[[3.163,.168],[3.04,1.574],[2.857,1.626]])
  for(let i=-4;i<=4;i++){
    const x=.616*i
    web(b,i%3?pewter:oxide,x,.051,.037,[[3.047,-1.812],[3.596,-.741],[3.81,.841]])
    web(b,m.frame,x,.057,.046,[[3.205,.181],[3.086,1.567],[2.962,1.636]])
  }
  signCase(b,[.864,2.885,1.563],2.478,.394,'GRIST',aged(m.panel,.583),aged(linen,1.112))
  g.box(mill,[-1.827,2.963,1.433],[1.159,.422,.211],.016)
  extract(b,[-1.884,2.994,1.587],.279)
  downpipe(b,-2.513,1.31,.147,2.926,.078)
  g.pipe(pewter,[-2.333,1.246,1.142],[-2.335,1.246,1.441],.119,n)
  wheel(b,[-2.329,1.244,1.428],.369)
  harness(b,[-2.341,2.343,1.191],[.434,2.966,1.591],.194,tar,3,.023)
  if(fine){
    patch(b,[2.337,1.959,1.2492],Z,.243,.567,aged(m.inlay,.518))
    g.box(iron,[-1.154,3.726,-.127],[.281,.238,.481],.017)
    for(let i=0;i<2;i++)g.pipe(aged(m.trim,.726),[-1.226+i*.168,3.673,-.112],[-1.226+i*.168,4.079,-.112],.067,n)
    for(const s of sides)g.box(mill,[s*2.449,2.707,1.369],[.253,.157,.382],.014)
    runoff(b,[.971,3.02,1.727],Z,1.777,.125,aged(mill,.671),9,25)
  }
}

function silos(b:Bench){
  const {g,m,n,fine}=b
  const gate:[number,number][]=[[-2.299,.063],[-2.309,2.296],[-1.818,2.968],[.276,3.103],[1.928,2.853],[2.372,2.238],[2.386,.067]]
  arch(b,aged(m.inlay,.776),gate,-.181,.383,3.191)
  arch(b,aged(m.panel,.884),gate.slice(1,-1),1.297,.533,.521)
  arch(b,aged(iron,.739),gate.slice(1,-1).map(([x,y])=>[x,y+.016]),1.555,.352,.104)
  for(const s of sides){
    const x=s*2.341
    cheek(b,aged(m.panel,.893),x,.417,[[.074,-1.717],[.081,1.39],[1.604,1.586],[2.579,1.256],[2.918,-.461],[2.641,-1.67]])
    g.box(m.frame,[x,.449,-.121],[.456,.649,3.226],.086)
    g.box(aged(m.inlay,.729),[x,1.51,1.521],[.317,1.321,.226],.041)
    g.box(coal,[x,1.529,1.636],[.183,.914,.071],.017)
    g.box(m.glow,[x,1.566,1.669],[.046,.718,.017])
    if(fine)for(const z of [-.86,.338])patch(b,[s*2.5495,1.582,z],[s,0,0],.917,.932,aged(m.panel,.739))
  }
  g.box(blueing,[0,3.021,-.419],[4.423,.306,2.661],.061)
  for(const [i,x] of [-1.552,-.426].entries()){
    const h=i?3.968:4.32
    g.turn(aged(m.panel,i?.744:.897),[x,0,-.352],[
      [3.064,0],[3.064,.357],[3.308,.537],[h-.229,.537],[h-.081,.444],[h,.147],[h,0],
    ],n*2,upright)
    g.band(m.frame,[x,0,-.352],3.342,3.458,.559,.521,.011,n*2,upright)
    g.band(aged(m.inlay,.814),[x,0,-.352],h-.351,h-.282,.549,.488,.011,n*2,upright)
    g.box(iron,[x,3.601,.154],[.428,.236,.119],.027)
    label(b,[x,3.6,.2135],.331,.167,'G'+(i+1),linen,tar,true)
  }
  g.box(aged(m.inlay,.842),[1.043,3.361,-.442],[1.598,.668,1.521],.117)
  for(const x of [.728,1.398])extract(b,[x,3.371,.316],.279)
  signCase(b,[.508,2.746,1.552],2.076,.317,'GRIST',blueing,m.signal)
  if(fine){
    g.box(mill,[.939,3.662,-.47],[1.036,.192,.773],.037)
    patch(b,[1.842,3.356,-.423],X,.89,.398,haze)
    for(const s of sides)bolt(b,[s*2.341,.428,1.492],.079)
  }
}

function cyclones(b:Bench){
  const {g,m,n,fine,tube}=b
  for(const s of sides){
    const x=2.381*s
    for(const z of [-1.526,1.156]){
      g.box(iron,[x,1.611,z],[.169,3.054,.17],.014)
      g.box(aged(m.panel,.491),[x,.536,z],[.372,.957,.386],.029)
      g.box(aged(m.trim,.693),[x,2.792,z],[.251,.241,.284],.023)
      if(fine)for(const v of [1.128,2.536])bolt(b,[x,v,z+.085],.041)
    }
    g.beam(aged(m.trim,.69),[x,.814,-1.51],[x,2.816,1.198],.103,.084)
    mesh(b,[x,1.455,-.161],[s,0,0],2.773,2.387,.144,ash)
    g.box(aged(m.panel,.527),[x,.534,-.172],[.226,.853,2.583],.023)
    g.box(mill,[x,2.94,-.208],[.283,.221,3.437],.014)
    g.beam(pewter,[x,2.019,1.113],[x,2.766,1.674],.066,.079)
  }
  truss(b,0,2.948,1.235,4.916,.341)
  g.box(blueing,[-1.207,2.957,-.596],[2.268,.432,1.871],.014)
  for(let i=0;i<2;i++){
    const x=-1.773+i*1.064,z=-.571
    const h=i?1.191:1.326
    hopper(b,[x,3.082,z],.462,h,i?aged(m.trim,.778):oxide)
    g.band(ash,[x,0,z],3.029+h,3.137+h,.504,0,.016,n*2,upright)
    tube(aged(m.trim,.669),[[x,3.912,z],[x,3.912,.229],[x+.378,3.642,.412],[x+.378,3.032,.412]],.091,.137)
    g.pipe(ash,[x,3.083,z-.622],[x,4.269,z-.46],.063,9)
  }
  for(let i=0;i<6;i++){
    const x=.209+i*.397
    web(b,i%3?aged(haze,.651):oxide,x,.373,.063,[[2.96,-1.738],[3.486,.164],[3.131,1.411]])
  }
  g.box(mill,[1.141,3.362,.157],[2.326,.197,.258],.027)
  web(b,aged(m.inlay,.721),0,5.078,.071,[[3.117,.643],[2.907,1.683],[2.776,1.773]])
  signCase(b,[-.927,2.731,1.646],2.013,.358,'GRIST',aged(m.frame,.711),aged(linen,1.187))
  cutout(b,[2.315,1.723,1.228],.428,.771,'V 06',aged(m.panel,.616))
  harness(b,[-2.297,2.857,1.329],[2.379,2.811,1.433],.429,tar,2,.029)
  if(fine){
    for(let i=-4;i<=4;i++)web(b,iron,i*.586,.057,.034,[[3.169,.654],[2.953,1.682],[2.834,1.779]])
    g.box(ash,[.821,2.871,1.647],[.924,.178,.109],.019)
    g.box(m.glow,[.831,2.843,1.704],[.721,.029,.013])
    for(const s of sides)patch(b,[s*2.381,.417,1.349],Z,.231,.391,aged(scale,.727))
  }
}

export function grist(b:Bench){
  const {g,m}=b
  deck(b,5.283,3.746)
  rear(b,2.393,-1.678,1,aged(m.panel,.754))
  g.box(iron,[0,2.808,-.179],[4.757,.107,3.174],.014)
  if(b.theme==='alpine')stone(b)
  else if(b.theme==='ice')silos(b)
  else cyclones(b)
  grain(b)
}
