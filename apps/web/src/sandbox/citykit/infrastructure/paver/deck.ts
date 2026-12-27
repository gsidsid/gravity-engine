/** Bolted belly and engine raft. The narrow side is the boarding side,
 * the outboard service cassette balances the cabin and its access stair. */
import { type V, Y, X, add } from '../../../vessel/geometry.ts'
import { type Stock, front, gasket, line, signs, oil, steel, upright } from '../stock.ts'
import {
  aft, bearing, bezel, bolt, braid, bronzePatina, carbide, chevrons, clip, cubic,
  ferrule, grease, hinge, indicator, iron, number, pinhead, scuff, side, slip,
  spot, stamp, table, tag, vents, zinc,
} from '../precision.ts'

function boarding(a:Stock) {
  const {g,m}=a,b=side(1)
  // A bolt-in, three-rung ladder sits outside the chain envelope. Offset
  // perforated tread pads register on its inner stringers.
  for(const z of [-1.299,-.687]){
    const p:V=[1.537,.721,z]
    g.beam(iron,[1.613,.228,z],[1.452,1.219,z],.063,.074,.009)
    g.beam(m.trim,[1.319,.981,z],[1.441,.558,z],.047,.064)
    g.box(m.inlay,[1.525,.559,z],[.218,.073,.074],.013)
    for(const y of [-.327,0,.327])
      pinhead(a,[p[0]-.163*y+.026,p[1]+y,p[2]],b,.021)
  }
  for(let j=0;j<3;j++){
    const x=1.549-j*.044,y=.357+j*.306,z=-.996
    const center:V=[x,y,z]
    g.box(m.frame,center,[.258,.052,.624],.014)
    for(let k=0;k<9;k++)
      g.box(scuff,[x,y+.024,z+(k-4)*.064],[.237,.028,.03],.005)
    g.box(m.accent,[x+.121,y+.016,z],[.024,.036,.581],.006)
    g.box(carbide,[x+.125,y+.039,z],[.021,.011,.383])
  }
  const landing:V=[1.285,1.265,-.984]
  stamp(a,m.tread,landing,table,clip(.479,1.437,.069),.053,.011)
  for(let j=0;j<16;j++)g.box(iron,[1.299,1.269,-1.594+.081*j],[.336,.026,.034],.007)
  // A gap in the guard is aligned with the openable cab door.
  for(const [z0,z1] of [[-1.619,-1.342],[-.552,.014]]) {
    line(a,slip,[[1.457,1.19,z0],[1.457,1.938,z0],[1.457,1.938,z1],[1.457,1.224,z1]],.024,.113)
    g.beam(iron,[1.457,1.532,z0],[1.457,1.532,z1],.041,.039)
    for(const z of [z0,z1]){
      g.pipe(m.inlay,[1.457,1.181,z],[1.457,1.397,z],.046,10,.036)
      g.band(m.accent,[1.457,1.749,z],-.086,.086,.029,.023,0,8,upright)
    }
  }
}

/** Rooftop dry filter. The capped pipe behind it is a drain, not a stack. */
function engine(a:Stock) {
  const {g,m,dust,frost}=a,b=side(-1)
  const q:V=[-.835,1.484,-.816]
  g.loft(m.frame,[[-.491,.371,.893,.12],[-.446,.442,.974,.124],[.423,.438,.968,.129],[.513,.361,.909,.103]],q)
  const e:V=[-1.336,1.508,-.837]
  stamp(a,m.panel,e,b,clip(1.873,.771,[.092,.077,.194,.086]),.123,.022)
  for(const [z,w] of [[-1.221,.893],[-.354,.681]]) {
    const c:V=[-1.354,1.489,z]
    stamp(a,m.seam,c,b,clip(w,.617,.062),.033,.006)
    stamp(a,z<-1?m.inlay:m.panel,spot(c,b,0,0,.014),b,clip(w-.041,.566,.04),.031,.008)
    if(z<-1) {
      vents(a,spot(c,b,-.017,.041,.028),b,.712,.293,8,scuff)
      tag(a,spot(c,b,-.121,-.189,.015),b,.26,'pressure')
      number(a,'B3',spot(c,b,.219,-.18,.014),b,.079)
    } else {
      bezel(a,spot(c,b,0,.079,.033),b,.48,.271,.034,.042,.019,iron,m.glass)
      for (let j=-1;j<=1;j++) {
        const p=spot(c,b,.137*j,.088,.038)
        g.band(zinc,p,-.023,.014,.055,.033,.006,12,b)
        g.pipe(j===1?indicator:m.signal,add(p,[.02,0,0]),p,.026,12)
      }
      stamp(a,oil,spot(c,b,.022,-.156,.028),b,clip(.252,.082,.018),.021,.003)
      g.box(m.trim,spot(c,b,.022,-.156,.038),[.031,.022,.212],.004)
    }
    for(const t of signs)hinge(a,spot(c,b,-w*.472,.163*t,.013),b,.156)
    for(const t of signs)bolt(a,spot(c,b,w*.391,.218*t,.014),b,.017,zinc)
  }
  stamp(a,m.panel,[-.866,1.97,-.807],table,clip(.934,1.883,.094),.135,.021)
  const c:V=[-.876,1.995,-.42]
  bezel(a,c,table,.773,.791,.079,.068,.043,iron,gasket)
  g.turn(m.inlay,c,[[-.039,.317],[.011,.331],[.033,.319],[.033,.273],[.006,.253],
    [-.011,.061],[.011,.051],[.011,0]],22,table)
  // Finned guard and centre twist lock.
  for(let j=-4;j<=4;j++){
    const v=j*.058
    const u=Math.sqrt(.297*.297-v*v)
    g.pipe(scuff,spot(c,table,-u,v,.037),spot(c,table,u,v,.037),.008,6)
  }
  bearing(a,spot(c,table,0,0,.046),table,.081,steel,14)
  const riser: V=[-.923,0,-1.352]
  g.turn(m.inlay,riser,[[1.934,.187],[2.019,.167],[2.083,.149],[2.414,.128],[2.471,.149],[2.496,0]],16,upright)
  for(const y of [2.056,2.373])g.band(zinc,riser,y-.031,y+.031,.174,.125,.003,14,upright)
  if(dust){
    // Paired inertial separators feed a duct at the clean end.
    for(const s of signs) {
      const r:V=[riser[0]+s*.203,0,riser[2]]
      g.turn(m.panel,r,[[2.021,0],[2.117,.095],[2.353,.151],[2.717,.151],[2.821,.098],[2.821,0]],16,upright)
      for(const y of [2.418,2.613])g.band(m.trim,r,y-.031,y+.031,.163,.129,0,14,upright)
      g.pipe(oil,[r[0],2.25,r[2]],[-.923,2.25,-1.352],.061,10)
    }
    g.pipe(iron,[-1.139,2.76,-1.352],[-.706,2.76,-1.352],.081,10)
  } else if(frost) {
    g.band(m.panel,riser,2.089,2.474,.186,.117,.021,18,upright)
    for(let i=0;i<5;i++)g.band(m.accent,riser,2.148+.051*i,2.176+.051*i,.197,.173,0,14,upright)
    line(a,iron,[[-.775,2.212,-1.352],[-.564,2.212,-1.352],[-.564,1.934,-1.352]],.041,.086)
  } else {
    g.turn(m.frame,riser,[[2.387,.104],[2.481,.217],[2.517,.218],[2.591,.111],[2.591,0]],18,upright)
    line(a,bronzePatina,[[-1.02,2.081,-1.352],[-1.217,2.081,-1.352],[-1.217,2.081,-1.029],[-1.217,1.914,-1.029]],.028,.082)
  }
  // Rear service ports run behind the screed's left supply rail.
  const panel: V=[-.841,1.471,-1.807]
  stamp(a,m.panel,panel,aft,clip(.853,.67,.107),.109,.014)
  for(const s of signs){
    const u=spot(panel,aft,.211*s,.03,.019)
    bearing(a,u,aft,.119,m.trim)
    const point:V=[u[0],1.157,-1.955]
    braid(a,cubic(u,[u[0],1.448,-2.085],[u[0],1.218,-1.983],point),.031)
    ferrule(a,u,[0,0,-1],.033)
    g.box(iron,point,[.127,.167,.219],.021)
    g.beam(zinc,[point[0],point[1],-1.677],point,.093,.079)
  }
}

export function chassis(a:Stock) {
  const {g,m}=a
  g.loft(iron,[[.326,.424,1.081,.167],[.561,.686,1.246,.181],[.99,.714,1.253,.149]],
    [0,0,-.749],[Y,X,[0,0,-1]])
  g.loft(m.inlay,[[.858,1.359,1.248,.116],[.941,1.441,1.354,.106],[1.223,1.449,1.354,.097],
    [1.28,1.367,1.295,.119]],[0,0,-.796],[Y,X,[0,0,-1]])
  if(!a.fine){
    for(const s of signs)g.box(m.frame,[s*1.413,1.071,-.735],[.154,.311,2.551])
    for(const z of [-1.299,-.687])
      g.beam(iron,[1.613,.228,z],[1.452,1.219,z],.063,.074)
    for(let j=0;j<3;j++)
      g.box(m.frame,[1.549-j*.044,.357+j*.306,-.996],[.258,.067,.624])
    for(const [z0,z1] of [[-1.619,-1.342],[-.552,.014]])
      line(a,slip,[[1.457,1.19,z0],[1.457,1.938,z0],[1.457,1.938,z1],[1.457,1.224,z1]],.024,.113)
    if(!a.frost&&!a.dust){
      g.loft(m.panel,[[-.503,.364,.911,.117],[-.439,.477,.972,.116],[.485,.467,.948,.132]],[-.835,1.49,-.816])
      g.box(m.frame,[-1.328,1.495,-.831],[.077,.644,1.814])
      g.band(m.inlay,[-.923,0,-1.352],1.891,2.454,.162,0,0,10,upright)
      g.band(iron,[-.923,0,-1.352],2.417,2.586,.212,0,0,10,upright)
    }
    return
  }
  for(const s of signs) {
    const p:V=[s*1.476,1.071,-.735], b=side(s)
    stamp(a,m.frame,p,b,clip(2.548,.312,.065),.114,.011)
    for(const z of [-1.574,-.742,.061]) {
      const q:V=[s*1.489,1.071,z]
      stamp(a,m.panel,q,b,clip(.761,.24,.039),.027,.008)
      for (const j of signs)bolt(a,spot(q,b,j*.344,0,0),b,.016)
      if (z<-.913)chevrons(a,spot(q,b,0,0,.004),b,.443,.091,6,m.accent)
      else if(z>0) {
        bezel(a,spot(q,b,.014,0,.012),b,.412,.115,.028,.022,.014,gasket,m.glass)
        for(let i=-2;i<=2;i++)g.pipe(indicator,spot(q,b,.07*i,0,-.003),spot(q,b,.07*i,0,.017),.022,8)
      }
      else for(let j=-1;j<=1;j++)stamp(a,grease,spot(q,b,0,.048*j,.002),b,clip(.41,.023,.007),.008,.001)
    }
    // Access to the inboard idler without removal of the entire guard.
    const toe:V=[s*1.185,1.058,.579]
    stamp(a,m.panel,toe,front,clip(.505,.257,.066),.16,.011)
    number(a,s<0?'L2':'R2',toe,front,.107)
    g.beam(carbide,[s*.673,.741,-1.644],[s*1.169,1.014,-1.789],.169,.235,.018)
  }
  boarding(a)
  if (!a.frost&&!a.dust)engine(a)
}
