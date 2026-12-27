import { asset } from '../asset.ts'
import { winterLift, dryLift } from './guards.ts'
import { scissor, pantograph, outfitting } from './cradle.ts'
import { carriage } from './davit/base.ts'
import { at, axle, crown, drum, reach, turret } from './davit/drive.ts'
import { boom } from './davit/boom.ts'
import { weatherDavit } from './davit/regional.ts'
import { tackle } from './davit/reeving.ts'
import { undercarriage } from './paver/running.ts'
import { dryCab } from './paver/dry.ts'
import { snowCab } from './paver/ice.ts'
import { cabin } from './paver/cab.ts'
import { cladding } from './paver/climate.ts'
import { chassis } from './paver/deck.ts'
import { hopper } from './paver/hopper.ts'
import { screed } from './paver/screed.ts'
import { type V, Y, Z, add, mul, sub, along } from '../../vessel/geometry.ts'
import {
  type Stock, type Draw, foundry, signs, down, upright,
  steel, gasket, rubber,
  shoe, line, lens, socket, hatch,
} from './stock.ts'

function pin({g,m,facets,fine}: Stock, y: number, z: number, r: number, half: number) {
  const center: V = [0,y,z]
  g.band(steel,center,-half,half,r,0,0,facets)
  for (const s of signs) {
    const p: V = [s*half,y,z]
    g.band(m.frame,p,-r*.264,r*.264,r*1.209,.664*r,0,facets)
    if (fine) g.pipe(m.trim,[s*(half-.03),y,z],[s*(half+r*.39),y,z],r*.56,6)
  }
}

/** Two nested hydraulic barrels share the same pin centres. The flexible
 * boot is directional. It shields the exposed piston on the grit side. */
function ram(a: Stock, start: V, end: V, r: number) {
  const {g,m,fine,dust,frost,facets}=a, axes=along(start,end)
  const at=(t:number)=>add(start,mul(sub(end,start),t))
  g.pipe(frost?m.inlay:m.panel,start,at(.622),r,facets)
  g.pipe(steel,at(.598),end,.601*r,facets)
  g.band(m.trim,at(.616),-.322*r,.322*r,1.149*r,.553*r,0,facets,axes)
  if (dust) {
    g.pipe(gasket,at(.624),at(.923),.976*r,facets,.847*r)
    if (fine) for (let j=0;j<6;j++)
      g.band(m.frame,at(.671+.044*j),-.125*r,.125*r,1.074*r,.748*r,0,facets,axes)
  }
  if (frost) g.pipe(m.panel,at(.144),at(.551),1.244*r,facets)
  if (!frost&&!dust) g.pipe(m.accent,at(.105),at(.205),1.069*r,facets)
}

/** A rail-borne glazing davit. The drum sits aft of the trunnion. The wire
 * exits the crown pulley on a tangent, then drops outside the building. */
const davit: Draw = (w,t,f) => {
  const a = foundry(w,t,f), {g,m,facets,frost,dust,cut}=a
  if (f) {
    carriage(a)
    turret(a)
    boom(a)
    tackle(a)
    weatherDavit(a)
    return
  }
  for (const s of signs) {
    const x = s*.714
    for (const z of [-2.319,-.513]) shoe(a,x,z,.482,.592,.154)
    g.box(m.frame,[x,.174,-1.412],[.284,.106,2.707],cut)
    g.box(m.trim,[x,.254,-1.412],[.107,.126,2.651],cut)
    g.box(steel,[x,.327,-1.412],[.213,.066,2.688],cut)
    for (const z of [-1.987,-.679]) {
      g.pipe(gasket,[x-.116,.496,z],[x+.116,.496,z],.144,facets)
      g.box(m.panel,[x,.537,z],[.379,.346,.633],cut)
      g.band(m.accent,[s*.905,.497,z],-.021,.021,.102,0,0,facets)
    }
  }
  const base: V = [0,.81,-1.317]
  g.box(m.tread,[0,.746,-1.317],[1.834,.205,1.906],cut)
  g.turn(m.frame,base,[[0,0],[0,.736],[.113,.736],[.207,.613],[.378,.562],[.447,.641],[.488,.641],[.488,0]],12,upright)
  g.band(m.trim,base,.219,.327,.609,.511,0,facets,upright)
  g.pipe(m.frame,[-.692,.836,-1.041],[-.692,1.222,-1.041],.156,8)
  g.loft(m.frame,[[-2.273,.136,.748,.077,1.423],[-1.947,.23,.686,.086,1.491],
    [-.802,.259,.674,.083,1.501],[-.192,.121,.496,.057,1.471]],[0,0,0],[Z,Y,[-1,0,0]])
  for (const s of signs) {
    const x=s*.449
    g.box(m.frame,[x,1.336,-2.437],[.862,.731,.622])
    for(const j of signs)g.pipe(steel,[x+j*.311,1.676,-2.437],[x+j*.311,1.931,-2.437],.054,6)
    g.box(m.panel,[s*.697,1.489,-1.306],[.064,.413,1.269])
    g.beam(m.frame,[s*.348,1.495,-1.736],at(s*.348,0),.218,.137)
    g.beam(m.frame,[s*.353,1.398,-.72],at(s*.353,0),.201,.166)
    ram(a,[s*.418,1.536,-.576],at(s*.414,1.724,-.198),.111)
    // Preserve the open web, nested slide and head. The cold sleeve
    // replaces both chords and therefore needs no girder inside it.
    if(!frost) {
      const rail=(l:number,h=0)=>at(s*.213,l,h)
      g.beam(m.panel,rail(-.126,.143),rail(2.313,.143),.128,.16)
      g.beam(m.inlay,rail(.103,-.161),rail(2.321,-.207),.159,.151)
      g.beam(m.panel,rail(-.183),rail(.371),.378,.191)
      for(let j=0;j<5;j++)g.beam(m.trim,rail(.301+.294*j,j%2?.142:-.188),
        rail(.595+.294*j,j%2?-.188:.142),.085,j%2?.072:.083)
      g.beam(m.panel,rail(1.602,-.034),rail(2.461,-.034),.474,.188)
      g.beam(m.inlay,rail(2.357),rail(reach),.287,.162)
      g.band(m.trim,crown,s*.194-.068,s*.194+.068,.169,.064,0,8)
    }
    g.beam(m.frame,[s*.389,1.64,-2.143],add(drum,[s*.389,0,0]),.228,.129)
    g.band(m.trim,drum,s*.303-.034,s*.303+.034,.336,.054,0,facets)
    g.band(m.panel,drum,s*.533-.103,s*.533+.103,.271,.056,0,facets)
    if(!frost&&!dust) {
      const top:V=[s*.418,2.981,-1.181]
      g.beam(m.inlay,[s*.506,1.668,-2.364],top,.122,.129)
      g.beam(m.panel,[s*.48,1.565,-.818],top,.127,.099)
      g.pipe(steel,top,at(s*.272,3.535,.125),.023,6)
      g.pipe(steel,top,[s*.643,1.626,-1.755],.024,6)
      g.beam(m.inlay,[s*.279,2.513,-2.372],[s*.279,2.667,-1.55],.049,.26)
    }
  }
  if(!frost&&!dust)pin(a,2.981,-1.181,.065,.469)
  if(!frost)for(const u of [.621,1.203,1.767,2.135])g.beam(m.frame,at(-.221,u,.116),at(.221,u,.116),.092,.089)
  const head=at(0,1.724,-.198)
  pin(a,axle[1],axle[2],.132,.435)
  pin(a,head[1],head[2],.085,.491)
  pin(a,crown[1],crown[2],.081,.267)
  pin(a,drum[1],drum[2],.083,.609)
  g.band(rubber,drum,-.274,.274,.272,0,0,facets)
  g.band(m.inlay,drum,.583,.845,.179,.058,0,facets)
  tackle(a)
  hatch(a,[0,1.461,-.193],.464,.218)
  weatherDavit(a)
}

/** The same crawler, feed trough, screed and cab stations at both ranges.
 * Each assembly selects its own level of machining and hardware. */
const paver: Draw = (w,t,f) => {
  const a=foundry(w,t,f)
  for (const s of signs)undercarriage(a,s)
  chassis(a)
  if(a.frost)snowCab(a)
  else if(a.dust)dryCab(a)
  else cabin(a)
  hopper(a)
  screed(a)
  cladding(a)
}

const cradle: Draw = (w,t,f) => {
  const a = foundry(w,t,f), {g,m,facets,frost,dust,cut}=a
  if (f) return scissor(a)
  g.box(m.frame,[0,.337,0],[1.072,.401,2.579],cut)
  g.box(m.inlay,[0,.553,0],[1.333,.151,2.651],cut)
  hatch(a,[0,.327,1.295],.542,.287)
  for (const s of signs) {
    const x=.58*s
    for (const b of signs) {
      const c: V=[x,.231,b*.964]
      g.band(gasket,c,-.123,.123,.231,0,f?.023:0,facets)
      g.pipe(m.trim,[x+s*.1,.231,b*.964],[x+s*.136,.231,b*.964],.139,facets)
      g.pipe(m.frame,[x+s*.13,.231,b*.964],[x+s*.152,.231,b*.964],.081,6)
    }
    g.box(m.panel,[s*.542,.318,0],[.204,.383,1.333])
    g.box(steel,[s*.398,.649,0],[.287,.081,2.336])
    for (const z of [-.916,.916]) {
      g.box(m.frame,[s*.398,.64,z],[.336,.177,.351],cut)
      g.box(m.inlay,[s*.398,2.724,z],[.313,.188,.274],cut)
    }
  }
  pantograph(a)
  g.box(m.panel,[0,2.791,0],[1.423,.174,2.685],cut)
  g.box(m.tread,[0,2.888,0],[1.338,.067,2.567],cut)
  for (const s of signs) {
    line(a,m.trim,[[s*.631,2.896,-1.191],[s*.631,3.989,-1.191],[s*.631,3.989,1.191],[s*.631,2.896,1.191]],.034,.138)
    g.box(m.inlay,[s*.644,2.982,0],[.079,.19,2.505])
    g.pipe(m.frame,[s*.631,3.484,-1.194],[s*.631,3.484,1.194],.026,8)
  }
  for (const y of [3.484,3.922])g.pipe(m.trim,[-.641,y,-1.191],[.641,y,-1.191],.029,8)
  g.box(m.inlay,[0,3.019,-1.176],[1.243,.247,.084])
  for(const s of signs) {
    g.pipe(steel,[s*.631,3.027,0],[s*.631,3.989,0],.024,6)
    g.pipe(m.accent,[s*.549,3.163,1.178],[s*.549,3.916,1.178],.029,6)
  }
  for(const y of [3.18,3.914])g.pipe(m.accent,[-.555,y,1.178],[.555,y,1.178],.026,6)
  g.box(m.inlay,[0,3.5,1.178],[1.147,.271,.042])
  g.box(m.panel,[.581,3.717,1.199],[.116,.179,.109])
  g.box(m.frame,[0,3.416,-1.18],[.117,.673,.139])
  g.box(m.frame,[.269,3.701,-1.117],[.662,.391,.272])
  g.box(m.glass,[.168,3.794,-.936],[.311,.159,.091])
  g.pipe(gasket,[.471,3.873,-1.087],[.43,4.183,-1.034],.036,8)
  if (!dust) {
    g.pipe(m.frame,[-.631,3.353,-1.192],[-.631,5.032,-1.192],.027,8)
    g.pipe(m.accent,[-.631,4.938,-1.192],[-.631,5.108,-1.192],.058,8)
    lens(a,[-.631,5.102,-1.192],.086,upright,m.signal)
  }
  if (frost) {
    winterLift(a)
    for (const s of signs) g.box(m.panel,[s*.626,3.265,0],[.086,.513,2.286],cut)
    g.box(m.inlay,[0,3.364,-1.194],[1.261,.913,.063],cut)
  } else if (dust) {
    dryLift(a)
  }
  if(!frost)g.box(m.panel,[-.524,3.348,-.174],[.262,.421,.851])
  outfitting(a)
}

export const rigs = [
  asset('construction','construction-glazing-davit',[1.94,5.56,3.91],{
    mount:'roof', use:'Set the rails wholly inboard. Project the hook over the facade and reserve the lifting aisle below.',
    clearance:[1.1,.85,1.54,1.7],
    sockets:[socket('left-rail',[-.714,0,-2.319],down),socket('right-rail',[.714,0,-2.319],down),
      socket('load-eye',[0,.808,2.653],down)],
  },davit),
  asset('construction','construction-laminate-paver',[3.44,6,3.38],{
    use:'Park along an unfinished street with the feed truck ahead and a flat lane reserved for the screed.',
    clearance:[1.37,2.46,3.23,.92],
    sockets:[socket('left-belt',[-.993,0,-1.36],down),socket('right-belt',[.993,0,-1.36],down)],
  },paver),
  asset('construction','construction-scissor-cradle',[1.47,2.73,5.38],{
    use:'Park on level paving with the raised platform beside an upper walkway. Align the front gate with a 2.92 m landing.',
    clearance:[.51,.251,1.24,.94],
    sockets:[socket('deck',[0,2.9215,0],Y),
      ...signs.flatMap(s=>signs.map(b=>socket('tire-'+(s<0?'l':'r')+(b<0?'b':'f'),[s*.58,0,b*.964],down)))],
  },cradle),
]
