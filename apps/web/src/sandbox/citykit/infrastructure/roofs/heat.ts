import { type Axes, type V, add, mul, cross } from '../../../vessel/geometry.ts'
import {
  type Stock, upright, front, signs, shoe, gasket, oil, bronze, steel, galvanic, line,
} from '../stock.ts'
import {
  type XY, bolt, bezel, braid, clip, cubic, ferrule, grease, hinge, iron,
  pinhead, scuff, slip, spot, stamp, table, tone, zinc, bronzePatina, tag, vents,
} from '../precision.ts'
import { bitumen, bleed, carbon, copperOxide, rust, salt, tangent, weld } from '../aging.ts'

/** Refrigerant headers, vibration isolators, sump pan and the common roof
 * interface. The liquid sight glass faces the catwalk at the lower left. */
export function skid(a:Stock) {
  const {g,m,fine,frost,dust,cut,facets}=a
  const tube=dust?bronzePatina:frost?m.inlay:bronze
  for(const s of signs){
    const x=1.718*s
    for(const b of signs){
      const z=.676*b
      shoe(a,x,z,.48,.406,.198)
      g.band(gasket,[x,0,z],.165,.251,.134,0,.009,facets,upright)
      if(fine){
        g.turn(iron,[x,0,z],[[.187,.111],[.194,.156],[.221,.156],[.231,.144],[.231,.123]],16,upright)
        for(const j of signs)g.beam(m.frame,[x+j*.091,.181,z],[x+j*.152,.297,z],.033,.094,.008)
      }
    }
    g.box(m.frame,[x,.279,-.026],[.233,.112,1.813],cut)
    g.box(m.frame,[0,.31,s*.63-.036],[3.91,.082,.124],cut*.43)
    if(fine){
      g.box(oil,[0,.311,s*.691-.036],[3.84,.036,.013])
      stamp(a,iron,[x,.274,.892],front,clip(.237,.093,.009),.022,.004)
      for(const t of signs)bolt(a,[x+t*.078,.274,.892],front,.019)
    }
  }
  g.loft(m.tread,[[.337,.771,1.883,.074],[.391,.867,1.971,.064],[.458,.867,1.971,.064]],[0,0,-.056],upright)
  g.loft(m.frame,[[.418,.889,1.993,.077],[.457,.889,1.993,.077],[.482,.882,1.985,.077]],[0,0,-.056],upright)
  g.box(iron,[.493,.312,.352],[.966,.239,.357],cut)
  g.band(steel,[.708,0,.327],.117,.227,.063,0,.011,facets,upright)
  if(fine){
    g.band(bitumen,[.708,0,.327],.099,.161,.042,0,0,8,upright)
    for(const j of [-1,0,1])g.box(copperOxide,[.496+.279*j,.311,.357],[.036,.263,.381],.009)
    line(a,galvanic,[[-1.577,.349,.361],[-1.57,.226,.361],[.176,.226,.361]],.029,.064)
    line(a,gasket,[[-1.592,.327,-.603],[-1.586,.271,-.177],[.947,.239,-.177],[1.058,.339,-.177]],.032,.069)
    for(const x of [-1.286,-.331,.831]){
      g.box(m.frame,[x,.293,-.183],[.055,.14,.115],.011)
      g.box(zinc,[x,.294,.343],[.057,.205,.127],.012)
    }
  }
  for(const s of signs){
    const x=s*2.051
    const port:V=[x,.672,1.039]
    line(a,tube,[[x,.672,.987],[x,.672,-.654],[x,.907,-.654],[s*1.633,.907,-.654]],.058,.104)
    g.turn(iron,port,[[-.115,.052],[-.104,.086],[-.037,.086],[-.025,.101],[-.009,.101],[0,.093],[0,.055],[-.055,.051]],facets,front)
    g.band(grease,port,-.074,-.031,.056,0,0,facets,front)
    for(const z of [-.407,.416]){
      g.box(m.frame,[1.941*s,.597,z],[.277,.289,.092],cut*.55)
      g.band(frost?m.panel:m.trim,[x,.672,z],-.057,.057,.087,.051,.006,facets,front)
      if(fine){
        g.band(zinc,[x,.672,z],-.033,.033,.094,.072,.007,facets,front)
        for(const j of signs)pinhead(a,[x,.672+j*.083,z+.032],front,.013)
      }
    }
    if(frost) {
      for(const z of [-.01,.69])g.band(m.panel,[x,.672,z],z<0?-.331:-.197,z<0?.353:.174,.083,.053,.012,facets,front)
    } else {
      g.band(s<0?bronzePatina:iron,[x,.672,.741],-.104,.116,.077,.052,.013,facets,front)
      g.pipe(m.frame,[x,.659,.741],[x,.776,.741],.049,facets)
      g.band(s<0?m.glass:slip,[x,.773,.741],-.009,.016,.039,0,.003,facets,table)
    }
    if(!fine)continue
    for(let k=0;k<6;k++){
      const t=Math.PI*k/3+.26
      pinhead(a,spot(port,front,.076*Math.cos(t),.076*Math.sin(t)),front,.011,s<0?weld:scuff)
    }
    g.band(zinc,port,-.126,-.097,.082,.052,.004,16,front)
    g.band(gasket,port,-.053,-.041,.091,.081,0,16,front)
    for(const z of [-.117,.209])g.band(frost?m.inlay:iron,[x,.672,z],-.007,.007,frost?.085:.067,.054,0,14,front)
  }
}

/** Drift-bent plate fins, straight refrigerant runs and exposed return elbows.
 * Deliberately narrower at the top than the coaming, with damaged or flaked
 * foil under the two gasket leaks. */
export function exchanger(a:Stock,p:V,b:Axes,w:number,h:number,passages:number,leak:number) {
  const {g,m,fine,frost,dust}=a
  const at=(u:number,v:number,d=0)=>spot(p,b,u*w,v*h,d)
  const axes:Axes=[b[1],b[2],b[0]]
  const pass=frost?scuff:dust?copperOxide:bronzePatina
  const core=frost?m.inlay:dust?iron:zinc
  g.box(grease,at(0,0,-.04),[w,h,.129],fine?.017:0,axes)
  for(const s of signs){
    g.box(m.frame,at(0,.488*s,.033),[w+.019,h*.061,.136],fine?.006:0,axes)
    g.box(m.inlay,at(.478*s,0,.031),[w*.077,h*.935,.112],fine?.009:0,axes)
  }
  const n=fine?passages:Math.max(5,Math.round(passages*.32))
  for(let j=0;j<n;j++){
    const u=.824*(j/(n-1)-.5)
    const strike=Math.exp(-Math.pow((u-leak)*19,2))
    const stain=Math.min(.91,.113*(1+Math.sin(j*2.715))+.55*strike)
    const foil=tone(core,dust?rust:carbon,stain)
    const dx=w*.139/n,centre=at(u,0,.041)
    if(fine){
      const bend=(j%3===0?-.52:.43)*strike*w/n
      g.loft(foil,[
        [-.447*h,dx,.032,.0013],[-.084*h,dx,.035,.0011],
        [.019*h,dx,.035-.017*strike,.0012,-bend,-strike*.012],
        [.342*h,dx,.031,.0013,-bend*.64],[.446*h,dx,.027,.0011],
      ],centre,[b[2],mul(b[1],-1),b[0]])
    }else g.box(foil,centre,[dx*3.51,h*.901,.056],0,axes)
  }
  const k=fine?6:4,dy=.712*h/(k-1),r=Math.min(.023,dy*.218)
  for(let j=0;j<k;j++){
    const v=.712*(j/(k-1)-.5),s=j%2===0?-1:1
    g.pipe(pass,at(-.431,v,.074),at(.431,v,.074),r,fine?9:6)
    if(j===0||!fine)continue
    const path:V[]=[]
    for(let i=0;i<=8;i++){
      const t=Math.PI*i/8
      path.push(at((.428+dy*.5*Math.sin(t)/w)*s,v+(Math.cos(t)-1)*dy/(2*h),.074))
    }
    braid(a,path,r,pass,7)
  }
  if(!fine)return
  for(const s of signs){
    g.box(scuff,at(0,s*.486,.102),[w-.025,h*.024,.017],.004,axes)
    for(const u of [-.467,-.239,.036,.226,.461])pinhead(a,at(u,s*.486,.111),b,.012,zinc)
    g.box(iron,at(.26*s,0,.101),[.023,h*.944,.026],.004,axes)
    for(const v of signs)bolt(a,at(.26*s,v*.461,.114),b,.013)
  }
}

/** Counter-rotating seven-blade axial blowers under wire cages. A spun inlet
 * has a rolled edge. The stepped motor cap is bolted to a three-arm spider. */
export function blower(a:Stock,p:V,b:Axes,r:number,hand:number) {
  const {g,m,fine,frost}=a,n=fine?32:14
  const at=(x:number,y:number,z:number)=>spot(p,b,x*r,y*r,z*r)
  const around=(t:number,r:number,h:number)=>at(r*Math.cos(t),r*Math.sin(t),h)
  function spin(stock:typeof oil,section:XY[],sides=n){
    g.turn(stock,p,section.map(([z,w]):XY=>[z*r,w*r]),sides,b)
  }
  spin(m.frame,[[-.032,.865],[-.032,.962],[.019,.974],[.061,.949],[.286,.928],[.351,.986],[.394,.974],[.394,.842],[.251,.801],[-.032,.808]])
  spin(grease,[[-.048,0],[-.048,.833],[.048,.844],[.048,0]])
  spin(frost?m.inlay:m.panel,[[.074,.934],[.078,.954],[.227,.945],[.266,.922]])
  spin(zinc,[[.337,.953],[.339,.984],[.36,.997],[.391,.997],[.405,.973],[.405,.847],[.367,.832]])
  spin(iron,[[.034,.101],[.081,.232],[.279,.202],[.333,.148],[.339,0]])
  if(fine){
    spin(bitumen,[[.217,.927],[.22,.956],[.238,.955],[.241,.923]])
    spin(steel,[[.388,.888],[.404,.883],[.418,.867],[.415,.84],[.39,.828]])
    spin(grease,[[.274,.153],[.288,.198],[.316,.169],[.311,.124]])
    spin(slip,[[.306,.082],[.339,.124],[.373,.111],[.379,.094],[.379,0]])
    for(let i=0;i<14;i++)bolt(a,around(.17+i*Math.PI/7,.913,.405),b,.024*r,i===3?iron:scuff)
  }
  for(let j=0;j<7;j++){
    const phi=.192+2*Math.PI*j/7
    const dir=add(mul(b[1],Math.cos(phi)),mul(b[2],Math.sin(phi)))
    const tangent=cross(dir,b[0]),C=Math.cos(.332),S=hand*Math.sin(.332)
    const basis:Axes=[dir,add(mul(b[0],C),mul(tangent,S)),add(mul(b[0],-S),mul(tangent,C))]
    const m=tone(frost?galvanic:scuff,bitumen,.11+.039*j)
    const center=at(0,0,.186)
    g.loft(m,[
      [.17*r,.037*r,.063*r,.014*r,0,0],[.33*r,.025*r,.117*r,.018*r,.009*r,0],
      [.521*r,.019*r,.166*r,.011*r,-.004*r,.057*r*hand],
      [.698*r,.014*r,.119*r,.008*r,-.012*r,.143*r*hand],
      [.734*r,.011*r,.067*r,.005*r,-.019*r,.17*r*hand],
    ],center,basis)
    if(fine)g.loft(weld,[
      [.304*r,.017*r,.011*r,.006*r,.012*r,.106*r*hand],
      [.532*r,.013*r,.012*r,.006*r,.004*r,.215*r*hand],
      [.673*r,.01*r,.012*r,.004*r,-.005*r,.263*r*hand],
    ],center,basis)
  }
  const spokes=fine?6:3
  for(let i=0;i<spokes;i++){
    const theta=.303+i*2*Math.PI/spokes
    const q=around(theta,.91,.437)
    g.beam(iron,around(theta,.068,.533),q,.026*r,.036*r)
    g.pipe(frost?m.inlay:oil,around(theta,.91,.383),around(theta,.91,.46),.04*r,fine?10:6)
    if(fine)bolt(a,around(theta,.91,.46),b,.021*r)
  }
  spin(oil,[[.451,.037],[.47,.164],[.536,.159],[.56,.135],[.56,0]],fine?20:8)
  spin(frost?m.panel:m.inlay,[[.546,.112],[.567,.126],[.578,.117],[.591,0]],fine?20:8)
  for(let i=0;i<(fine?9:3);i++){
    const u=.192+i*(fine?.078:.283),h=.541-.109*u
    const d=fine?.0075:.013
    spin(i===0?scuff:m.frame,[[h-d,u],[h,u+d],[h+d,u],[h,u-d],[h-d,u]],fine?32:12)
  }
  if(fine){
    for(let i=0;i<3;i++)pinhead(a,around(.4+i*2*Math.PI/3,.087,.58),b,.021*r)
    for(const phi of [1.12,3.89,5.61]){
      const {c,axes,w}=tangent(p,b,.997*r,n,Math.floor(phi/(2*Math.PI)*n),.39*r)
      bleed(a,c,axes,w*.56,r*.029,zinc,frost?salt:rust)
    }
  }
}

export function breaker(a:Stock,p:V,b:Axes,w:number,h:number) {
  const {m,g,fine}=a
  const at=(u:number,v:number,d:number)=>spot(p,b,w*u,h*v,d)
  stamp(a,m.seam,p,b,clip(w,h,.027),.189,.012)
  stamp(a,m.inlay,at(0,0,.024),b,clip(w*.931,h*.944,.024),.031,.008)
  if(!fine)return
  const pane=at(.016,.222,.048)
  bezel(a,pane,b,w*.628,h*.267,.014,.03,.013,iron,m.glass)
  for(let j=0;j<2;j++) {
    const u=j===0?-.11:.117
    const disc=at(u,.224,.042),r=Math.min(.056,.089*h,.103*w)
    g.band(iron,disc,-.004,.002,r,0,.001,16,b)
    g.band(weld,disc,.001,.006,.875*r,.76*r,.001,16,b)
    g.pipe(j===0?m.accent:zinc,disc,spot(disc,b,(j===0?-.41:.34)*r,.48*r,.004),.003,5)
  }
  vents(a,at(-.074,-.248,.027),b,.531*w,.204*h,5,scuff)
  for(const v of signs)hinge(a,at(-.443,v*.29,.025),b,.136)
  stamp(a,carbon,at(.385,-.06,.041),b,clip(.053,h*.248,.007),.024)
  g.pipe(zinc,at(.385,-.161,.062),at(.385,.036,.038),.013,8)
  tag(a,at(-.111,-.039,.028),b,w*.433,'isolation')
  bleed(a,at(.385,-.176,.024),b,.067,.217*h,m.inlay)
  const left=at(-.337,-.455,-.045),right=at(-.677,-.441,-.149)
  braid(a,cubic(left,add(left,[0,-.162,0]),add(right,[0,-.111,.071]),right),.014,gasket)
  ferrule(a,left,[0,-1,0],.014)
}

