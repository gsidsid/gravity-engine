// Flush passenger bridge. +Z connects to a permanent walk. The negative
// end can ride with the vessel, with a clear 1160 mm walking lane between
// the knuckles. The hinge below the fixed end bears on a pair of pedestals.
import { type V,tau } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { type Yard,nose,pair,wire } from './coachwork.ts'
import { at,cast,clock,dark,die,gun,mix,nickel,ram,rect,rivet,screw,shade,side,steel,top } from './machining.ts'
import { ash,amber,chalk,docket,feet,flake,fleet,primer,scale,tar,tin } from './fleet.ts'
import { gauge,stamp } from './waybill.ts'
import { bleed,fretting,rand } from './yardwear.ts'
import { skin } from './sectors.ts'

const deck=.5625
const shell=metal.enamel(0x364241), wood=metal.grit(0x685341)
const lagging=metal.grit(0x515e62), thermal=metal.ceramic(0x919897)
function hinges(a:Yard) {
  const {g,m,fine,ice,dust}=a
  const n=fine?24:7
  for(const s of pair) {
    const x=s*.713, ax=side(s)
    feet(a,[x,.064,1.264],.529,.772,.064,.036)
    g.box(gun,[x,.221,1.281],[.361,.358,.508],fine?.021:.007)
    g.pipe(steel,[s*.416,.329,1.274],[s*.982,.329,1.274],.089,n)
    g.loft(m.frame,[[-1.701,.038,.075,.022,0,.429],[-1.49,.09,.099,.029,0,.386],
      [1.106,.111,.101,.031,0,.343],[1.431,.107,.102,.032,0,.342],
      [1.693,.052,.083,.022,0,.414]],[x,0,0],nose)
    const p:V=[s*.956,.329,1.274]
    g.turn(ice?lagging:dust?flake:ash,p,[[-.115,0],[-.115,.141],[-.031,.147],
      [.021,.141],[.036,.114],[.039,0]],n,ax)
    g.band(cast,p,.027,.067,.094,.051,.006,n,ax)
    const eye:V=[s*.754,.413,-1.512]
    if(fine){
      g.band(nickel,p,.05,.071,.058,0,.004,8,ax)
      for(let i=0;i<8;i++) {
        const q=clock(ax,i*tau/8)
        screw(a,at(p,q,.109,0,.036),q,.02,cast)
      }
      const cleat:V=[s*.826,.375,-.117]
      die(a,shade,cleat,ax,rect(1.681,.116),.048,.008,3)
      for(let j=-4;j<=4;j++)rivet(a,at(cleat,ax,.184*j,0),ax,.013)
      g.box(tar,[s*.801,.309,-1.514],[.138,.106,.16],.009)
      g.pipe(steel,[s*.674,.37,-1.484],[s*.919,.37,-1.484],.036,18)
      g.band(ash,eye,.056,.135,.082,.027,.008,14,ax)
    }
    g.beam(steel,[s*.629,.212,1.117],[s*.67,.389,-1.278],.082,.117,fine?.01:.003)
    if(fine)ram(a,[s*.869,.15,1.163],[s*.874,.383,-1.479],.067,m.frame,ice?11:0)
    else g.pipe(m.frame,[s*.868,.15,1.163],[s*.874,.383,-1.479],.058,6)
    g.box(gun,[x,.501,-.011],[.146,.109,3.373],.013)
  }
  g.pipe(shade,[-.764,.357,1.263],[.764,.357,1.263],.088,n)
  g.box(gun,[0,.454,-1.578],[1.637,.104,.235],fine?.011:0)
  for(const z of [-1.31,-.647,.11,.779,1.592])
    g.beam(steel,[-.743,.442,z],[.739,.442,z],.091,.083,fine?.008:0)
}

function planks(a:Yard) {
  const {g,fine,m,dust,ice}=a, noise=rand(361)
  const count=fine?(ice?5:dust?11:17):(ice?3:6)
  const step=3.102/count
  for(let i=0;i<count;i++){
    const z=-1.551+(i+.5)*step
    const mat=mix(ice?lagging:dust?tar:wood,ash,noise()*.34)
    g.box(mat,[0,deck-.043,z],[1.39,.086,step-.008],fine?.004:.001)
    if(!fine)continue
    for(const s of pair){
      rivet(a,[s*.534,deck,z],top,.009,steel)
      if(ice) {
        for(let j=0;j<6;j++)
          g.box(j===0?m.inlay:cast,[s*.276,deck,z-.15+j*.059],[.428,.004,.009])
      }else if(dust){
        for(let j=0;j<5;j++) {
          const frame=clock(top,s*(j%2?.427:-.437))
          g.box(ash,[s*(.09+.095*j),deck,z],[.005,.071,.019],0,frame)
        }
      } else for(let j=0;j<3;j++){
        const t=.039*(j-1)+(noise()-.5)*.011
        fretting(a,[s*(.259+noise()*.172),deck,z+t],top,.294,.014,5,47*i+j+s)
      }
    }
  }
  for(const sign of pair) {
    const z=1.6515*sign
    g.loft(steel,[[-.0985,.6415,.033,.006],[.0985,.6415,.033,.006]],[0,deck-.033,z],nose)
    for(const s of pair) {
      g.box(m.accent,[s*.538,deck,z],[.042,.004,.168])
      if(fine)screw(a,[s*.589,deck,z],top,.022)
    }
    if(fine) for(let j=-7;j<=7;j++)
      g.box(j===-3?amber:tar,[j*.066,deck+.0004,z],[.018,.003,.137],.0009)
  }
}

function canal(a:Yard) {
  const {g,m,fine,tube}=a
  for(const s of pair){
    const x=s*.738,b=side(s)
    // Bow truss in double shear. Small wet-side lighting is fed from below.
    const posts=[-1.481,-.81,-.052,.712,1.433]
    tube(steel,[[x,.483,-1.611],[x,1.578,-1.613],[x,1.634,-.433],
      [x,1.63,1.477],[x,1.565,1.61],[x,.475,1.616]],.042,.117)
    g.box(shell,[x,.715,-.03],[.095,.318,3.121],.01)
    for(const [i,z] of posts.entries()) {
      g.pipe(gun,[x,.454,z],[x,1.622,z],.038,fine?16:7)
      if(i)g.beam(m.trim,[x,i%2?.799:1.546,posts[i-1]],[x,i%2?1.546:.799,z],.045,i%2?.052:.042,fine?.004:0)
      if(!fine)continue
      const p:V=[s*.803,.719,z]
      die(a,cast,p,b,rect(.109,.321),.046,.017)
      for(const k of pair)rivet(a,at(p,b,0,k*.118),b,.014)
      const h:V=[x,1.133,z]
      g.band(tin,h,-.038,.038,.047,.032,.004,14,top)
      if(i===1||i===3) {
        const p:V=[s*.804,.754,z+.136]
        die(a,shade,p,b,rect(.127,.116),.063,.012)
        g.box(m.glow,p,[.011,.092,.032],.002,b)
        bleed(a,at(p,b,.028,-.019),b,.031,.023,i+31)
      }
    }
    g.pipe(wood,[x,1.163,-1.611],[x,1.163,1.611],.031,fine?16:7)
    if(!fine)continue
    tube(wire,[[x,.357,1.274],[s*.827,.492,.873],[s*.81,.635,.847],[s*.799,.621,.021],
      [s*.801,.661,-.691],[x,.724,-.68]],.013,.06)
    docket(a,[s*.799,.746,.323],b,.474,.138,'DRAFT',shell)
    fretting(a,[s*.7855,.846,-.442],b,1.023,.012,16,91+s)
  }
}
function thaw(a:Yard){
  const {g,fine,m,tube}=a
  // Segmented defrost housing. The open portal tapers toward the canal.
  const ribs=[-1.484,-.736,.056,.83,1.512]
  for(const s of pair){
    const x=s*.785,b=side(s)
    g.box(lagging,[x,.828,.017],[.184,.647,3.084],.022)
    g.box(dark,[x,1.847,.016],[.073,1.544,3.08],.019)
    g.box(m.inlay,[x,2.567,.013],[.126,.424,3.116],.016)
    tube(thermal,[[s*.674,.832,-1.304],[s*.656,1.495,-1.425],
      [s*.656,1.495,1.371],[s*.671,.761,1.323]],.036,.101)
    for(const [i,z] of ribs.entries()) {
      const topZ=z-.128
      g.beam(thermal,[x,.514,z],[s*.811,2.456,topZ],.126,.15,fine?.014:.003)
      g.beam(m.frame,[s*.815,2.412,topZ],[s*.564,2.84,topZ],.136,.151,fine?.014:.003)
      if(!i)continue
      const w=z-ribs[i-1],o:V=[s*.853,1.766,z-.5*w-.087]
      if(!fine) {
        g.box(m.glass,o,[.061,w-.09,1.104],.013,b)
        continue
      }
      const shape=rect(w-.101,1.191).map(([u,y]):[number,number]=>[u+s*y*.066,y])
      die(a,gun,at(o,b,0,0,-.02),b,shape,.08,.058)
      die(a,m.glass,o,b,shape.map(([x,y])=>[x*.909,y*.937]),.028,.048,4)
      for(const sign of pair) {
        const zc=(w*.5-.093)*sign
        g.beam(steel,at(o,b,zc-.036*s,-.538,.008),at(o,b,zc+.036*s,.538,.008),.016,.018,.003)
      }
      die(a,lagging,at(o,b,0,-.91,.041),b,rect(w-.064,.469),.027,.017)
      for(let j=-3;j<=3;j++) {
        const c=at(o,b,j*.071,-.946,.042)
        g.box(j===-3?m.trim:shade,c,[.015,.024,.249],.004,b)
      }
      if(i===2)docket(a,at(o,b,0,-.739,.056),b,.439,.097,'GLYCOL',tar)
      for(const k of pair)screw(a,at(o,b,k*(w*.5-.067),-.723,.041),b,.025)
      g.pipe(nickel,[x,1.216,z-.05],[s*.659,1.216,z-.05],.036,14)
      bleed(a,at(o,b,-.164,-.718,.041),b,.199,.053,i+520)
    }
    g.box(gun,[s*.579,2.755,-.038],[.073,.106,3.231],.008)
    g.box(m.glow,[s*.575,2.711,.019],[.061,.024,2.816],.004)
  }
  g.box(m.frame,[0,2.849,-.048],[1.256,.175,3.256],.028)
  for(const z of [-1.013,.074,1.063]) {
    g.box(thermal,[0,2.94,z],[1.117,.11,.958],.024)
    if(fine){
      for(let j=-3;j<=3;j++)
        g.box(j===-2?m.inlay:tin,[j*.143,2.986,z],[.082,.029,.743],.005)
      for(const s of pair)g.pipe(gun,[s*.49,2.991,z-.433],[s*.49,2.991,z+.433],.021,14)
    }
  }
  if(fine){
    docket(a,[0,2.86,1.592],nose,.862,.129,'FROST 4',lagging)
    for(const s of pair){
      tube(wire,[[s*.858,.611,-.952],[s*.938,.511,-.847],
        [s*.972,.472,.22],[s*.864,.286,1.287]],.027,.093)
      tube(m.trim,[[s*.833,.856,1.354],[s*.916,1.124,1.306],
        [s*.931,2.413,1.227],[s*.648,2.797,1.189],[s*.46,2.912,1.198]],.023,.117)
    }
  }
}

function scarp(a:Yard) {
  const {g,fine,tube}=a
  for(const s of pair) {
    const x=s*.747,b=side(s)
    // Two girder halves are pinned into a raised wishbone. Counterweight
    // cylinder and a manual bypass remain reachable from the stone side.
    for(const z of [-1.49,1.422]){
      g.beam(flake,[x,.493,z],[s*.833,1.958,.242],.12,.139,fine?.012:0)
      g.beam(cast,[x,.473,z],[s*.823,1.127,.274],.082,.083,fine?.006:0)
      g.beam(gun,[x,.466,z],[x,1.679,z*.967],.061,.09,fine?.004:0)
      if(fine)ram(a,[s*.943,.531,z*.75],[s*.877,1.763,.242],.048,primer,5)
    }
    g.beam(scale,[s*.829,1.962,.232],[x,.462,.131],.14,.132,fine?.014:.004)
    g.box(tar,[x,.62,-.014],[.123,.256,3.167],.013)
    const head:V=[s*.875,1.904,.22]
    g.band(steel,head,-.143,.049,.112,0,.009,fine?22:7,b)
    g.band(amber,head,.042,.082,.067,0,.01,fine?14:6,b)
    tube(steel,[[s*.659,.52,-1.559],[s*.655,1.61,-1.53],
      [s*.655,1.61,1.529],[s*.659,.526,1.547]],.031,.093)
    g.pipe(steel,[s*.665,1.606,.184],[s*.823,1.603,.186],.051,fine?14:6)
    if(!fine)continue
    const p:V=[s*.916,1.062,.172]
    die(a,flake,p,b,rect(.287,.697),.148,.021)
    gauge(a,at(p,b,0,.186,.039),b,.102)
    docket(a,at(p,b,0,.017,.015),b,.216,.084,'LOCK',primer)
    for(let i=0;i<5;i++)
      g.box(i===2?amber:gun,at(p,b,0,-.088-i*.047),[.039,.202,.022],.004,b)
    tube(wire,[at(p,b,.113,.186,-.069),at(p,b,.215,.237,-.064),
      at(p,b,.295,-.324,-.053),at(p,b,.214,-.533,-.116)],.029,.071)
    fretting(a,[s*.8085,.721,.462],b,1.07,.019,16,991)
    for(const z of [-1.478,-.994,.786,1.404]){
      const origin:V=[s*.812,.578,z]
      die(a,ash,origin,b,rect(.092,.196),.058,.011)
      for(const t of pair)rivet(a,at(origin,b,0,t*.065),b,.013)
    }
  }
  // Only the windward side carries a grit screen. Its lower edge blows
  // inward, cinched to the sill at each eyelet.
  const c=(u:number,v:number):V=>[-.758-.023*Math.sin(u*17)*Math.sin(v*Math.PI),
    .75+v*(.807-.073*Math.sin(u*Math.PI)),1.363-2.691*u]
  const cloth=metal.cord(0x72624a)
  skin(a,cloth,scale,c,27,6,.012)
  g.pipe(steel,[-.751,1.551,-1.448],[-.751,1.551,1.451],.024,fine?15:6)
  if(fine){
    for(let j=0;j<=14;j++) {
      const p=c(j/14,1)
      g.pipe(tin,p,[-.753,1.557,p[2]],.013,8)
      rivet(a,c(j/14,.949),side(-1),.018,tin)
    }
    stamp(a,[.8085,.614,-.713],side(1),'JACK',.086,chalk)
  }
}

export const apron=fleet('landing-bridge',[2.088,3.5,3.016],{
  use:'Set the hinge pads over a quay footing. The -Z end couples to the ferry at 562.5 mm. Leave the centre 1.16 m unobstructed.',
  clearance:[.43,.33,1.29,.58],
  sockets:[
    {name:'ferry-end',at:[0,deck,-1.75],normal:[0,0,-1]},
    {name:'walk-end',at:[0,deck,1.75],normal:[0,0,1]},
    {name:'left-pad',at:[-.713,0,1.264],normal:[0,-1,0]},
    {name:'right-pad',at:[.713,0,1.264],normal:[0,-1,0]},
  ],
},a=>{
  hinges(a)
  planks(a)
  if(a.ice)thaw(a)
  else if(a.dust)scarp(a)
  else canal(a)
})
