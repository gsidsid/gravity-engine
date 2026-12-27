import { type V, type Shell, type Coating, Z, Y, X, add, sub, along } from '../../../vessel/geometry'
import { formedTube, metal, milled, press } from '../../../port/metalwork'
import { stamp } from '../../civic/joinery.ts'
import {
  alloy, bezier, carbon, forge, front, mercury, seal, shade, sides, socketHead, steel, strand, tau, vertical,
} from '../form.ts'
import { cast, slag } from '../mineral.ts'
import { scuff, weep, weld } from '../wear.ts'
import { axis, brass, pewter, spool, union } from './bowl.ts'

const led = metal.optic(0x9ecdc9)
const worn = metal.satin(0x6d6c62)
const boot = metal.elastic(0x1e2324)
const cord = metal.cord(0x292c2d)
const tower:V=[.286,0,-.243]
const left:V=[-.267,0,-.258]
const right:V=[.364,0,.171]

/** A replaceable service plate: gaskets, rotational latches, an etched
 * batch plate and a sheltered filter-life display. Seen from either side. */
function access(g:Shell,m:Coating,fine:boolean){
  const x=tower[0]
  const at:V=[x,.873,-.098]
  if(!fine){
    g.box(carbon,at,[.29,.803,.068],.024)
    g.box(m,add(at,[0,0,.029]),[.263,.769,.04],.017)
    g.box(mercury,[x,.807,-.043],[.166,.093,.026])
    g.box(led,[x,.812,-.027],[.082,.019,.014])
    return
  }
  milled(g,boot,at,.299,.824,.062,.035,.008,3)
  press(g,worn,[x,.873,-.068],[
    [-.02,.298,.797,.028],[.008,.291,.791,.027],[.014,.281,.787,.029],
    [.013,.264,.762,.024],[.004,.258,.759,.022,seal],
  ],5)
  milled(g,m,[x,.873,-.065],.255,.756,.025,.023,.004,5)
  for(const s of sides){
    for(const t of sides)socketHead(g,[x+.109*s,.873+.347*t,-.0525],Z,.0067,alloy)
    g.pipe(pewter,[x-.135,.853+.239*s,-.062],[x-.135,.955+.239*s,-.062],.016,14)
    for(const y of [.861,.943]){
      g.band(alloy,[x-.135,y+.239*s,-.062],-.005,.007,.017,.015,.001,14,axis)
    }
  }
  // The indicator lives in the millwork. Thin glass, screen, scale, and
  // legends each have a resolved step where a gloved hand touches them.
  const face:V=[x,.812,-.051]
  milled(g,carbon,face,.195,.113,.019,.012,.004,3)
  milled(g,mercury,add(face,[0,0,.009]),.18,.091,.006,.008,.001,3)
  stamp(g,'C12',[x-.043,.829,-.039],.024,led,X,Y,.001)
  for(let j=0;j<17;j++){
    const u=x+(j-8)*.0092
    g.box(j<12?led:pewter,[u,.79,-.0387],[.0064,j%4?.015:.021,.0015])
  }
  g.box(metal.optic(0xe2ba78),[x+.063,.828,-.0386],[.02,.006,.0017])
  // Vents are shielded by down-turned lips to keep the filter bay dry.
  milled(g,boot,[x,.645,-.053],.189,.132,.017,.018,.003,3)
  for(let j=0;j<7;j++){
    const y=.595+j*.016
    g.loft(steel,[[-.081,.004,.009,.003],[-.07,.006,.014,.004],[.07,.006,.014,.004],[.081,.004,.009,.003]],
      [x,y,-.041])
  }
  // Rear cover and quick-release ribs expose the difference between the
  // service side and the public face, down to the swept cable plugs.
  forge(g,pewter,[x,0,-.389],vertical,[
    [.439,.087,.025],[.477,.117,.03],[1.204,.11,.031],[1.24,.079,.021],
  ],22)
  g.box(seal,[x,.816,-.414],[.169,.505,.025],.012)
  for (let k=0;k<11;k++){
    const y=.597+k*.042
    g.beam(k%3===0?alloy:worn,[x-.069,y,-.429],[x+.069,y,-.429],.019,.014)
  }
  for (const s of sides){
    const p:V=[x+.067*s,1.145,-.421]
    g.pipe(steel,add(p,[0,0,.029]),add(p,[0,0,-.002]),.019,14)
    socketHead(g,add(p,[0,0,-.002]),[0,0,-1],.01)
  }
}

// Impact-rated paddle. A recessed pilot remains visible if the upper
// pad jams. Both isolators reach through the removable steel faceplate.
function request(g:Shell,fine:boolean){
  const n=fine?46:14,center:V=[tower[0],1.056,-.033]
  milled(g,boot,center,.213,.254,.067,.021,.005,fine?5:2)
  press(g,worn,center,[
    [.022,.21,.237,.018],[.044,.208,.236,.017],[.047,.201,.227,.014],
    [.047,.185,.208,.01],[.043,.176,.201,.01],[.029,.176,.192,.01],
  ],fine?5:1)
  milled(g,steel,add(center,[0,-.004,.042]),.166,.128,.031,.009,.005,fine?4:1)
  g.box(led,add(center,[-.038,.077,.036]),[.081,.006,.009])
  g.box(carbon,add(center,[0,-.086,.032]),[.147,.014,.005])
  if(fine){
    stamp(g,'I',add(center,[.061,.076,.0335]),.014,alloy,X,Y,.0007)
    for(let i=0;i<5;i++){
      const y=1.014+i*.013
      g.pipe(worn,[.243,y,.024],[.329,y,.024],.0027,8)
    }
    for(const s of sides){
      const x=.286+s*.067
      g.pipe(steel,[x,1.104,-.019],[x,1.104,.026],.008,14)
      socketHead(g,[x,1.104,.026],Z,.006,brass)
    }
    scuff(g,[.213,1.044,.0245],[.236,1.087,.0245],Z,.0027,39)
    scuff(g,[.34,1.025,.0245],[.355,1.082,.0245],Z,.003,23)
  }
  // Lever pivots below the thermal seal. The dog bowl is on a hold-to-run
  // circuit with a return spring and a low horizontal pad.
  const pivot:V=[.25,.358,-.102]
  g.pipe(steel,[.161,.358,-.102],[.332,.358,-.102],.032,n)
  g.beam(worn,pivot,[.202,.274,.023],.022,.046)
  g.pipe(brass,[.116,.274,.023],[.26,.274,.023],.025,n)
  if(!fine)return
  for(const s of sides){
    g.band(steel,[.187,.274,.023],s*.064-.003,s*.064+.003,.027,.024,.0009,22)
  }
  g.band(carbon,[.183,.358,-.102],-.024,.017,.041,0,.003,24)
  socketHead(g,[.159,.358,-.102],[-1,0,0],.013)
  for(let i=0;i<9;i++){
    const u=.133+i*.013
    g.band(boot,[u,.274,.023],-.003,.002,.026,.022,.001,16)
  }
  // Flush valve handle recessed into the rear frame, easy to reach from
  // the removable duct panel but difficult to catch from the walkway.
  formedTube(g,brass,[[.217,.489,-.389],[.217,.489,-.447],[.357,.489,-.447],[.357,.489,-.389]],
    .009,.026,10)
}

function branch(g:Shell,at:V,end:V,stock:Coating,fine:boolean){
  const length=Math.hypot(...sub(end,at))
  forge(g,stock,at,along(at,end),[
    [0,.041,.049],[.078*length,.054,.046],[.27*length,.038,.035],
    [.74*length,.023,.026],[.95*length,.036,.027],[length,.03,.023],
  ],fine?18:6)
}

export function frame(g:Shell,fine:boolean){
  const stock=spool,n=fine?36:12
  // Two independent supply and drain boots, plus the low-bowl trap.
  for(const [i,at] of [left,tower,right].entries()){
    const r=i===1?.185:i===2?.127:.173
    g.turn(boot,at,[[0,0],[0,r-.004],[.009,r],[.017,r-.006],[.017,0]],n,axis)
    g.turn(i===2?pewter:worn,at,[
      [.012,0],[.012,r-.008],[.021,r],[.029,r-.003],[.038,r-.017],[.041,r-.028],
      [.041,r-.041],[.06,r-.062],[.063,0],
    ],n,axis)
    if(fine)for(let j=0;j<6;j++){
      const a=tau*(j+.5)/6
      socketHead(g,add(at,[(r-.033)*Math.sin(a),.041,(r-.033)*Math.cos(a)]),Y,.008)
    }
  }
  forge(g,stock,tower,vertical,[
    [.042,.129,.105],[.071,.152,.122],[.143,.174,.138],[.35,.175,.151,0,0,3.3],
    [.558,.186,.152,0,0,4.6],[1.183,.184,.154,0,0,4.2],[1.291,.177,.143],
    [1.383,.104,.105],[1.392,.074,.079],
  ],n,(j,k)=>shade(stock,.945+.014*j+.018*Math.sin(.48*k+.53*j)))
  // Sump cover sits within the upstand. Keep the upstream half clear
  // of the dome so a wrench can sweep the two anchorage dogs.
  cast(g,slag,[.544,.685,-.081],front,.141,1.37,.33,fine,{ties:[1,7],batter:[.023,-.003]})
  g.loft(boot,[
    [1.268,.146,.188,.02],[1.292,.171,.206,.019],
    [1.318,.172,.206,.019],[1.363,.147,.173,.019],
  ],tower,axis)
  g.loft(metal.satin(0x545653),[
    [1.31,.175,.22,.012],[1.352,.178,.226,.016],
    [1.422,.151,.219,.018,.007,0],[1.432,.144,.211,.016,.007,0],
  ],tower,axis)
  g.box(carbon,[.287,1.434,-.228],[.214,.021,.167],.006)
  if(fine){
    for(let k=0;k<7;k++){
      const x=.209+k*.026
      g.beam(pewter,[x,1.443,-.29],[x+.01,1.442,-.169],.008,.013)
    }
    for(const s of sides)for(const t of sides)
      socketHead(g,[.286+.171*s,1.432,-.236+.106*t],Y,.0087)
    weld(g,[.121,1.341,-.0673],[.38,1.341,-.0673],Z,.0038,22)
    for(const s of sides){
      const x=.286+.109*s
      weep(g,[x,1.213,-.0525],[s*.001,-.145,0],Z,.014,50+s)
    }
    scuff(g,[.175,.706,-.0525],[.183,.777,-.0525],Z,.0032)
  }
  g.band(steel,right,.042,.161,.076,0,.012,n,axis)
  g.band(seal,right,.074,.121,.079,.071,.003,n,axis)
  forge(g,stock,left,vertical,[
    [.041,.106,.116],[.083,.139,.135],[.168,.117,.093],
    [.425,.078,.066],[.571,.092,.093],[.716,.11,.098],[.767,.086,.069],
  ],n)
  for (const s of sides){
    const p:V=[-.267+s*.072,.484,-.25]
    const q:V=[-.267+s*.106,.695,.149]
    branch(g,p,q,stock,fine)
    if(fine){
      const start=add(p,[s*.036,0,-.013]),stop=add(q,[s*.016,.012,-.023])
      strand(g,pewter,bezier(start,add(start,[0,.044,.071]),add(stop,[0,-.024,-.138]),stop,18),.006,7)
      g.pipe(steel,add(q,[0,-.04,0]),add(q,[0,.011,0]),.026,16)
      socketHead(g,add(q,[0,-.04,0]),[0,-1,0],.011)
    }
  }
  // A return from the gutter under the high bowl drives the waste line.
  formedTube(g,steel,[[left[0],.696,.116],[left[0],.554,.116],[left[0],.554,-.26]],
    .036,.068,fine?18:8)
  union(g,[left[0],.554,-.011],front,.036,fine)
  g.pipe(pewter,[left[0],.681,-.254],[.213,.681,-.254],.054,n)
  g.pipe(steel,[.361,.095,.155],[.361,.095,-.183],.042,n)
  g.pipe(worn,[left[0],.656,-.263],[left[0],.814,-.263],.066,n,.049)
  if(fine){
    const a:V=[.182,.178,-.308],b:V=[-.19,.204,-.296]
    strand(g,cord,bezier(a,[-.006,.063,-.312],[-.042,.079,-.288],b,26),.014,8)
    for(const p of [a,b])g.pipe(worn,add(p,[-.054,0,0]),add(p,[.047,0,0]),.022,14)
    union(g,[.361,.095,-.028],front,.042,true)
    for(const s of sides){
      const x=tower[0]+s*.184
      g.box(seal,[x,.813,-.242],[.013,.494,.098],.005)
      g.box(steel,[x+s*.007,.809,-.242],[.009,.458,.069],.004)
      for(const y of [.622,1.009])socketHead(g,[x+s*.0115,y,-.242],[s,0,0],.008)
    }
  }
  access(g,stock,fine)
  request(g,fine)
}
