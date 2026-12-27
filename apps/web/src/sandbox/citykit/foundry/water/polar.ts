// Winter service point. An overhung fill head and broad exchanger fin
// circulate recovered heat above and below an exposed, fast-draining tray.
// Serviceable entirely from the right and back, even when buried in drift.
import { X, Y, Z, add, type Shell, type V, type Coating } from '../../../vessel/geometry'
import { formedTube, metal, milled, press } from '../../../port/metalwork'
import { stamp } from '../../civic/joinery.ts'
import {
  alloy, carbon, forge, front, lateral, mercury, seal, shade, sides, skin,
  socketHead, steel, tau, vertical,
} from '../form.ts'
import { scuff, weep, weld } from '../wear.ts'
import { mould } from '../trim.ts'
import type { Die } from '../form.ts'
import { aerator, axis, pewter, union } from './bowl.ts'

const frost = metal.ceramic(0x959f9f)
const slate = metal.grit(0x3d484c)
const cobalt = metal.enamel(0x263139)
const titanium = metal.satin(0x9fabad)
const amber = metal.optic(0xb87445)
const fluorite = metal.optic(0x91adb8)
const wear = metal.grit(0x757677)
const vein = metal.cord(0x363e4b)
const upper: V=[-.267,.681,.092]
const lower: V=[.365,.13,.232]
const profile: [number,number][]=[
  [.002,.08],[.002,.59],[.007,.859],[.013,.903],[.021,.947],
  [.045,.983],[.087,1],[.111,1],[.122,.985],[.127,.956],
  [.127,.914],[.124,.9],[.117,.893],[.079,.885],[.055,.875],
  [.039,.851],[.028,.81],[.021,.706],[.015,.32],[.012,.08],[.002,.08],
]

// Return the lip over an open waste throat. Straight flanks reserve room
// for a full-length thermostat, while both front corners are easy to wipe.
function catchment(g:Shell,c:V,high:boolean,fine:boolean){
  const n=fine?56:16, w=high?.323:.226, d=high?.271:.191, h=high?1:.69
  const section=fine?profile:profile.filter((_,i)=>[0,2,5,7,9,11,14,16,18,19,20].includes(i))
  const at=(y:number,r:number,t:number):V=>{
    const x=Math.sin(t), z=Math.cos(t), a=(Math.abs(x)**6+Math.abs(z)**6)**(-1/6)
    return [c[0]+x*r*w*a,c[1]+y*h,c[2]+z*r*d*a]
  }
  const shell=(stock:Coating,p:[number,number][],oxide=false)=>{
    const rows=p.map(([y,r])=>Array.from({length:n},(_,i)=>at(y,r,tau*i/n)))
    skin(g,rows,oxide?(i,j)=>shade(stock,.935+.055*(p[i][1])+.041*Math.cos(j*.63+i*.227)):stock,true)
  }
  shell(titanium,section,true)
  shell(cobalt,[[.039,.959],[.042,.993],[.049,.999],[.066,1.008],[.069,.982]])
  shell(fluorite,[[.074,.989],[.077,1.008],[.081,1.009],[.082,.99]])
  const z=c[2],y=c[1]+.124*h
  const bars=high?(fine?17:9):(fine?9:5)
  for(let j=0;j<bars;j++){
    const u=(j-(bars-1)/2)/((bars-1)/2)*.79
    const v=d*(.925-.133*u**6)
    const x=c[0]+w*u
    const r=high?.009:.006
    if(fine){
      forge(g,j%4?steel:alloy,[x,y,z],front,[
        [-v,.004,r*.77],[-v*.945,.007,r],[-v*.68,.0055,r],
        [v*.69,.0055,r],[v*.94,.007,r],[v,.004,r*.8],
      ],10)
    }else g.box(steel,[x,y,z],[.019,2*r,2*v])
  }
  for(const s of sides)g.pipe(pewter,[c[0]-.911*w,y-.012,z+s*.59*d],
    [c[0]+.911*w,y-.012,z+s*.59*d],high?.009:.006,fine?14:6)
  // The valve closes automatically as the return cools.
  g.band(slate,c,-.014,.018,.065,0,.005,fine?30:10,axis)
  if(!fine)return
  g.band(alloy,c,.016,.023,.052,.032,.0025,30,axis)
  for(let i=-2;i<=2;i++){
    g.pipe(carbon,add(c,[i*.012,.019,-.032]),add(c,[i*.012,.019,.033]),.0035,7)
  }
  for(const s of sides){
    const x=c[0]+w*s*.66,p:V=[x,c[1]+.045*h,c[2]+.993*d]
    milled(g,cobalt,p,.114,.048*h,.02,.009,.003,4)
    for(const q of sides)socketHead(g,add(p,[.043*q,0,.01]),Z,.005)
    for(let j=-1;j<=1;j++){
      const x1=x+.017*j
      g.beam(steel,[x1-.004,p[1]-.008,p[2]+.01],[x1+.004,p[1]+.008,p[2]+.01],.004,.002)
    }
  }
}

function skirt(g:Shell,fine:boolean) {
  const n=fine?40:12,o:V=[0,0,0]
  // One continuous expansion shoe covers both buried pipes. Broad torqued
  // skirt and torsion webs carry an isolated left-side drain cantilever.
  forge(g,seal,o,vertical,[
    [0,.535,.146,0,.246,6],[.018,.546,.159,0,.246,6],[.048,.519,.142,0,.245,6],
  ],n)
  forge(g,slate,o,vertical,[
    [.032,.517,.149,-.004,.244,5],[.046,.532,.155,-.004,.244,5],
    [.085,.499,.148,-.004,.244,4],[.119,.434,.11,.016,.244,4],
  ],n)
  forge(g,cobalt,[.03,0,-.242],vertical,[
    [.074,.425,.126],[.139,.361,.122],[.208,.31,.103],
    [.34,.236,.09,.074],[.523,.226,.087,.06],[.633,.27,.081,.012],
    [.698,.281,.093,.013],
  ],n)
  // The undercut below the mouth gives a large rectangular toe opening.
  forge(g,slate,[-.267,.681,0],front,[
    [-.329,.084,.074,0,-.051],[-.207,.18,.083,0,-.052],
    [-.058,.217,.039,0,-.028],[.189,.178,.033,0,-.026],[.268,.131,.014,0,-.011],
  ],n)
  formedTube(g,pewter,[[-.267,.692,.092],[-.267,.551,.092],[-.267,.551,-.233],[-.267,.058,-.233]],.046,.074,fine?18:7)
  union(g,[-.267,.551,-.044],front,.046,fine)
  union(g,[-.267,.354,-.233],axis,.046,fine)
  // The low pan slides out of a cradle for cleaning.
  forge(g,slate,[.365,.096,0],front,[
    [-.202,.097,.051],[-.065,.117,.06],[.133,.195,.042],[.272,.167,.035],[.339,.12,.023,0,.014],
  ],n)
  g.band(cobalt,lower,-.13,-.003,.103,0,.012,n,axis)
  if(!fine)return
  // Quick release on the tray hinge and push-in cap for the condensate trap.
  const plug:V=[-.267,.63,-.30]
  g.band(steel,plug,-.06,.002,.063,0,.005,32,front)
  g.band(seal,plug,-.068,-.048,.05,0,.004,32,front)
  g.band(wear,plug,-.072,-.066,.034,0,.002,6,front)
  socketHead(g,add(plug,[0,0,-.072]),[0,0,-1],.013)
  for(let j=0;j<7;j++){
    const x=-.406+.132*j
    g.band(steel,[x,0,-.128],.043,.069,.017,0,.002,14,axis)
    socketHead(g,[x,.069,-.128],Y,.012,alloy)
  }
  const hatch:V=[.079,.305,-.327]
  milled(g,slate,hatch,.258,.176,.034,.025,.008,4)
  milled(g,pewter,add(hatch,[0,0,-.017]),.235,.154,.015,.016,.004,4)
  stamp(g,'C3',add(hatch,[.028,.028,-.0245]),.044,frost,[-1,0,0],Y,.001)
  for(let k=0;k<5;k++)g.box(cobalt,add(hatch,[k%2?.015:.035,-.006-k*.008,-.025]),[k%2?.106:.066,.003,.002])
  for(const s of sides)for(const q of sides)socketHead(g,add(hatch,[.097*s,.058*q,-.0245]),[0,0,-1],.007)
  const dark=metal.satin(0x4d5a62)
  for(const s of sides)for(let j=0;j<5;j++){
    const z=-.086+j*.073
    g.pipe(dark,[.365+s*.11,.094,z],[.365+s*.182,.127,z+.005],.006,9)
  }
  for(const s of sides){
    const x=-.267+s*.123
    g.beam(titanium,[x,.618,-.156],[x,.651,.18],.046,.017)
    for(const z of [-.069,.043,.155])
      socketHead(g,[x,.597+(z+.156)*.098,z],[0,-1,0],.008)
  }
  g.band(seal,lower,-.113,-.076,.109,.088,.004,34,axis)
}

function head(g:Shell,fine:boolean) {
  const n=fine?36:12
  // An inclined, rear-hinged heat pipe. The upper arm contains a pump and
  // regulator. The cold side hangs directly over the drip tray.
  const spine:V=[0,0,-.198]
  const duct:Die[]=[
    [.12,.122,.099,.261,.017,3],[.219,.132,.158,.312,.022,3],
    [.374,.139,.174,.363,.012,3],[.537,.139,.189,.391,-.032,3],
    [.692,.129,.172,.396,-.045,3],[.813,.111,.152,.381,-.052,3],
    [1.01,.106,.134,.299,-.094,2],[1.207,.112,.151,.167,-.132,2.7],
    [1.287,.096,.143,.098,-.15,3],
  ]
  forge(g,frost,spine,vertical,duct,n,(i,j)=>shade(frost,.928+.009*i+.022*Math.cos(.24*j)))
  if(fine){
    const tool=mould(spine,vertical,duct,n)
    for(const h of [.274,.739,1.019]){
      tool.edging(g,seal,[[h-.009,-.002],[h-.007,.0011],[h+.005,.0011],[h+.007,-.002]])
      tool.edging(g,titanium,[[h-.003,0],[h-.002,.0021],[h+.003,.0021],[h+.005,0]])
    }
  }
  // Open fins on the outside of the warm bend, integrated under a long
  // exposed seam. The short ribs do not obstruct the side filter release.
  const rail:V[]=[[.445,.346,-.253],[.523,.61,-.253],[.465,.87,-.183],[.23,1.211,-.103]]
  formedTube(g,cobalt,rail,.039,.11,fine?20:7)
  const p:V=[0,1.273,.049]
  forge(g,seal,p,lateral,[
    [-.376,.045,.101,0,.025],[-.292,.087,.157,-.003,.019],
    [-.156,.063,.154,-.012,.021],[.105,.07,.171,.005,-.065],
    [.207,.044,.105,.02,-.129],
  ],n)
  const cap:Die[]=[
    [-.462,.037,.093,.037,.048,5.4],[-.443,.066,.137,.047,.048,5.65],
    [-.391,.073,.159,.062,.039,5.4],[-.303,.093,.17,.064,.017,5.8],
    [-.189,.111,.168,.065,-.019,5.5],[-.069,.118,.175,.055,-.063,4.7],
    [.066,.104,.164,.052,-.101],[.179,.09,.138,.052,-.143],
    [.241,.061,.111,.056,-.168],[.266,.028,.06,.06,-.167],
  ]
  forge(g,frost,p,lateral,cap,n,(i,j)=>shade(frost,.958+.028*Math.cos(i*.38)+.018*Math.sin(j*.41+.11*i)))
  if(fine){
    const tool=mould(p,lateral,cap,n)
    const offset=(k:number)=>.018*Math.sin(tau*k/n)
    for(const x of [-.355,-.076,.141]){
      tool.edging(g,cobalt,[[x-.007,-.004],[x-.005,.0017],[x+.004,.0017],[x+.007,-.004]],0,n,offset)
      tool.edging(g,titanium,[[x-.003,.0005],[x-.002,.0024],[x+.001,.0024],[x+.002,.0005]],0,n,offset)
    }
    // Curved top cover held by a piano hinge. Every other knuckle
    // engages the lid. The alternating finish follows the actual part.
    const hinge=tool.locate(-.302,-2,.001),q=tool.locate(-.096,-2,.001)
    g.pipe(steel,hinge,q,.0054,12)
    for(let j=0;j<7;j++){
      const x=-.302+j*.029
      const u=tool.locate(x,-2,.0004),v=tool.locate(x+.025,-2,.0004)
      g.pipe(j%2?pewter:titanium,u,v,.0085,12)
    }
    for(let j=0;j<9;j++){
      const x=-.299+j*.022
      const h=x+.008
      tool.edging(g,j===5?amber:wear,[[x,-.004],[x+.001,.0012],[h,.0012],[h+.001,-.004]],1,3)
    }
  }
  const outlet:V=[-.267,1.146,.092]
  g.band(cobalt,outlet,.04,.119,.072,0,.012,n,axis)
  g.band(amber,outlet,.047,.062,.074,.051,.002,n,axis)
  aerator(g,outlet,.043,fine)
  forge(g,mercury,[-.281,1.32,0],front,[
    [.189,.132,.037],[.219,.142,.039],[.229,.127,.03],
  ],n)
  g.band(fluorite,[-.281,1.32,0],.223,.234,.016,.011,.001,n,front)
  // Fixed spout protected by the broad cold-water return.
  const bib:V=[.365,.301,.232]
  forge(g,cobalt,[.365,.367,0],front,[
    [-.196,.037,.066],[-.126,.081,.072],[.166,.066,.047],[.251,.059,.046],[.29,.029,.026],
  ],n)
  aerator(g,bib,.028,fine)
  g.band(amber,[.365,.366,0],.209,.216,.054,.038,.002,n,front)
  if(!fine)return
  for(let j=0;j<2;j++){
    const rise=j*.038
    formedTube(g,j?vein:wear,[[-.372,1.349+rise,.207],[-.125,1.359+rise,.163],
      [.045,1.354+rise,.103],[.17,1.305+rise,.034],[.299,1.074+rise,.019]],
      .0046,.06,8)
  }
  // Replaceable return-air cartridge with an angled underslung grille.
  milled(g,cobalt,[-.241,1.286,-.154],.256,.078,.083,.026,.008,4)
  milled(g,slate,[-.241,1.282,-.194],.229,.056,.014,.012,.003,3)
  for(let j=0;j<15;j++){
    const x=-.338+j*.014
    g.beam(steel,[x,1.267,-.199],[x-.006,1.304,-.207],.011,.007)
  }
  g.band(alloy,[-.281,1.32,0],.224,.237,.023,.015,.001,28,front)
  g.band(mercury,[-.281,1.32,0],.217,.232,.01,0,.001,18,front)
  for(const s of sides){
    socketHead(g,[-.281+s*.108,1.32,.229],Z,.006)
    for(let j=0;j<4;j++){
      const x=-.281+s*(.041+j*.012)
      milled(g,amber,[x,1.32,.229],.004,.021,.002,.0014,.0006,2)
    }
  }
  for(let j=0;j<14;j++){
    const y=.417+j*.031
    const x=.531-.081*((y-.603)/.288)**2
    const z=-.228+.25*(y-.417)
    forge(g,j===1?amber:alloy,[x,y,z],front,[
      [-.082,.013,.006,-.011],[-.037,.018,.009,.012],[.063,.017,.009,.009],[.147,.011,.004,-.031],
    ],10)
  }
}

// Vertical rocker under the apex of the warm bend. The high and low
// circuits have independent knurled edges for operation with mittens.
function controls(g:Shell,fine:boolean) {
  const center:V=[.291,.786,0]
  const n=fine?28:10
  press(g,slate,center,[
    [-.157,.218,.458,.082],[.034,.249,.552,.102],[.054,.233,.526,.098],
    [.059,.212,.504,.095,steel],[.064,.201,.487,.088,cobalt],
  ],fine?8:2,true)
  milled(g,mercury,add(center,[0,.118,.064]),.144,.168,.015,.028,.003,fine?6:1)
  // Two push paddles share a pinned central axle.
  for(const s of sides){
    const at:V=add(center,[0,-.076+s*.065,.069])
    forge(g,s===1?frost:pewter,at,vertical,[
      [-.058,.052,.014,0,.011],[-.046,.064,.019,0,.006],
      [.038,.064,.021,0,-.009],[.057,.052,.015,0,-.018],
    ],n)
    g.pipe(steel,add(at,[-.071,0,-.001]),add(at,[.071,0,-.001]),.011,n)
    if(fine)for(let j=-2;j<=2;j++){
      const h=j*.013
      g.pipe(s===1?wear:frost,add(at,[-.037,h,.022+.20*h]),add(at,[.037,h,.022+.20*h]),.0022,7)
    }
  }
  if(!fine){
    g.box(amber,add(center,[0,.118,.072]),[.074,.014,.005])
    return
  }
  stamp(g,'B13',add(center,[0,.151,.0715]),.034,fluorite,X,Y,.0009)
  for(let j=0;j<12;j++){
    const y=.856+j*.006
    const x=.251+.0018*j
    g.box(j>8?steel:amber,[x+.027,y,.0717],[.054+.0036*j,.0021,.0009])
  }
  for(const s of sides)for(const t of sides)
    socketHead(g,add(center,[s*.081,t*.167,.064]),Z,.006)
  // Rear exchanger service panel. Hinge pin, two dog clamps and recessed
  // metering plug all sit inside the back-clearance envelope.
  const c:V=[.292,.458,-.328]
  milled(g,slate,c,.302,.448,.099,.047,.011,5)
  milled(g,cobalt,add(c,[0,0,-.046]),.264,.411,.026,.032,.004,5)
  for(let j=0;j<12;j++){
    const y=.328+j*.021
    g.box(steel,[.287,y,-.39],[.144,.011,.012],.004)
  }
  for(const s of sides){
    const y=.455+s*.136
    g.pipe(pewter,[.153,y-.037,-.379],[.153,y+.037,-.379],.014,14)
    socketHead(g,[.4,y,-.387],[0,0,-1],.013)
  }
  formedTube(g,vein,[[.203,.38,-.287],[.203,.234,-.417],[-.23,.239,-.417],[-.298,.239,-.228]],.014,.044,12)
}

export function polar(g:Shell,fine:boolean){
  skirt(g,fine)
  catchment(g,upper,true,fine)
  catchment(g,lower,false,fine)
  head(g,fine)
  armor(g,fine)
  controls(g,fine)
}

// A separate steel jaw takes shovel impacts so that the exchanger does
// not have to. The return plate is cut back to leave the grille open.
function armor(g:Shell,fine:boolean){
  const zinc=metal.satin(0x52595a)
  const dark=metal.enamel(0x343d42)
  const vent:V=[-.202,1.245,-.092]
  g.loft(dark,[
    [-.241,.049,.047,.009,.022,.097],[-.213,.073,.118,.017,.023,.068],
    [.058,.061,.113,.01,.002,.012],[.176,.06,.127,.012,.011,-.015],[.283,.038,.077,.008,.018,-.051],
  ],vent,lateral)
  const corner:V=[-.454,1.328,.096]
  g.loft(zinc,[[-.025,.081,.162,.007],[-.012,.095,.163,.011],[.029,.094,.162,.011]],corner,lateral)
  g.loft(dark,[
    [.154,.12,.083,.011,.34,.018],[.27,.148,.1,.011,.392,.033],
    [.423,.132,.089,.011,.43,.041],[.486,.084,.071,.011,.445,.02],
  ],[0,0,-.247],vertical)
  g.loft(zinc,[
    [-.17,.087,.12,.017],[-.078,.104,.196,.012],
    [-.041,.109,.221,.012],[.053,.136,.195,.009],[.074,.129,.188,.008],
  ],[.287,.739,-.033],front)
  // Deep rebate on the temperature sensor. A repaired cover has a
  // single dog; the original was fixed with four countersunk screws.
  const grip:V=[.466,.347,-.273]
  g.loft(dark,[[.07,.069,.091,.009],[.092,.091,.096,.011],[.106,.091,.096,.011]],grip,lateral)
  if(!fine)return
  const left:V=[-1,0,0]
  for(const s of sides)for(const t of sides)
    socketHead(g,add(corner,[-.025,s*.057,t*.129]),left,.009)
  g.box(slate,add(corner,[-.029,.003,0]),[.014,.083,.206],.004)
  stamp(g,'R2C',add(corner,[-.036,.004,0]),.054,matteLetter,Z,Y,.0012)
  weld(g,add(corner,[-.025,-.056,-.078]),add(corner,[-.025,-.057,.087]),left,.0032)
  for(let i=0;i<7;i++){
    const y=1.27+i*.013
    scuff(g,[-.467,y,.259],[-.432,y+.004,.259],Z,.0022,13+i)
  }
  for(const s of sides)for(const t of sides)
    socketHead(g,add(grip,[.106,s*.071,t*.064]),X,.0087)
  const joint:V=add(grip,[.106,.028,0])
  g.band(cobalt,joint,-.004,.015,.044,0,.003,24,lateral)
  g.band(steel,joint,.012,.036,.029,0,.004,6,lateral)
  socketHead(g,add(joint,[.036,0,0]),X,.018)
  weep(g,joint,[0,-.094,-.009],X,.038,27)
  for(let i=0;i<3;i++){
    scuff(g,[.572,.319,-.346+i*.008],[.572,.278,-.307+i*.008],X,.0031,57+i)
  }
}
const matteLetter=metal.grit(0xb3b3aa)
