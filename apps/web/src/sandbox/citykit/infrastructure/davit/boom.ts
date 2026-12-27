import { type V, type Axes, X, Y, add, sub, mul, along } from '../../../vessel/geometry.ts'
import { type Stock, signs, steel, gasket } from '../stock.ts'
import {
  type XY, bearing, bezel, bolt, braid, bronzePatina, carbide, chevrons, clip, cubic,
  ferrule, flange, grease, indicator, iron, number, opaline, pinhead, scuff, side,
  slip, spot, stamp, tag, zinc,
} from '../precision.ts'
import { at, axle, crown, dir, normal, reach } from './drive.ts'

/** Plug-welded chords, trunnion cheeks and an open lattice between the
 * pressure cylinders. The triangular holes pass all the way through. */
function girder(a:Stock,s:number){
  const {g,m}=a,b:Axes=[mul(X,s),mul(dir,-s),normal],x=s*.299
  const p=(u:number,v:number,h=0)=>at(x+s*h,u,v)
  const local=(shape:XY[]):XY[]=>shape.map(([t,h])=>[-s*t,h])
  // The upper chord takes the stay ties, the deeper lower chord meets the ram.
  stamp(a,m.panel,p(0,0,.014),b,local([[-.124,-.14],[.129,-.223],[.349,-.188],
    [.617,.113],[.488,.173],[-.102,.207],[-.204,.075]]),.151,.014,scuff)
  stamp(a,m.panel,p(0,0),b,local([[.173,.087],[2.317,.089],[2.317,.211],[.169,.212]]),.164,.012)
  stamp(a,m.inlay,p(0,0),b,local([[.104,-.228],[1.384,-.323],[2.317,-.274],
    [2.317,-.139],[.254,-.094]]),.155,.012,zinc)
  // An inspection slit opens between every two web bars. The web lives
  // inside the chords, so no flush skins overlap at the weld toes.
  const stations: XY[]=[
    [.302,-.168],[.623,.156],[.911,-.22],[1.204,.155],[1.502,-.227],[1.768,.161],
  ]
  for(let j=0;j<stations.length-1;j++){
    const d=j%2===0?-.063:-.078
    const v=p(...stations[j],d), w=p(...stations[j+1],d)
    g.beam(j%2===0?m.trim:m.panel,v,w,.083,.08,.009)
    bolt(a,p(...stations[j],-.001),b,.023)
  }
  if (s>0)for(const u of [.621,1.203,1.767,2.135])g.box(iron,at(0,u,.116),[.442,.092,.089],.008,[X,normal,dir])
  // The forged foot wraps around both ends of the through pin.
  stamp(a,m.panel,p(0,0,.012),b,local([[1.459,-.221],[1.696,-.342],[2.156,-.242],
    [2.28,-.061],[2.292,.172],[1.813,.185],[1.589,.019]]),.154,.016)
  stamp(a,iron,p(1.936,.014,.024),b,clip(.462,.208,.057),.021,.007)
  number(a,'LIFT',p(1.936,.02,.024),b,.105)
  g.beam(m.trim,p(.108,.208,-.08),p(2.304,.204,-.08),.028,.098)
  g.beam(slip,p(1.041,-.295,-.055),p(2.289,-.274,-.055),.023,.036)
  // Nested rail slides with capture pads, joint covers and a secondary
  // retention pawl. The chromed length corresponds to the exposed stroke.
  const axis:Axes=[dir,mul(X,s),mul(normal,s)]
  g.loft(m.inlay,[[1.958,.083,.142,.026],[2.388,.088,.163,.024],
    [3.379,.078,.132,.017],[reach-.113,.056,.124,.017]],at(s*.203,0,0),axis)
  g.beam(slip,p(2.371,.121,-.099),p(3.861,.102,-.099),.039,.108)
  g.beam(carbide,p(2.356,-.131,-.096),p(3.807,-.114,-.096),.041,.094)
  stamp(a,m.panel,p(2.337,0,.023),b,clip(.267,.471,.057),.218,.018,zinc)
  for(const j of signs)for(const k of signs)bolt(a,p(2.337+j*.079,k*.155,.023),b,.021)
  chevrons(a,p(2.337,0,.029),b,.192,.116,3,m.accent)
  stamp(a,steel,p(2.981,-.012,-.003),b,clip(.894,.123,.031),.052,.007)
  stamp(a,m.frame,p(2.983,-.012,.008),b,clip(.741,.093,.014),.014,.004)
  for(let j=0;j<9;j++){
    const q=p(2.679+j*.074,-.014,.016)
    g.turn(grease,q,[[-.009,.024],[.003,.02],[.004,0]],10,b)
  }
  stamp(a,zinc,p(3.678,0,-.009),b,clip(.26,.104,.026),.063,.008)
  tag(a,p(3.678,0,-.008),b,.211,'lift')
  // Outer saddle, with a bore sized for the return sheave.
  const tip=reach
  stamp(a,m.panel,p(0,0,-.037),b,local([[tip-.327,-.103],[tip-.116,-.191],[tip+.066,-.145],
    [tip+.133,-.056],[tip+.101,.103],[tip-.074,.164],[tip-.277,.119]]),.155,.016,m.trim)
  for(const u of [tip-.195,tip+.011])pinhead(a,p(u,-.11,-.037),b,.024)
  g.beam(m.frame,p(3.368,.111,-.087),p(3.594,.167,-.054),.112,.13,.018)
  // Twin-position limit switch with a sleeved loom following the lower chord.
  const switchBox=p(2.073,-.176,.038)
  stamp(a,iron,switchBox,b,clip(.207,.127,.031),.077,.009)
  g.pipe(indicator,spot(switchBox,b,.047,0,-.011),spot(switchBox,b,.047,0,.015),.022,8)
  for (const j of signs) {
    const start=p(.289,-.106+j*.029,.012), end=p(2.012,-.177+j*.02,.017)
    braid(a,cubic(start,p(.923,-.236+j*.047,.013),p(1.323,-.227+j*.02,.011),end),.012,j<0?gasket:zinc)
    ferrule(a,end,dir,.014)
  }
  for(const u of [.416,.951,1.554]) {
    const v=u<.6?-.134:-.191
    stamp(a,m.trim,p(u,v,.031),b,clip(.047,.124,.01),.053,.006)
    pinhead(a,p(u,v-.038,.031),b,.009)
  }
}

function jack(a:Stock,s:number){
  const {g,m,frost,dust}=a,b=side(s)
  const tail:V=[.418*s,1.536,-.576], head=at(.414*s,1.724,-.198)
  const axis=along(tail,head),d=Math.hypot(...sub(head,tail)),atRod=(u:number)=>spot(tail,axis,0,0,u*d)
  g.turn(m.panel,tail,[[.01,.054],[.094,.088],[.146,.112],[d*.538,.112],[d*.64,.097],[d*.64,.056]],20,axis)
  g.pipe(slip,atRod(.551),head,.061,16)
  g.turn(zinc,tail,[[d*.541,.098],[d*.555,.13],[d*.587,.13],[d*.599,.124],[d*.643,.124],
    [d*.672,.101],[d*.672,.069],[d*.64,.056]],18,axis)
  g.band(grease,tail,d*.659,d*.689,.083,.054,.004,16,axis)
  g.band(m.accent,tail,d*.573,d*.611,.137,.118,.005,18,axis)
  for(const u of [.178,.487]){
    g.band(iron,tail,d*u-.032,d*u+.032,.128,.1,.006,18,axis)
    g.pipe(scuff,atRod(u),add(atRod(u),[s*.153,0,0]),.038,10)
    g.pipe(steel,add(atRod(u),[s*.148,0,0]),add(atRod(u),[s*.17,0,0]),.032,6)
  }
  for(const v of [head,tail]){
    g.band(m.inlay,v,-.09,.092,.103,0,.014,18,b)
    bearing(a,spot(v,b,0,0,.089),b,.077,slip,16)
  }
  if (dust) {
    const rings:[number,number][]=[]
    for (let i=0;i<20;i++)rings.push([d*(.677+.235*i/19),i%2?.091:.069])
    g.turn(gasket,tail,rings,14,axis)
  } else if(frost) {
    g.turn(m.inlay,tail,[[d*.214,.1],[d*.226,.139],[d*.41,.14],[d*.459,.111]],16,axis)
    g.band(m.trim,tail,.288*d,.337*d,.151,.124,0,16,axis)
  } else {
    const p=add(atRod(.318),[.118*s,0,0])
    stamp(a,m.frame,p,[b[0],mul(axis[0],-s),axis[1]],clip(.269,.108,.021),.041,.008)
    tag(a,add(p,[s*.001,0,0]),[b[0],mul(axis[0],-s),axis[1]],.203,'pressure')
  }
  // Each hose has its own swivel, with enough free length for elevation.
  for (const j of signs) {
    const start=add(atRod(j<0?.178:.487),[s*.157,0,0]),z=-.79+j*.111
    const end:V=[s*.601,1.716,z]
    const route=cubic(start,[.771*s,start[1],start[2]+j*.131],[.773*s,1.984,z],end,18)
    braid(a,route,j===1?.021:.017,j===1?gasket:iron)
    ferrule(a,start,b[0],.023)
    g.pipe(zinc,[s*.601,1.589,z],add(end,[0,.032,0]),.037,10)
    ferrule(a,end,Y,.023,j<0?bronzePatina:steel)
  }
}

function crownStay(a:Stock,s:number) {
  const {g,m,frost,dust}=a,b=side(s)
  const root:V=[s*.506,1.767,-2.364], top:V=[s*.418,2.981,-1.181]
  const anchor=at(s*.272,3.535,.147)
  if (!frost)g.beam(m.inlay,root,top,.122,.129,.013)
  g.beam(m.panel,[s*.48,1.565,-.818],top,.127,.099,.013)
  g.pipe(slip,anchor,top,.022,10)
  for(const [from,to] of [[anchor,top],[top,anchor]]){
    const q=along(from,to)
    g.turn(zinc,from,[[.017,.014],[.071,.052],[.168,.053],[.207,.033],[.241,.032],[.268,.021]],12,q)
    g.band(m.accent,from,.142,.174,.057,.047,0,10,q)
  }
  g.band(iron,anchor,-.073,.069,.077,0,.009,12,b)
  g.band(m.frame,top,-.079,.091,.092,0,.009,14,b)
  bearing(a,spot(top,b,0,0,.089),b,.066,scuff)
  if(frost) {
    g.beam(m.panel,root,top,.195,.169,.018)
    g.pipe(m.accent,add(root,[s*.092,0,0]),add(top,[s*.081,0,0]),.018,8)
  } else if(dust) {
    g.pipe(m.trim,add(top,[.037*s,0,0]),[.557*s,1.665,-1.426],.047,8)
  } else {
    g.pipe(steel,add(top,[.041*s,0,0]),[.643*s,1.626,-1.755],.023,8)
  }
}

export function boom(a:Stock) {
  const {g,m}=a
  for(const s of signs) {
    if(!a.frost)girder(a,s)
    jack(a,s)
    if(!a.frost&&!a.dust)crownStay(a,s)
  }
  for(const [p,w,r] of [[axle,.427,.123],[at(0,1.724,-.198),.485,.076],[crown,.263,.08]] as [V,number,number][]) {
    g.pipe(steel,add(p,[-w,0,0]),add(p,[w,0,0]),r,16)
    for (const s of signs) {
      const q=add(p,[s*w,0,0]),b=side(s)
      flange(a,q,b,1.416*r,m.inlay)
      bearing(a,q,b,1.051*r,scuff)
    }
  }
  if(!a.frost&&!a.dust)g.pipe(iron,[-.433,2.982,-1.181],[.433,2.982,-1.181],.061,10)
  const head=at(0,reach-.221,-.134)
  g.box(m.frame,head,[.463,.136,.152],.012,[X,normal,dir])
  const b:Axes=[mul(normal,-1),X,dir]
  bezel(a,add(head,mul(normal,-.072)),b,.321,.112,.023,.033,.015,iron,m.glass)
  for(let j=-2;j<=2;j++) {
    const p=spot(head,b,.056*j,0,.069)
    g.pipe(opaline,sub(p,mul(b[0],.029)),add(p,mul(b[0],.013)),.021,10)
  }
}
