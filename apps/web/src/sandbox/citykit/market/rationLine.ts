import { type V, X, Z } from '../../vessel/geometry'
import { type Bench, sides, steel, coal, upright, forward } from './craft.ts'
import { counterTop as top } from './booth.ts'
import { aged, ash, blueing, bolt, boltSet, brass, buff, iron, label, nickel, scuffs, vent } from './fabrication.ts'
import { linen, mill, oxide, runoff, scale, tar } from './salvage.ts'
import { letters, terminal } from './signs.ts'
import { flaps, push } from './machinery.ts'
import { workBar } from './trade.ts'
import { cashbox } from './cashbox.ts'
import { packet } from './bakery.ts'

// The cleaned stream stays inside a jacketed attrition mill until it
// reaches the dosing valves. A second chute serves the coarse fraction.
function coldMill(b:Bench){
  const {g,m,n,tube,fine}=b
  const x=-1.552,c:V=[x,0,.189]
  g.box(m.frame,[x,.189,.353],[1.141,.191,1.212],.047)
  g.box(m.inlay,[x,.579,.282],[1.027,.652,.993],.031)
  g.turn(aged(m.panel,.847),c,[[.836,.379],[.928,.52],[1.707,.517],[2.067,.424],[2.219,.337],[2.486,.337]],n*2,upright)
  for(const [j,h] of [.923,1.549,1.714,2.12].entries()){
    const r=j===3?.421:.557
    g.band(j%2?m.frame:m.trim,c,h,h+.064,r,r-.052,.012,n*2,upright)
    g.box(iron,[x,h+.031,.189+r-.013],[.162,.072,.081],.011)
    bolt(b,[x,h+.031,.2165+r],.027)
  }
  const hatch:V=[x,1.273,.705]
  g.band(m.inlay,hatch,-.092,.101,.244,0,.021,n*2,forward)
  g.band(nickel,hatch,.067,.132,.192,.144,.007,n*2,forward)
  g.band(m.glass,hatch,.089,.113,.164,0,.012,n,forward)
  letters(b,'06',[x,1.277,.821],.119,m.signal)
  for(let i=0;i<8;i++)bolt(b,[x+.211*Math.sin(i*.785),1.273+.211*Math.cos(i*.785),.806],.024)
  g.box(m.panel,[x,.567,.778],[.928,.471,.129],.027)
  vent(b,[x-.122,.512,.839],.53,.236,m.frame,6)
  push(b,[x+.311,.562,.842],.073,m.accent)
  label(b,[x-.119,.736,.8425],.373,.056,'RETURN',tar,buff,true)
  for(const s of sides){
    const u=x+s*.441
    tube(steel,[[u,.737,.064],[u,.749,.652],[u,1.881,.652],[u,1.881,.103]],.042,.108)
  }
  tube(m.trim,[[x,1.012,.064],[x,1.013,-.478],[x,2.484,-.478],[.415,2.484,-.478],[.415,2.481,.793],[.415,2.086,.793]],.092,.174)
  if(fine){
    for(const u of [-1.191,-.722,-.253,.196]){
      g.pipe(m.frame,[u-.036,2.484,-.478],[u+.036,2.484,-.478],.116,n)
      g.box(iron,[u,2.636,-.479],[.051,.259,.082],.008)
    }
    runoff(b,[x,.745,.8425],Z,.772,.282,aged(m.panel,.712),11,23)
  }
}

// Returnable ration canisters, one docked and two sealed. The collars
// above the tray are releasable separately from the bench and feed head.
export function dispenser(b:Bench){
  const {g,m,n,fine}=b
  coldMill(b)
  // The two roof hoppers terminate in independently valved risers. The
  // gauges on the condensate loop remain visible between the stations.
  g.box(m.frame,[-.71,1.463,-1.531],[1.509,2.649,.217],.021)
  for(let i=0;i<2;i++){
    const u=-1.039+i*.671,c:V=[u,0,-1.307]
    g.band(aged(m.panel,.782),c,.447,2.233,.248,0,.071,n,upright)
    for(const y of [.641,1.862])g.band(m.inlay,c,y,y+.086,.264,.211,.007,n,upright)
    g.box(blueing,[u,1.583,-1.063],[.101,.596,.067],.013)
    g.box(m.signal,[u,1.481-.132*i,-1.024],[.041,.329-.097*i,.016])
    g.pipe(nickel,[u,2.216,-1.303],[u,2.791,-1.303],.098,n)
  }
  const axes=[-.067,.616]
  for(const x of [-.339,.915])g.box(m.frame,[x,1.589,.579],[.146,1.161,.221],.029)
  g.box(blueing,[.284,2.052,.819],[1.518,.279,.73],.031)
  g.box(m.panel,[.281,2.114,.812],[1.556,.27,.774],.037)
  g.box(m.glass,[.279,2.129,1.194],[1.336,.151,.044],.013)
  g.box(m.inlay,[.273,1.069,.941],[1.422,.088,.644],.021)
  for(const [j,x] of axes.entries()){
    const c:V=[x,0,.959]
    g.band(m.trim,c,1.097,1.136,.251,0,.008,n,upright)
    g.turn(m.panel,c,[[1.133,0],[1.133,.152],[1.184,.207],[1.482,.204],[1.559,.126],[1.607,.126],[1.607,.105],[1.526,.098]],n*2,upright)
    g.band(m.inlay,c,1.208,1.369,.214,.19,.011,n,upright)
    g.box(aged(m.panel,.912),[x,1.286,1.168],[.177,.078,.039],.012)
    label(b,[x,1.285,1.1875],.141,.055,j?'OAT':'RYE',buff,tar)
    const h=j?1.751:1.55
    g.pipe(iron,[x,h+.016,.959],[x,1.996,.959],.081,n)
    g.pipe(m.trim,[x,h+.031,.959],[x,h+.091,.959],.159,n)
    g.pipe(coal,[x,h,.959],[x,h+.044,.959],.144,n)
    if(j)g.band(m.accent,c,1.594,1.636,.139,0,.01,n,upright)
    letters(b,j?'1250 G':'800 G',[x,2.131,1.219],.102,j?m.signal:m.glow)
    g.box(j?m.signal:m.glow,[x,1.945,1.191],[.361,.023,.043])
    boltSet(b,[x,2.114,1.199],.523,.174,.019)
  }
  g.box(m.frame,[1.629,1.091,.958],[.728,.143,.581],.023)
  terminal(b,[1.629,1.524,.904],.599,'FILL')
  g.box(m.inlay,[1.63,1.342,.767],[.236,.397,.351],.022)
  g.box(steel,[1.627,1.963,.803],[.829,.119,.566],.023)
  g.box(m.glow,[1.629,1.904,1.049],[.687,.026,.06],.008)
  workBar(b,[.684,2.482,.883],1.387,.301)
  b.w.lamp([1.622,1.851,1.181],0xc1e9f6,.591,-.316)
  if(fine)scuffs(b,[.113,1.071,1.263],X,Z,.797,.018,34,nickel,13)
}

// Dry mill payment is by mass. A beam balance holds a pan of grain
// opposite a stack of brass weights. Two spare weights wait on the sill.
export function dryScales(b:Bench){
  const {g,m,n,fine}=b
  const x=.358,z=.906
  g.box(mill,[x,1.099,z],[1.496,.146,.622],.017)
  g.pipe(brass,[x,1.133,z],[x,1.967,z],.044,n)
  g.turn(iron,[x,0,z],[[1.113,.137],[1.217,.132],[1.347,.059],[1.445,.043]],n,upright)
  g.beam(m.frame,[x-.615,1.876,z],[x+.615,1.876,z],.043,.079,.008)
  g.pipe(ash,[x,1.873,z-.087],[x,1.873,z+.09],.079,n)
  bolt(b,[x,1.873,z+.09],.031)
  for(const s of sides){
    const u=x+s*.493,c:V=[u,1.258,z]
    g.turn(aged(brass,.833),c,[[0,0],[0,.096],[.046,.208],[.084,.216],[.083,.199],[.026,.114],[.021,0]],n*2,upright)
    for(let k=0;k<3;k++){
      const a=k*2.094
      g.pipe(iron,[u+.206*Math.sin(a),1.328,z+.206*Math.cos(a)],[u,1.887,z],.008,7)
    }
    if(s<0)g.turn(scale,c,[[.018,.126],[.081,.206],[.103,.14],[.147,.044],[.153,0]],n,upright)
    else for(let k=0;k<3;k++)g.band(ash,c,.019+.056*k,.077+.056*k,.102-.009*k,0,.009,n,upright)
    g.band(pewterWeight,[x+s*.173,top,z+.36],0,.124,.049,0,.011,n,upright)
  }
  flaps(b,[x,1.102,1.217],.082,'624',linen,tar)
  for(let j=0;j<3;j++)packet(b,[1.267+j*.278,top,.694],.22,.347+.051*Math.cos(j),.216,j+.673,'S'+(j+1))
  cashbox(b,[1.587,top,1.112],'18')
  workBar(b,[.611,2.321,.641],1.241,.451)
  if(fine)scuffs(b,[-.241,1.063,1.217],X,Z,1.159,.014,21,oxide,18)
}
const pewterWeight=aged(brass,.691)
