import { type V, type Axes, X, Y, Z, tau } from '../../vessel/geometry'
import { type Yard, nose, pair } from '../mobility/coachwork.ts'
import { at, cast, clock, dark, die, gun, meter, nickel, rect,
  side, steel, top } from '../mobility/machining.ts'
import { docket, scale } from '../mobility/fleet.ts'
import { bleed, chip, fretting, rust } from '../mobility/yardwear.ts'
import { gauge, stamp } from '../mobility/waybill.ts'
import { dog, zinc, brass, safety, rime, darkRust } from './track.ts'
import { slate, porcelain, umber, ochre, cotton } from './stock.ts'

// Carry each roof on a different frame. The cold-house aisle is open on
// the track side behind a waist-high shield. Snow sheds away from the rods.
export function windhouse(a:Yard) {
  const {g,fine,tube}=a,B=side(-1)
  const x=-1.602,z=-2.665
  for(const s of pair) {
    const u=z+s*1.174
    g.box(gun,[x,.394,u],[1.365,.118,.147],.011)
    g.beam(slate,[-2.243,.393,u],[-2.184,2.253,u],.134,.116,.009)
    g.beam(zinc,[-2.181,1.814,u],[-1.566,2.366,u],.097,.091,.011)
    g.beam(slate,[-2.194,2.196,u],[-.997,2.402,u],.131,.154,.009)
    g.box(cast,[-2.25,.422,u],[.183,.158,.215],.017)
    if(fine){
      g.box(safety,[-2.236,.947,u],[.149,.135,.177],.008)
      g.box(gun,[-2.207,1.752,u],[.178,.224,.144],.007)
      dog(a,[-2.296,1.764,u],B,.018)
    }
  }
  // Stepped insulated shell with an uninterrupted drainage channel.
  const b:Axes=[X,Y,Z]
  g.loft(slate,[[-2.428,.076,1.303,.041,2.164],[-2.321,.109,1.38,.052,2.211],
    [-1.13,.133,1.399,.084,2.433],[-.901,.071,1.338,.039,2.409]],[0,0,z],b)
  g.beam(cast,[-2.217,2.243,z],[-2.226,2.279,z+.142],.215,.094,.009)
  for(let i=0;i<6;i++){
    const u=z+(i-2.5)*.434
    g.beam(i===4?rime:porcelain,[-2.315,2.324,u],[-1.139,2.565,u],.039,.42,.006)
    g.box(zinc,[-1.018,2.478,u],[.139,.046,.317],.005)
    if(fine){
      g.box(slate,[-2.284,2.344,u],[.068,.036,.281],.005)
      dog(a,[-2.285,2.362,u],top,.014)
      g.box(zinc,[-1.17,2.57,u],[.047,.039,.33],.004)
    }
  }
  g.box(gun,[-2.419,2.178,z],[.081,.133,2.724],.012)
  g.box(porcelain,[-2.223,.847,z],[.112,.973,2.234],.017)
  g.box(slate,[-2.217,1.724,z],[.078,.803,2.212],.009)
  for(let i=-1;i<=1;i++){
    const u=z+.724*i
    const v=(h:number,d=0):V=>[-2.282-d,h,u]
    die(a,slate,v(.838,.021),B,rect(.718,.873),.057,.026,fine?3:1)
    die(a,porcelain,v(.848,.044),B,rect(.639,.771),.03,.019,fine?3:1)
    for(const s of pair) {
      g.box(dark,[-2.219+.041*s,1.731,u],[.044,.761,.691],.009)
      g.box(meter,[-2.219+.062*s,1.736,u],[.019,.692,.63],.008)
    }
    if(i===0){
      docket(a,v(.947,.057),B,.512,.154,'P 16')
      g.box(gun,v(.724,.064),[.042,.142,.519],.007)
      g.box(a.m.signal,v(.724,.087),[.009,.073,.352],.002)
    } else for(let j=0;j<(fine?9:4);j++){
      const y=.621+(fine?.054:.129)*j
      g.box(cast,v(y,.051),[.033,.032,.483],.005)
      if(fine)g.box(gun,v(y-.018,.047),[.026,.014,.452])
    }
    if(!fine)continue
    for(const s of pair) {
      dog(a,[-2.326,1.153,u+.249*s],B,.015)
      dog(a,[-2.326,.528,u+.249*s],B,.015)
      bleed(a,[-2.326,1.141,u+.249*s],B,.173,.049,841+s+i)
    }
    g.box(rime,v(1.377,.021),[.076,.035,.597],.007)
    chip(a,v(.579,.044),B,.187,.061,521+i)
  }
  tube(zinc,[[-2.392,2.163,-3.897],[-2.372,2.069,-4.062],[-2.277,.322,-4.063],[-2.233,.247,-4.008]],.043,.072)
  // Interior heater and accessible isolation valve. The long return
  // pipe is restrained by collars on the window mullions.
  g.box(gun,[-2.133,.814,-2.504],[.099,.581,1.563],.012)
  g.box(cast,[-2.078,.819,-2.516],[.026,.507,1.448],.011)
  for(let j=0;j<(fine?22:9);j++){
    const u=-3.16+j*(fine?.061:.159)
    g.box(j%5===1?zinc:steel,[-2.051,.815,u],[.065,.401,.041],.006)
  }
  tube(zinc,[[-2.138,.781,-1.797],[-2.101,.822,-1.662],[-2.081,1.21,-1.675],
    [-2.114,1.233,-3.615],[-2.193,.837,-3.64]],.021,.054)
  g.band(brass,[-2.112,1.214,-1.829],-.026,.085,.052,0,.006,fine?15:8)
  g.band(safety,[-2.112,1.214,-1.829],.064,.087,.103,.085,.003,fine?20:8)
  g.beam(steel,[-2.039,1.128,-1.791],[-2.039,1.301,-1.864],.014,.014,.002)
  for(const s of pair) {
    g.box(gun,[-2.123,1.233,-2.611+s*.338],[.112,.107,.043],.007)
    if(fine)dog(a,[-2.067,1.233,-2.611+s*.338],side(1),.012)
  }
  // Track-side kick panel, return manifold and readback lamp.
  g.box(slate,[-.959,.682,-3.072],[.091,.735,1.827],.023)
  g.box(zinc,[-.921,.728,-3.066],[.061,.436,1.637],.012)
  g.box(gun,[-.952,1.048,-3.07],[.132,.073,1.798],.008)
  g.box(porcelain,[-1.539,1.022,-3.888],[1.202,1.426,.114],.019)
  g.box(slate,[-1.527,1.882,-3.903],[1.317,.648,.152],.018)
  g.box(meter,[-1.529,1.891,-3.828],[1.115,.411,.031],.009)
  g.box(gun,[-1.291,1.364,-3.761],[.453,.347,.211],.017)
  gauge(a,[-1.287,1.364,-3.618],nose,.132)
  g.box(gun,[-1.49,2.288,-1.244],[.811,.168,.126],.009)
  docket(a,[-1.615,2.287,-1.168],nose,.449,.116,'LOCK 16')
  g.box(a.m.glow,[-1.203,2.293,-1.18],[.119,.069,.024],.006)
  tube(zinc,[[-2.209,.384,-1.409],[-2.22,1.247,-1.337],[-2.18,1.244,-.844],[-2.073,.105,-.853]],.028,.073)
  if(fine) {
    stamp(a,[-.89,.729,-3.078],side(1),'GLYCOL 3',.109,slate)
    for(let j=-1;j<=1;j++) {
      g.box(gun,[-1.981,2.138,z+.561*j],[.122,.117,.388],.009)
      g.box(a.m.glow,[-1.98,2.075,z+.561*j],[.084,.015,.303],.003)
    }
    fretting(a,[-.886,1.052,-3.032],side(1),1.406,.023,27,163)
  }
}

// The dusty route uses a suction manifold along the blade tips. Two
// cartridge volumes, one cyclone tower and a replaceable slatted wind
// fence replace the enclosed operator shelter.
export function separator(a:Yard) {
  const {g,fine,tube}=a,n=fine?24:9
  const p:V=[-1.84,1.64,-3.567]
  for(const k of pair) {
    g.box(gun,[-1.87,.414,-3.548+k*.292],[.754,.154,.122],.011)
    for(const s of pair){
      g.beam(umber,[-1.84+.317*s,.475,-3.548+k*.292],[-1.84+.257*s,1.616,-3.563+k*.22],.066,.071,.007)
    }
  }
  g.turn(umber,p,[[-1.2,0],[-1.2,.184],[-.962,.162],[-.672,.111],
    [-.612,.148],[-.04,.362],[.408,.362],[.46,.29],[.507,.201],[.514,.11],[.514,0]],n,top)
  g.band(gun,p,-.064,.007,.379,.323,.007,n,top)
  g.band(steel,p,.349,.403,.383,.311,.004,n,top)
  g.band(ochre,p,-.831,-.74,.169,.104,.008,n,top)
  g.band(cast,p,.457,.731,.149,0,.006,n,top)
  g.turn(steel,p,[[.667,.129],[.685,.23],[.737,.24],[.771,.147],[.771,0]],n,top)
  if(fine)for(let j=0;j<16;j++){
    const b=clock(top,j*tau/16)
    dog(a,at(p,b,.363,0,.403),b,.012)
    g.box(j===4?ochre:cast,at(p,b,.151,0,.612),[.133,.012,.023],.002,b)
    if(!(j%4))g.box(darkRust,at(p,b,.357,0,.175),[.358,.03,.04],.004,b)
  }
  // Dust fence nearly parallel to the switch, tilted outward at its tip.
  for(const z of [-3.938,-2.526,-1.198]) {
    g.beam(scale,[-2.284,.293,z],[-2.378,1.608,z],.07,.082,.008)
    g.box(gun,[-2.275,.422,z],[.163,.189,.139],.009)
    if(fine)dog(a,[-2.3565,.427,z],side(-1),.015)
  }
  for(let i=0;i<7;i++){
    const y=.605+i*.148,x=-2.291-.011*i
    g.loft(i===3?ochre:i===4?darkRust:umber,[[-1.421,.043,.062,.007],
      [-1.374,.057,.076,.009],[1.307,.057,.076,.009],[1.426,.026,.058,.005]],[x,y,-2.577],nose)
    if(fine) {
      g.box(cast,[x-.044,y+.059,-2.56],[.018,.029,2.614],.003)
      chip(a,[x-.057,y-.026,-1.871],side(-1),.336,.047,766+i)
      for(const t of [-1,0,1])dog(a,[x-.057,y,-2.592+t*1.265],side(-1),.014)
    }
  }
  g.box(gun,[-2.262,1.022,-2.757],[.104,.376,.628],.016)
  docket(a,[-2.197,1.089,-2.758],side(1),.531,.145,'SUCTION')
  for(const s of pair) {
    g.box(cast,[-2.219,.921,-2.748+s*.148],[.061,.062,.219],.005)
    g.box(s<0?safety:a.m.signal,[-2.183,.925,-2.739+s*.148],[.014,.019,.101],.002)
  }
  g.box(gun,[-2.417,1.201,-2.1],[.056,.315,.723],.014)
  docket(a,[-2.46,1.246,-2.1],side(-1),.606,.165,'P 16 S')
  // Pullover cartridges are retained by ring clamps and a lifting hoop.
  for(const s of pair){
    const z=-1.787+.239*s,x=-2.021
    const c:V=[x,.339,z]
    g.band(gun,c,-.036,.842,.184,0,.009,n,top)
    g.band(ochre,c,.163,.711,.204,.165,.008,n,top)
    for(const t of pair) {
      const h=.437+t*.278
      g.band(nickel,c,h-.034,h+.032,.219,.171,.006,n,top)
    }
    if(fine)for(let j=0;j<17;j++){
      const b=clock(top,j*tau/17)
      g.box(j===9?brass:scale,at(c,b,.202,0,.438),[.492,.021,.029],.003,b)
    }
    tube(steel,[[x-.12,1.142,z],[x-.107,1.264,z],[x+.086,1.258,z],[x+.096,1.138,z]],.018,.047)
    g.band(cast,c,.753,.849,.196,.078,.009,n,top)
  }
  tube(cast,[[-1.802,1.896,-3.341],[-2.009,1.884,-2.734],[-2.009,1.724,-2.162],[-1.98,1.132,-2.006]],.097,.173)
  tube(cotton,[[-1.867,.436,-1.548],[-1.756,.428,-1.32],[-1.556,.184,-1.082],[-.693,.128,-1.086]],.051,.096)
  g.box(steel,[-.658,.112,-1.084],[.187,.103,.203],.009)
  g.pipe(gun,[-.637,.116,-1.103],[-.598,.118,-3.724],.056,n)
  for(const z of [-3.611,-2.592,-1.399]) {
    g.box(cast,[-.61,.089,z],[.173,.166,.156],.007)
    g.beam(steel,[-.615,.086,z],[-.384,.076,z],.047,.072,.004)
  }
  if(!fine)return
  tube(brass,[[-1.949,1.728,-3.359],[-1.766,1.57,-3.105],[-1.688,.572,-3.107],[-1.514,.458,-3.351]],.016,.064)
  fretting(a,[-2.445,1.102,-2.098],side(-1),.572,.027,16,733)
  rust(a,[-2.445,1.073,-2.247],side(-1),.139,.034,855)
}

