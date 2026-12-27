/** Process pipe stock used by the roof, street crossings and pneumatic
 * delivery line. Axial join surfaces terminate on exact connection planes.
 * A return inside each bell leaves a dark bore when a segment ends. */
import { type V, type Axes, type Coating, add, mul, along, sub } from '../../../vessel/geometry.ts'
import { type Stock, across, front, signs, gasket, oil, steel } from '../stock.ts'
import {
  aft, bolt, braid, grease, iron,
  pinhead, scuff, side, slip, spot, table, tone, zinc,
} from '../precision.ts'
import { bitumen, carbon, weld } from '../aging.ts'

export function barrel(a:Stock,y:number,z:number,half:number,r:number,finish:Coating,opening=0) {
  const {g,fine,frost,dust}=a,n=fine?20:10
  const c:V=[0,y,z]
  // The section between the identical bell ends may take a removable
  // spool, valve or offset crossover. Pre-existing sockets stay coaxial.
  if(opening>0){
    for(const s of signs)g.band(finish,c,opening,half-.46*r,r,0,0,n,side(s))
  }else g.band(finish,c,-half+.46*r,half-.46*r,r,0,0,n,across)
  for(const s of signs) {
    const end:V=[s*half,y,z],b=side(s),coat=dust?iron:frost?zinc:scuff
    g.turn(coat,end,[
      [-1.421*r,.902*r],[-1.236*r,1.121*r],[-.418*r,1.111*r],[-.361*r,r*1.307],
      [-.123*r,1.307*r],[-.069*r,1.231*r],[-.069*r,1.035*r],[0,.985*r],
      [0,.81*r],[-.363*r,.789*r],[-.674*r,.811*r],
    ],n,b)
    g.band(grease,end,-.512*r,-.422*r,.818*r,0,0,n,b)
    if(!fine)continue
    g.band(gasket,end,-1.126*r,-1.026*r,1.141*r,1.07*r,.013*r,n,b)
    g.band(bitumen,end,-.247*r,-.124*r,.859*r,.765*r,.022*r,n,b)
    g.band(zinc,end,-.387*r,-.302*r,1.346*r,1.134*r,.021*r,n,b)
    for(let j=0;j<10;j++) {
      const t=Math.PI*j*.2+.201
      const p=spot(end,b,1.144*r*Math.cos(t),1.144*r*Math.sin(t),-.066*r)
      bolt(a,p,b,.083*r,j===3?carbon:scuff)
    }
  }
}

/** A two-jaw pipe saddle with the weight-bearing parts beneath the barrel.
 * The raised ears accept studs and the split line sits in a rubber liner. */
export function keeper(a:Stock,p:V,r:number,width:number,finish:Coating) {
  const {g,fine,m}=a,n=fine?20:10
  const h=width*.5
  g.band(gasket,p,-h-.018,h+.018,1.118*r,.917*r,.012,n,across)
  g.band(finish,p,-h,h,1.237*r,1.06*r,.012,n,across)
  for(const s of signs) {
    const q=add(p,[0,-.061*r,1.27*r*s])
    g.box(iron,q,[width*1.081,.359*r,.574*r],fine?.007:0)
    if(!fine)continue
    g.box(m.trim,add(q,[0,.153*r,0]),[width*1.116,.156*r,.586*r],.004)
    g.box(grease,add(q,[0,.017*r,0]),[width*1.142,.031*r,.61*r])
    for(const u of signs){
      const x=.341*width*u
      bolt(a,add(q,[x,.231*r,.064*r*s]),table,.106*r,weld)
      pinhead(a,add(q,[x,0,.289*r*s]),s===1?front:aft,.089*r)
    }
  }
  if(fine)g.band(tone(finish,oil,.5),p,-.106*width,.107*width,1.251*r,1.19*r,.004,n,across)
}

/** Material line pressure indicator. Graduations read around a taper needle
 * under an iron visor with the drain opening at the bottom. */
export function manometer(a:Stock,p:V,b:Axes,r:number) {
  const {g,fine,m}=a,n=fine?24:10
  g.turn(iron,p,[[-r,.41*r],[-.376*r,.91*r],[-.119*r,r],[0,.947*r],[0,.824*r],[-.102*r,.737*r],[-.102*r,0]],n,b)
  g.band(steel,p,-.172*r,-.038*r,.994*r,.897*r,.029*r,n,b)
  g.band(a.frost?m.glass:scuff,p,-.132*r,-.055*r,.841*r,0,.013*r,n,b)
  g.pipe(m.accent,spot(p,b,-.236*r,-.119*r,-.055*r),spot(p,b,.511*r,.427*r,-.022*r),.048*r,6,.024*r)
  g.band(grease,p,-.063*r,.018*r,.115*r,0,.021*r,8,b)
  if(!fine)return
  g.turn(m.frame,p,[[-r*.443,.924*r],[-.191*r,1.083*r],[.304*r,1.071*r],[.304*r,.996*r]],12,b,.232,2.91)
  for(let j=0;j<17;j++){
    const t=-.538+j*.268
    const pos=(u:number)=>spot(p,b,r*u*Math.cos(t),r*u*Math.sin(t),-.051*r)
    g.pipe(a.frost?zinc:oil,pos(j%4===0?.545:.659),pos(.747),.016*r,5)
  }
  g.band(slip,p,-.018*r,.036*r,.064*r,0,.011*r,8,b)
}

/** Four curved handle arms and a keyed stem. Connection pad is on a flat
 * land, so the same valve can be used on a pier or fitted to a pipe tee. */
export function isolator(a:Stock,p:V,b:Axes,r:number,stock:Coating) {
  const {g,fine,m}=a,n=fine?24:10
  const at=(u:number,v:number,z:number)=>spot(p,b,u*r,v*r,z*r)
  const c=at(0,0,1.336)
  g.turn(iron,p,[[-r*.754,r*.431],[r*.085,r*.742],[r*.241,r*.706],[r*.491,r*.479],[r*.758,r*.371],[r*.891,r*.33],[r*.891,0]],n,b)
  g.band(m.trim,p,.401*r,.516*r,.651*r,.376*r,.017*r,n,b)
  g.band(slip,p,.756*r,1.406*r,.19*r,0,0,10,b)
  g.band(iron,p,.824*r,1.066*r,.297*r,.121*r,.038*r,8,b)
  g.turn(stock,c,[
    [-.084*r,.91*r],[-.066*r,.973*r],[-.014*r,r],[.046*r,.994*r],[.084*r,.951*r],
    [.069*r,.88*r],[.026*r,.844*r],[-.026*r,.844*r],[-.084*r,.91*r],
  ],n,b)
  for(let i=0;i<4;i++){
    const t=i*Math.PI*.5+.227
    const v=(u:number,d:number,z:number)=>at(u*Math.cos(t+d),u*Math.sin(t+d),z)
    const stroke=[v(.069,0,1.336),v(.353,.104,1.272),v(.626,.21,1.28),v(.918,.241,1.337)]
    braid(a,stroke,.067*r,stock,fine?8:5)
    if(fine) {
      const line=v(.534,0,.519)
      bolt(a,line,b,.083*r)
    }
  }
  g.band(iron,c,-.123*r,.082*r,.22*r,0,.018*r,n,b)
  if(fine){
    bolt(a,spot(c,b,0,0,.082*r),b,.167*r)
    g.turn(scuff,c,[[.025*r,.873*r],[.081*r,.901*r],[.095*r,.941*r],[.073*r,.988*r]],6,b,2.311,3.174)
  }
}

/** Adjustable tie rod with tapered swages, a thrust shoulder and a threaded
 * section at the low end. Both terminals penetrate the gusset cheeks. */
export function tendon(a:Stock,p:V,q:V,r:number,finish:Coating=gasket) {
  const {g,fine,m}=a
  const direction=along(p,q),len=Math.hypot(...sub(p,q)),u=direction[0]
  const pos=(v:number)=>add(p,mul(u,v*r))
  g.pipe(finish,p,q,r,fine?9:6)
  for(const s of signs){
    const w=s<0?0:len/r
    const at=(v:number)=>pos(w-v*s)
    g.pipe(iron,at(.68),at(4.73),r*1.98,fine?10:6,r*1.36)
    g.pipe(m.trim,at(3.851),at(6.619),r*1.619,fine?10:6,r*1.051)
    if(!fine)continue
    g.pipe(bitumen,at(1.879),at(2.623),r*2.081,8)
    g.pipe(slip,at(5.298),at(5.756),r*1.494,9)
  }
  if(fine){
    g.band(weld,p,r*7.96,r*12.6,r*1.69,r*.837,r*.18,8,direction)
    g.band(m.frame,p,r*8.776,r*11.723,r*1.888,r*1.31,r*.29,6,direction)
    for(let j=0;j<5;j++)g.band(iron,p,(12.923+j*.456)*r,(13.209+j*.456)*r,r*1.197,r*.77,0,8,direction)
  }
}

