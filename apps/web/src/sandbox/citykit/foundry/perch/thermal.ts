import { add, X, Y, Z, type Shell, type V } from '../../../vessel/geometry'
import { metal, milled, formedTube, press } from '../../../port/metalwork'
import { stamp } from '../../civic/joinery.ts'
import {
  alloy, carbon, forge, front, lateral, seal, shade, sides, socketHead,
  steel, vertical, type Die,
} from '../form.ts'
import { cast, basalt } from '../mineral.ts'
import { weep, weld, scuff } from '../wear.ts'
import { mould } from '../trim.ts'
import { middle } from './seat.ts'

const body = metal.ceramic(0x88928e)
const die = metal.enamel(0x273035)
const linen = metal.elastic(0x363a40)
const matte = metal.grit(0x828686)
const glint = metal.optic(0xb4774b)
const glass = metal.glass(0x3c575f)
const copper = metal.satin(0x917056)

/**
 * Heat bank on a cast snowshoe, with the center of the plinth set back
 * from the seat. Air is drawn through the rear baffle, passed around the
 * hot plates and vented under the knees. The battery pulls out to the left.
 */
export function furnace(g:Shell,fine:boolean){
  const n=fine?48:16,p:V=[middle,0,0]
  forge(g,seal,p,vertical,[
    [0,.354,.309,0,.011,6.66],[.017,.383,.325,0,.016,6.07],
    [.049,.371,.311,0,.029,6.22],[.052,.343,.287,0,.031,5.77],
  ],n)
  const sections:Die[]=[
    [.032,.353,.307,0,.027,6.96],[.051,.376,.314,0,.028,6.22],
    [.083,.371,.303,.001,.034,5.77],[.121,.327,.274,.002,.047,4.88],
    [.172,.308,.245,.013,.066,4.07],[.259,.308,.239,.023,.077,4.59],
    [.312,.314,.239,.032,.069,5.19],[.353,.337,.262,.04,.054,6.22],
    [.394,.309,.249,.034,.048,6.22],[.413,.272,.217,.029,.035,5.92],
  ]
  forge(g,body,p,vertical,sections,n,(i,j)=>shade(body,.912+.014*i+.032*Math.sin(7.14*j+i*.889)))
  const edge=mould(p,vertical,sections,n)
  edge.edging(g,die,[[.063,-.003],[.069,.004],[.081,.004],[.09,-.003]])
  edge.edging(g,carbon,[[.293,-.003],[.297,.003],[.313,.003],[.317,-.003]])
  // Replaceable ballast sill, heavier at the front corner where the
  // tow loop and lugs take side loads from the plough.
  cast(g,basalt,[middle,.082,.339],front,.697,.148,.249,fine,{ties:[3,1],batter:[.022,.065]})
  g.box(die,[middle,.159,.31],[.597,.027,.074],.004)
  if(fine){
    for(let j=0;j<4;j++){
      const x=middle-.268+j*.142
      scuff(g,[x,.156,.347],[x+.061,.16,.347],Z,.0022,57+j)
    }
    const lug:V=[.103,.091,.362]
    g.box(steel,lug,[.089,.073,.061],.011)
    g.band(carbon,lug,.025,.046,.032,0,.003,24,front)
    socketHead(g,[.103,.091,.408],Z,.016)
  }
  // A pair of shock rails turn up under the curved edge of the upholstery.
  for(const s of sides){
    const rail:V=[middle+s*.169,0,0]
    forge(g,die,rail,front,[
      [-.291,.041,.047,0,.407],[-.256,.065,.064,0,.414],
      [-.157,.062,.052,0,.381],[.176,.047,.047,0,.371],
      [.277,.041,.031,0,.376],[.309,.022,.02,0,.356],
    ],fine?22:8)
    if(fine){
      g.pipe(carbon,[rail[0],.078,.196],[rail[0],.078,.259],.025,18)
      socketHead(g,[rail[0],.078,.259],Z,.012)
      g.pipe(steel,[rail[0],.113,-.227],[rail[0],.113,-.319],.035,24)
      g.band(seal,[rail[0],.113,0],-.331,-.315,.027,0,.003,16,front)
      socketHead(g,[rail[0],.113,-.331],[0,0,-1],.011)
    }
  }
  // The back carrier is a single folded sheet. Skirting plates brace
  // it to the side shell rather than relying on the upholstery.
  for(const s of sides){
    const x=middle+s*.234
    g.loft(die,[
      [.328,.051,.089,.009,-.032*s,.228],[.451,.043,.071,.009,-.018*s,.267],
      [.632,.028,.039,.006,0,.275],[.923,.036,.041,.011,.039*s,.326],
      [1.117,.043,.041,.008,.021*s,.348],[1.145,.033,.034,.007,.012*s,.35],
    ],[x,0,0],vertical)
    if(fine){
      const q:V=[x+.02*s,1.034,-.361]
      milled(g,steel,q,.072,.12,.047,.009,.005,4)
      for(const h of [-.042,.042])socketHead(g,add(q,[0,h,-.0235]),[0,0,-1],.007)
      const shield:V=[x+s*.077,.987,-.301]
      g.loft(steel,[[-.043,.109,.062,.006],[-.016,.146,.067,.007],[.022,.149,.057,.009]],
        shield,[[s,0,0],Y,[0,0,s]])
      for(const t of sides)socketHead(g,add(shield,[s*.022,t*.124,0]),[s,0,0],.008)
    }
  }
  const rear:V=[middle,1.08,-.36]
  milled(g,die,rear,.55,.162,.067,.032,.011,fine?5:1)
  if(fine){
    const reverse:V=[0,0,-1]
    const tag:V=[middle,1.086,-.3935]
    stamp(g,'12',tag,.089,matte,[-1,0,0],Y,.0011)
    for(const s of sides){
      weep(g,[middle+.148*s,1.127,-.3935],[.002,-.069,0],reverse,.023,73+s)
      socketHead(g,[middle+.148*s,1.127,-.3935],reverse,.007)
    }
    weld(g,[middle-.16,1.02,-.3935],[middle-.053,1.021,-.3935],reverse,.0032)
  }
  // Air intake is a turned-back plate with a dark filter behind it.
  const vent:V=[middle+.016,.217,-.29]
  milled(g,die,vent,.453,.157,.104,.048,.014,fine?5:1)
  milled(g,carbon,add(vent,[0,0,-.045]),.409,.115,.035,.029,.008,fine?4:1)
  const steps=fine?24:8
  for(let i=0;i<steps;i++){
    const x=vent[0]+(i-(steps-1)/2)*.36/steps
    g.beam(i%5===0?matte:steel,[x,.18,-.357],[x-.015,.257,-.35],.014,fine?.006:.019)
  }
  // Concave return grille underneath the knee roll.
  const outlet:V=[middle+.012,.223,.15]
  milled(g,die,outlet,.372,.109,.087,.038,.009,fine?6:1)
  press(g,matte,add(outlet,[0,0,.039]),[
    [-.009,.346,.084,.036],[.006,.343,.082,.035],[.011,.334,.08,.034],
    [.012,.314,.063,.029],[.008,.312,.06,.027],[.001,.311,.058,.026,carbon],
  ],fine?6:1)
  for(let k=0;k<4;k++){
    const y=.204+k*.013
    g.pipe(k===1?glint:copper,[middle-.124,y,.196],[middle+.141,y,.196],.004,fine?10:5)
  }
  const drawer:V=[middle-.323,.201,-.047]
  forge(g,die,drawer,lateral,[
    [-.042,.076,.135],[-.035,.086,.148],[.009,.093,.152],[.091,.094,.17],
  ],n)
  forge(g,matte,drawer,lateral,[[-.048,.063,.117],[-.044,.069,.128],[-.029,.069,.128]],n)
  g.pipe(steel,add(drawer,[-.051,0,-.052]),add(drawer,[-.051,0,.064]),.012,fine?14:6)
  if(!fine)return
  for(let k=0;k<5;k++){
    const t=-.116+k*.053
    g.box(k===4?glint:alloy,add(outlet,[t,-.005,.045]),[.003,.061,.009],.001)
  }
  for(const s of sides)for(const t of sides){
    socketHead(g,add(vent,[s*.194,t*.05,-.052]),[0,0,-1],.007)
    socketHead(g,add(drawer,[-.048,s*.047,t*.08]),[-1,0,0],.0055)
  }
  for(let k=0;k<13;k++){
    const s=-.09+k*.015
    g.box(k<9?glint:linen,add(drawer,[-.048,.031,s]),[.003,.009,.007])
  }
}

// A single return extrusion forms the arm, with the warming plate
// clamped into a long ledge. Its outer underside carries the thermostat.
export function warmArm(g:Shell,fine:boolean){
  const m=fine?36:10,origin:V=[.379,0,0]
  const plenum:Die[]=[
    [.204,.042,.081,-.204,.091,2.4],[.285,.064,.119,-.135,.114,2.6],
    [.339,.077,.124,-.092,.145,4.88],[.443,.074,.114,-.06,.169,3.7],
    [.581,.069,.104,-.027,.147,6.07],[.639,.092,.121,-.004,.104,6.22],
    [.682,.108,.151,0,.055,5.92],[.707,.108,.176,0,.018,5.92],
  ]
  forge(g,body,origin,vertical,plenum,m)
  const arm=mould(origin,vertical,plenum,m)
  arm.edging(g,die,[[.386,-.008],[.394,.003],[.408,.003],[.414,-.004]])
  const pad:V=[.398,0,.111]
  forge(g,die,pad,vertical,[
    [.651,.087,.164,0,.096,5],[.672,.128,.248,0,.067,5],
    [.696,.139,.294,0,.056,5],[.713,.132,.284,0,.061,5],
  ],m)
  forge(g,linen,pad,vertical,[
    [.71,.126,.279,0,.062,5],[.719,.13,.282,0,.067,5],
    [.726,.124,.274,0,.068,5],[.729,.115,.267,0,.072,4.74],
  ],m)
  const fairing:V=[.44,.508,-.16]
  g.loft(die,[[-.066,.116,.074,.012],[-.019,.153,.097,.013],[.017,.145,.09,.016]],fairing,lateral)
  if(fine){
    for(let j=0;j<6;j++){
      const y=.453+.018*j
      g.beam(steel,[.456,y,-.226],[.459,y+.018,-.108],.008,.014)
    }
    for(const s of sides)for(const t of sides)
      socketHead(g,[.457,.508+t*.108,-.16+s*.067],X,.008)
    scuff(g,[.457,.583,-.225],[.457,.613,-.138],X,.004)
  }
  const control:V=[.397,.665,.303]
  milled(g,die,control,.182,.067,.072,.024,.006,fine?6:1)
  milled(g,glass,add(control,[0,0,.034]),.119,.04,.009,.012,.002,fine?5:1)
  g.band(steel,[.482,.665,0],.295,.338,.024,0,.003,fine?22:8,front)
  if(!fine)return
  g.band(black,[.482,.665,0],.33,.344,.022,0,.002,16,front)
  g.band(copper,[.482,.665,0],.342,.347,.019,0,.0006,26,front)
  g.box(linen,[.481,.672,.347],[.003,.018,.0017])
  for(let k=0;k<8;k++){
    g.box(k<4?glint:steel,[.391+k*.007,.665,.3415],[.004,.014,.0015])
  }
  stamp(g,'L2',[.363,.665,.3415],.018,body,X,Y,.001)
  formedTube(g,metal.cord(),[[.31,.409,-.178],[.277,.409,-.289],[.188,.345,-.343],[.085,.246,-.279]],
    .014,.03,12)
  for(const s of sides){
    const x=.398+.102*s
    g.pipe(matte,[x,.723,-.123],[x,.723,.266],.006,9)
    for(const z of [-.163,.268])socketHead(g,[x,.727,z],Y,.0047)
  }
}
const black=metal.elastic(0x25252a)
