/** Offset all-weather cab. The near face of the body, each laminate and its
 * outer seal are separate pressings. There are no transparent passes here. */
import {
  type V, type Axes, type Coating, X, add, sub, mul, unit, cross,
} from '../../../vessel/geometry.ts'
import { type Stock, front, line, gasket, rubber, signs, oil, steel, upright } from '../stock.ts'
import {
  type XY, aft, ash, bearing, bezel, brake, carbide, clip, ferrule, grease, hinge,
  indicator, iron, number, opaline, pinhead, scuff, side, slip, spot, stamp, table, tag, tone, vents, zinc,
} from '../precision.ts'

const center=.381
const silhouette:XY[]=[
  [-1.686,1.251],[-1.788,2.644],[-1.614,2.917],[-.256,2.917],
  [.119,2.642],[.356,1.699],[.218,1.342],[-.118,1.251],
]
const faceX=(s:number)=>center+.682*s

function cheek(a:Stock,s:number) {
  const {g,m,frost,dust}=a,b=side(s),x=faceX(s)
  const at=(z:number,y:number,h=0):V=>[x+s*h,y,z]
  const skin=(stock:Coating,points:XY[],h:number,d:number,r:number)=>
    stamp(a,stock,at(0,0,h),b,points.map(([z,y]):XY=>[-z*s,y]),d,r)
  // The gasket runs uninterrupted across the hinge and lock station.
  skin(gasket,[[-1.642,1.344],[-1.704,2.631],[-1.554,2.839],[-.532,2.839],
    [-.317,2.636],[-.221,1.664],[-.323,1.348]],.018,.039,.014)
  skin(m.panel,[[-1.611,1.375],[-1.659,2.643],[-1.533,2.804],[-.548,2.804],
    [-.348,2.612],[-.264,1.668],[-.368,1.394]],.039,.028,.012)
  const window:XY[]=[[-1.517,2.023],[-1.541,2.588],[-1.438,2.713],[-.633,2.713],
    [-.46,2.548],[-.41,2.082],[-.517,1.96],[-1.348,1.96]]
  skin(oil,window,.061,.034,.011)
  skin(m.glass,[[-1.483,2.056],[-1.506,2.579],[-1.407,2.675],[-.652,2.675],
    [-.495,2.539],[-.45,2.094],[-.537,2.004],[-1.333,2.004]],.066,.014,.007)
  // A sliding quarter-light and reveal drain.
  g.beam(grease,at(-1.227,1.979,.068),at(-1.257,2.684,.068),.027,.025)
  g.beam(m.trim,at(-1.227,1.985,.079),at(-1.256,2.686,.079),.011,.013)
  g.beam(carbide,at(-1.346,1.977,.063),at(-.519,1.977,.063),.012,.021)
  g.box(zinc,at(-1.308,2.137,.078),[.031,.088,.064],.005)
  // Raked forward blind-spot window.
  skin(grease,[[-.302,2.68],[.051,2.587],[.254,1.742],[.212,1.605],
    [-.123,1.605],[-.234,1.797]],.022,.038,.012)
  skin(m.glass,[[-.254,2.61],[.011,2.541],[.207,1.755],[.178,1.655],
    [-.083,1.655],[-.187,1.822]],.031,.017,.007)
  // The sill forms a foot rest. A scuff insert is sacrificial.
  skin(m.inlay,[[-1.545,1.421],[-1.548,1.747],[-1.402,1.861],[-.676,1.861],
    [-.379,1.697],[-.432,1.447]],.055,.031,.008)
  if (s>0) {
    stamp(a,m.frame,at(-.882,1.623,.074),b,clip(.767,.263,[.047,.021,.077,.048]),.034,.011)
    number(a,'C12',at(-.778,1.633,.074),b,.143)
    for(let j=0;j<3;j++) {
      const p=at(-1.04-j*.063,1.623,.076)
      stamp(a,j===0?m.accent:m.trim,p,b,[[-.046,-.079],[-.016,-.079],[.043,.079],[.013,.079]],.008,.001)
    }
    bezel(a,at(-.501,1.826,.064),b,.211,.087,.025,.044,.016,iron,gasket)
    g.beam(slip,at(-.552,1.827,.083),at(-.445,1.827,.083),.021,.024)
    for(const z of [-.545,-.451])g.pipe(zinc,at(z,1.829,.044),at(z,1.829,.092),.014,8)
    for (const y of [1.644,2.452])hinge(a,at(-1.621,y,.038),b,.229)
    tag(a,at(-1.288,1.785,.058),b,.192,'isolation')
    line(a,steel,[at(-.239,1.91,.002),at(-.239,1.91,.131),
      at(-.182,1.355,.131),at(-.182,1.355,-.018)],.018,.042)
    g.beam(gasket,at(-.22,1.731,.131),at(-.193,1.475,.131),.042,.042,.009)
  } else {
    vents(a,at(-1.034,1.612,.071),b,.746,.247,7,m.panel)
    tag(a,at(-.579,1.72,.057),b,.192,'pressure')
  }
  for(const y of [1.427,1.73])pinhead(a,at(-1.511,y,.052),b,.015)
  for(const z of [-1.427,-.66])pinhead(a,at(z,2.768,.038),b,.012)
  if (frost) {
    for(let i=0;i<3;i++)
      g.beam(m.trim,at(-1.177,2.103+i*.026,.067),at(-.515,2.103+i*.026,.067),.006,.007)
  }
  if (dust)g.box(m.trim,at(-1.002,2.794,.109),[.219,.039,1.103],.008)
  // Folding mirror with a separate beam projector and flexible boot.
  const mirror=at(.224,2.461,.314)
  line(a,iron,[at(.031,2.501,0),at(.041,2.535,.28),at(.224,2.539,.316),
    at(.224,2.343,.316)],.022,.051)
  g.box(m.frame,mirror,[.193,.317,.103],.039)
  bezel(a,add(mirror,[0,0,-.061]),aft,.164,.29,.029,.039,.019,gasket,m.glass)
  stamp(a,m.panel,add(mirror,[0,0,.059]),front,clip(.162,.274,.036),.026,.008)
  stamp(a,indicator,add(mirror,[0,-.073,.065]),front,clip(.115,.028,.009),.011,.003)
  ferrule(a,at(.038,2.51,.082),b[0],.022)
}

function windscreen(a: Stock) {
  const {g,m,frost}=a
  const c:V=[center,2.1705,.2375]
  const v=unit([0,.943,-.237]), b:Axes=[cross(X,v),X,v]
  const at=(u:number,t:number,d:number)=>spot(c,b,u,t,d)
  bezel(a,at(0,0,.028),b,1.299,.944,.097,.057,.042,m.inlay,m.glass)
  // The exposed squeegee and its yoke follow the rake of the windscreen.
  for (const s of signs) {
    const pivot=at(s*.351,-.419,.044)
    g.pipe(gasket,at(s*.351,-.419,.002),pivot,.035,10)
    bearing(a,pivot,b,.042,oil,12)
    const eye=at(s*.22,.026,.056)
    g.beam(iron,pivot,eye,.017,.012)
    g.beam(zinc,at(s*.333,-.399,.047),at(s*.215,.023,.043),.007,.006)
    g.beam(grease,at(s*.319,-.171,.028),at(s*.133,.226,.028),.029,.017)
    g.beam(iron,at(s*.301,-.138,.041),at(s*.146,.198,.041),.012,.026)
    g.pipe(slip,eye,at(s*.22,.026,.024),.014,8)
    if (frost)g.pipe(m.trim,at(s*.547,-.355,.01),at(s*.547,.349,.01),.004,6)
    for(const y of [-.284,.267])pinhead(a,at(s*.631,y,.028),b,.012)
  }
  // Raised brow, recessed headlamps, defrost manifold at the foot.
  const rake=unit([0,.275,-.375]), top:Axes=[cross(X,rake),X,rake]
  const p:V=[center,2.7795,-.0685]
  stamp(a,m.panel,spot(p,top,0,0,.036),top,clip(1.403,.432,.073),.074,.019)
  stamp(a,m.frame,spot(p,top,0,-.032,.058),top,clip(1.236,.201,.058),.041,.009)
  for(const s of signs) {
    bezel(a,spot(p,top,s*.418,-.027,.082),top,.318,.149,.035,.034,.02,iron,m.glass)
    for (let j=-2;j<=2;j++) {
      const q=spot(p,top,s*.418+j*.049,-.028,.079)
      g.turn(opaline,q,[[-.014,.019],[.006,.021],[.012,.011],[.012,0]],8,top)
    }
  }
  number(a,'R12',spot(p,top,0,-.018,.058),top,.114)
  const lip=unit([0,.357,.138]), lower:Axes=[cross(X,lip),X,lip]
  const toe:V=[center,1.52,.287]
  stamp(a,m.panel,spot(toe,lower,0,0,.032),lower,clip(1.282,.357,.038),.055,.011)
  vents(a,spot(toe,lower,0,.021,.049),lower,.752,.172,4,iron)
  for(const s of signs)tag(a,spot(toe,lower,s*.495,.016,.034),lower,.185,s<0?'pressure':'warning')
}

function cap(a:Stock) {
  const {g,m,dust,frost}=a
  const p:V=[center,2.928,-.921]
  const at=(u:number,v:number,d:number)=>spot(p,table,u,v,d)
  stamp(a,m.frame,p,table,clip(1.498,1.711,.146),.16,.023)
  stamp(a,tone(m.panel,ash,.231),at(0,.007,.049),table,clip(1.442,1.623,.128),.078,.018)
  stamp(a,m.inlay,at(.019,.03,.067),table,clip(1.151,1.349,.154),.033,.012)
  stamp(a,m.panel,at(.031,.016,.083),table,clip(1.084,1.272,.139),.028,.008)
  vents(a,at(-.078,.256,.097),table,.649,.438,8,scuff)
  if (dust) {
    // Solar shade on two offset rails, open above the condenser filter.
    for(const s of signs)g.box(zinc,at(s*.567,0,.116),[.061,.156,1.52],.015)
    for(let i=0;i<7;i++) {
      const q=at(0,-.653+i*.207,.181)
      stamp(a,tone(m.inlay,zinc,.244),q,table,clip(1.725,.169,.048),.028,.007)
    }
  } else if (frost) {
    g.loft(m.panel,[[-.611,.066,.673,.037],[0,.113,.784,.06,.071],[.613,.065,.666,.031]],
      at(0,-.031,.131))
    for(const s of signs)g.box(m.accent,at(s*.442,-.122,.249),[.034,.042,.908],.007)
  } else {
    for (const s of signs) {
      line(a,zinc,[at(s*.642,-.531,.016),at(s*.642,-.531,.15),at(s*.642,.531,.15),at(s*.642,.531,.013)],.017,.068)
      stamp(a,m.trim,at(s*.309,-.37,.092),table,clip(.044,.326,.012),.018,.006)
    }
  }
  const q=at(-.52,.599,.067)
  g.turn(iron,q,[[-.109,.09],[.031,.11],[.079,.071],[.18,.062],[.18,0]],16,upright)
  g.turn(indicator,q,[[.16,.054],[.181,.071],[.266,.069],[.297,.044],[.299,0]],16,upright)
  g.band(steel,q,.183,.198,.079,.047,0,12,upright)
  const mast=at(.631,.567,.048)
  g.turn(rubber,mast,[[-.026,.063],[.061,.058],[.114,.021],[.392,.006],[.392,0]],10,upright)
  for(let j=0;j<4;j++)g.band(m.frame,mast,.068+.014*j,.075+.014*j,.052-j*.008,.022,0,10,upright)
}

export function cabin(a:Stock) {
  const {g,m}=a
  stamp(a,iron,[faceX(1),0,0],side(1),silhouette.map(([z,y])=>[-z,y]),1.364,.032,m.trim,m.frame)
  if(!a.fine){
    for(const s of signs) {
      const p:V=[faceX(s)+s*.06,2.318,-.99]
      stamp(a,m.glass,p,side(s),clip(1.087,.711,.103),.078,.011)
      g.pipe(m.frame,[faceX(s),2.387,-.061],[faceX(s)+s*.273,2.628,-.071],.019,6)
      g.box(m.trim,[faceX(s)+s*.267,2.609,-.068],[.119,.272,.129])
    }
    const v=unit([0,.943,-.237])
    stamp(a,m.glass,[center,2.173,.261],[cross(X,v),X,v],clip(1.299,.944,.097),.064,.017)
    stamp(a,m.panel,[center,3.008,-.921],table,clip(1.498,1.711,.146),.211,.017)
    g.pipe(indicator,[-.139,2.997,-1.52],[-.139,3.286,-1.52],.074,8)
    g.pipe(rubber,[1.012,2.961,-1.488],[1.012,3.368,-1.488],.024,6,.009)
    return
  }
  for (const s of signs) cheek(a,s)
  windscreen(a)
  cap(a)
  // Rear inspection window and matched stop lamps mounted to the sloping back.
  const v=unit([0,1.393,-.102]), b:Axes=[cross(mul(X,-1),v),mul(X,-1),v]
  const c:V=[center,1.9475,-1.737]
  bezel(a,spot(c,b,0,.259,.042),b,1.15,.716,.137,.061,.051,m.inlay,m.glass)
  const p=spot(c,b,0,-.332,.039)
  stamp(a,m.panel,p,b,clip(1.193,.388,.046),.077,.011)
  for (const s of signs) {
    const q=spot(p,b,s*.404,.03,.021)
    bezel(a,q,b,.273,.122,.024,.044,.02,iron,brake)
    for(let j=-2;j<=2;j++) {
      const u=spot(q,b,.037*j,0,-.006)
      g.pipe(indicator,u,sub(u,mul(b[0],.018)),.011,8)
    }
  }
  tag(a,spot(p,b,0,.021,.001),b,.32,'isolation')
}
