/** Replaceable worksite fittings. The nose of each machine faces +Z.
 * Wheels, rams, shafts and spring boots are drawn about their own axes. */
import { type V, type Coating, type Axes, add, along, sub } from '../../../vessel/geometry.ts'
import { asset, type CitySocket } from '../../asset.ts'
import { type Stock, foundry, socket, signs, clampRing, down, front, across, gasket, oil, upright } from '../stock.ts'
import {
  bearing, bolt, braid, clip, iron, pinhead, scuff, side, slip, spot, stamp,
  tone, vents, zinc,
} from '../precision.ts'
import { bitumen, bleed, carbon, copperOxide, rust, salt, weld } from '../aging.ts'

export function works(name:string,box:[number,number,number],use:string,
  clearance:[number,number,number,number],draw:(a:Stock)=>void,points:CitySocket[]=[socket('centre',[0,0,0],down)]){
  return asset('construction','construction-'+name,box,{use,clearance,sockets:points},
    (w,t,f)=>draw(foundry(w,t,f)))
}

/** Flat contact at y=0, bearing, tread shoulders and sidewall break. */
export function truck(a:Stock,x:number,z:number,r:number,w:number) {
  const {g,fine,frost,dust,m}=a,n=fine?20:8,p:V=[0,r,z],b=w*.5
  g.band(iron,p,-x-w*.51,x+w*.51,.253*r,0,.004,n,across)
  for(const s of signs) {
    const c=add(p,[x*s,0,0]),end=side(s)
    g.turn(frost?m.tread:gasket,c,[
      [-b,.491*r],[-b,.801*r],[-.771*b,.944*r],[-.527*b,r],[.487*b,r],[.74*b,.968*r],
      [b,.818*r],[b,.547*r],[.729*b,.482*r],[-b,.491*r],
    ],n,across)
    g.band(frost?m.panel:dust?m.trim:zinc,c,-.915*b,.918*b,.53*r,0,.017*r,n,across)
    g.band(iron,c,.371*b,1.147*b,.412*r,.221*r,.021*r,n,end)
    if(!fine)continue
    g.band(iron,c,.787*b,1.047*b,.743*r,.612*r,.026*r,n,end)
    g.band(scuff,c,.803*b,1.076*b,.578*r,.439*r,.018*r,n,end)
    bearing(a,spot(c,end,0,0,1.093*b),end,.281*r,m.inlay)
    for(let i=0;i<5;i++) {
      const t=i*Math.PI*.4+.187
      pinhead(a,spot(c,end,.346*r*Math.cos(t),.346*r*Math.sin(t),1.145*b),end,.057*r)
    }
    for(let i=0;i<14;i++) {
      const t=2*Math.PI*i/14
      const q=(r0:number,k:number,d:number)=>spot(c,end,r0*r*Math.cos(t+k),r0*r*Math.sin(t+k),b*d)
      g.pipe(i===4?oil:bitumen,q(.921,-.031,.755),q(.799,.074,.995),.029*r,5)
    }
  }
}

/** End-mounted reduction motor and brake. Fins on the body leave a clean
 * axial land around the output shaft. */
export function motor(a:Stock,p:V,b:Axes,r:number,l:number,paint:Coating,sections?:number) {
  const {g,m,fine}=a,n=sections??(fine?16:8)
  // Exposed installations can match the larger drive's radial steps.
  // Only the jacket, zinc collar and five fins are fully over the rotor.
  const collar=(stock:Coating,start:number,end:number,outer:number,inner:number,bevel:number)=>{
    if(sections)clampRing(a,stock,p,start,end,outer*r,inner*r,bevel*r,n,b)
    else g.band(stock,p,start,end,outer*r,inner*r,bevel*r,n,b)
  }
  const at=(u:number,v:number,d:number)=>spot(p,b,u*r,v*r,l*d)
  g.turn(iron,p,[[-.041*l,0],[-.039*l,.821*r],[.084*l,r],[.254*l,.891*r],[.873*l,.891*r],[.973*l,.776*r],[l,.68*r],[l,0]],n,b)
  collar(paint,.189*l,.793*l,.967,.763,.067)
  collar(zinc,.71*l,.852*l,1.05,.817,.031)
  if(!fine)return
  for(let j=0;j<5;j++){
    const u=(.226+j*.091)*l
    collar(j===0?iron:tone(paint,carbon,.213),u,u+.043*l,1.08,.873,.021)
  }
  g.band(oil,p,.874*l,.924*l,.941*r,.774*r,.021*r,n,b)
  bearing(a,at(0,0,1),b,.593*r,m.trim)
  for(let j=0;j<6;j++){
    const t=Math.PI*j/3
    pinhead(a,at(.732*Math.cos(t),.732*Math.sin(t),.968),b,.097*r)
  }
  const diode=at(-.073,.967,.573)
  g.box(m.frame,diode,[.357*l,.863*r,.373*r],.012,b)
  for(const u of signs)pinhead(a,at(.216*u,1.154,.573),[b[2],b[0],b[1]],.069*r)
}

/** Spring with captured ends on a replaceable center spindle. */
export function spring(a:Stock,p:V,q:V,r:number,t:number,paint:Coating) {
  const {g,m,fine}=a,b=along(p,q),h=Math.hypot(...sub(p,q)),n=fine?12:7
  g.pipe(slip,p,q,r*.57,n)
  for(const j of [0,h])g.band(m.frame,p,j-.3*r,j+.32*r,1.319*r,.452*r,.086*r,n,b)
  const steps=t*(fine?10:5)
  braid(a,Array.from({length:steps+1},(_,i)=>{
    const u=i/steps
    return spot(p,b,r*Math.cos(2*Math.PI*t*u),r*Math.sin(2*Math.PI*t*u),u*h)
  }),Math.min(r*.217,h/t*.343),paint,fine?7:5)
}

/** Typical shop practice differs across districts. Repacked engines retain
 * open drain and flywheel access. Insulated battery stacks split vertically.
 * The dry diesel has a side fin bank and raised intake. */
export function supply(a:Stock,p:V,w:number,h:number,d:number) {
  const {g,m,fine,frost,dust,cut}=a,n=fine?16:8
  const at=(u:number,v:number,z:number):V=>add(p,[w*u,h*v,d*z])
  if(frost) {
    g.loft(m.inlay,[[-h*.491,d*.418,w*.437,.038],[-h*.176,d*.502,w*.499,.077],[h*.36,d*.469,w*.493,.056],[h*.493,d*.311,w*.401,.047]],p,upright)
    for(const s of signs) {
      const end=side(s),q=at(.514*s,.069,0)
      stamp(a,m.panel,q,end,clip(d*.782,h*.488,[.023,.043,.017,.051]),.073,.013)
      if(fine){
        stamp(a,iron,spot(q,end,0,0,.011),end,clip(d*.432,h*.166,.017),.021,.005)
        for(const v of signs)pinhead(a,spot(q,end,d*.311*v,0),end,.013)
        bleed(a,spot(q,end,d*.308,-.016),end,.036,h*.141,m.panel,salt)
      }
    }
    g.box(m.panel,at(0,.443,-.037),[.889*w,.133*h,.754*d],cut)
    if(fine)g.box(iron,at(0,.502,-.036),[.461*w,.066*h,.421*d],.009)
  }else if(dust) {
    g.box(iron,at(0,-.191,-.031),[.809*w,.616*h,.893*d],cut)
    g.box(m.tread,at(-.063,.102,-.043),[.731*w,.677*h,.613*d],cut)
    const x=at(-.32,.07,-.02)
    motor(a,x,side(-1),.214*Math.min(h,d),.262*w,m.inlay)
    for(let j=0;j<(fine?6:4);j++){
      g.box(j===0?copperOxide:zinc,at(.341,.329-j*(fine?.088:.132),-.031),[.328*w,.046*h,.584*d],cut*.21)
    }
    g.box(tone(m.panel,carbon,.366),at(-.082,.436,-.014),[.756*w,.161*h,.649*d],cut*.61)
    const e=at(.214,.206,.361)
    g.band(iron,e,-.288*w,.282*w,.17*h,0,.016*h,n,across)
    if(fine){
      for(const u of signs)g.band(m.trim,e,u*.17*w-.017,u*.17*w+.017,.186*h,.138*h,.004,n,across)
      g.pipe(bitumen,at(.073,.206,.365),at(.073,.138,.216),.047*h,8)
    }
  }else{
    g.box(m.inlay,at(-.119,-.063,-.073),[.747*w,.876*h,.813*d],cut)
    g.box(m.frame,at(0,-.404,-.034),[.957*w,.19*h,.857*d],cut)
    g.box(m.panel,at(-.071,.336,.014),[.888*w,.357*h,.941*d],cut)
    motor(a,at(.171,-.071,0),side(1),.351*Math.min(h,d),.348*w,m.frame)
    if(fine){
      const end=side(-1),q=at(-.507,-.094,-.039)
      stamp(a,iron,q,end,clip(.711*d,.526*h,.041),.052,.011)
      vents(a,spot(q,end,0,.025,.011),end,.521*d,.266*h,4,m.inlay)
      for(const s of signs)bolt(a,spot(q,end,.241*d*s,-.181*h),end,.014)
      bleed(a,spot(q,end,-.133*d,-.063*h),end,.066,.146*h,iron,rust)
    }
  }
  const receiver=at(-.086,-.148,frost?.539:.413)
  if(fine) {
    stamp(a,iron,receiver,front,clip(.474*w,.267*h,.013),.137*d,.009)
    for(const j of signs)bolt(a,spot(receiver,front,.171*w*j,0),front,.033*h,weld)
  }
}
