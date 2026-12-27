// Small mechanisms shared by the platform machines. Dimensions are metres.
import { type Coating, type V, X, Y, Z, add, along, cross, mul, sub, tau, unit } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { type Bench, coal, forward, sides } from './craft.ts'
import { letters } from './signs.ts'
import { aged, blueing, bolt, brass, iron, nickel, noise, scuffs } from './fabrication.ts'
import { mill, oxide, pewter, runoff, tar } from './salvage.ts'

export const safety=metal.enamel(0xe69839), clay=metal.enamel(0xb34226)
export const verdigris=metal.grit(0x467467), copper=metal.turned(0xb36643)
export const paper=metal.grit(0xd5c8a4), bone=metal.ceramic(0xe0d4be)
export const ink=metal.elastic(0x101519), mint=metal.optic(0x61e3b9)

// Cast side wheel. The fingers pass through the annulus to grip the back
// of the return. Both races are above the spoke edges to protect the hands.
export function wheel(b:Bench,c:V,r:number,paint:Coating,count:number,phase=0){
  const {g,n,fine}=b
  const [x,y,z]=c
  const p=(d:number,a:number,u=0):V=>[x+r*u,y+r*d*Math.cos(a),z+r*d*Math.sin(a)]
  g.band(paint,c,-r*.13,r*.13,r,.819*r,.037*r,n*2)
  g.band(aged(iron,.79),c,-r*.187,r*.187,r*.277,0,.031*r,n)
  for(let j=0;j<count;j++){
    const a=j*tau/count+phase
    g.beam(paint,p(.146,a-.14),p(.902,a+.04),.13*r,.134*r,fine?.019*r:0)
    if(fine)g.pipe(aged(pewter,.9),p(.904,a+.033,-.142),p(.904,a+.033,.142),r*.039,7)
  }
  if(fine)for(const s of sides){
    const u=s*.13
    g.band(nickel,c,(u-.013)*r,(u+.013)*r,r*.975,.957*r,0,n*2)
    bolt(b,p(0,0,s*.187),r*.326,[s,0,0],brass)
  }
}

// A split knurled rubber sleeve with turned ferrules. Endpoints lie on
// the steel pin so either a raked handle or an axial grip fits the lever.
export function grip(b:Bench,a:V,d:V,r:number,stock:Coating=coal){
  const {g,n,fine}=b
  const axis=along(a,d), length=Math.hypot(...sub(d,a))
  const p=(t:number)=>add(a,mul(axis[0],t*length))
  g.turn(stock,a,[[0,0],[0,.77*r],[length*.063,1.07*r],[length*.18,.936*r],[length*.759,.941*r],
    [length*.884,1.109*r],[length*.972,.99*r],[length,.689*r],[length,0]],n,axis)
  g.pipe(brass,p(.035),p(.084),1.092*r,n)
  if(fine){
    for(let j=0;j<6;j++){
      const u=.211+j*.099
      g.band(aged(stock,.661),a,u*length,(u+.042)*length,r*.977,r*.901,0,11,axis)
    }
    bolt(b,d,.946*r,axis[0])
  }
}

// Oblique stripes are formed as a single inset on the metal strip.
// Chips return to the lip along the release edge, streaks follow gravity.
export function hazard(b:Bench,[x,y,z]:V,w:number,h:number,count:number,paint:Coating=safety){
  const {g,fine}=b
  const pitch=w/(count+.41)
  g.box(tar,[x,y,z+.0007],[w,h,.003])
  for(let i=0;i<count;i++){
    const u=x-w*.5+pitch*(i+.036), v=u+pitch*.527, depth=z+.0025
    const a:V=[u,y-.424*h,depth],d:V=[v,y-.424*h,depth]
    const c:V=[u+pitch*.615,y+.424*h,depth],e:V=[v+pitch*.615,y+.424*h,depth]
    const color=aged(paint,.698+.307*noise(i+11))
    g.face([a,d,e,c],color,Z)
    g.face([a,c,[c[0],c[1],z+.002],[a[0],a[1],z+.002]],color,[-1,0,0])
  }
  if(fine){
    scuffs(b,[x-.462*w,y-.292*h,z+.00227],X,Z,w*.882,h*.179,13,pewter,11)
    runoff(b,[x,y+.406*h,z+.0022],Z,w*.758,h*.693,oxide,17,count)
  }
}

// Curved blanks are polished by hand loading. Short chisel marks track
// a narrow fan of angles along the outside of the turned part.
export function wornRim(b:Bench,c:V,r:number,h:number,width:number,finish:Coating,segments:number){
  if(!b.fine)return
  const {g}=b
  for(let i=0;i<segments;i++){
    const a=tau*i/segments
    const p=(u:number,v:number,d:number):V=>add(c,[Math.sin(a+u*tau/segments)*(r+d),h+width*v,Math.cos(a+u*tau/segments)*(r+d)])
    const l=.083+.393*noise(i+.73),q=noise(i+.391)*.57
    const normal:V=[Math.sin(a),0,Math.cos(a)]
    const k=aged(finish,.643+.492*noise(i+.537))
    const s=p(-l,q,-.002),d=p(.63*l,q+.192,-.0019),t=p(.067,q+.227,.00074)
    g.face([s,p(-l*.2,q+.027,.00054),t],k,normal)
    g.face([p(-l*.2,q+.027,.00054),d,t],k,normal)
  }
}

// Rear terminal strip. The projecting hood and drain leave a black
// shadow line between the blades and keep water off the terminals.
export function radiator(b:Bench,[x,y,z]:V,normal:V,w:number,h:number,rows:number,paint:Coating=mill){
  const {g,fine}=b
  const axes=along([x,y,z],add([x,y,z],normal)),depth=Math.min(w,h)*.184
  const p=(u:number,v:number,t:number)=>add(add([x,y,z],mul(axes[2],u*w)),add(mul(Y,v*h),mul(normal,depth*t)))
  g.box(blueing,p(0,0,.209),[depth*.621,h,w],depth*.206,axes)
  g.box(ink,p(0,-.014,.539),[depth*.124,h*.777,w*.863],0,axes)
  for(let j=0;j<rows;j++){
    const v=.326-.679*j/(rows-1)
    g.box(j%3?paint:aged(paint,.779),p(0,v,.672),[depth*.618,h*.319/rows,w*.801],0,axes)
  }
  if(fine){
    for(const s of sides)for(const t of sides)bolt(b,p(.429*s,.411*t,.5195),Math.min(w,h)*.074,normal)
    runoff(b,p(0,.369,.601),normal,.759*w,.664*h,aged(coal,.662),13,12)
  }
}

// Paint lifts along the lip before the substrate starts to pit. A ragged
// edge of oxide surrounds a thinner exposed stripe, with bare metal where
// fingers and tools continually polish the same spots.
export function chipped(
  b:Bench,start:V,run:V,normal:V,width:number,seed:number,under:Coating=oxide,
){
  if(!b.fine)return
  const {g}=b
  const tangent=cross(normal,unit(run))
  const p=(t:number,v:number,d:number):V=>add(add(start,mul(run,t)),add(mul(tangent,width*v),mul(normal,d)))
  for(let j=0;j<17;j++){
    const key=seed+j*9.17,a=(j+.08)/17,drift=noise(key+17)*.38
    const step=(.396+.715*noise(key))/17, span=.096+.532*noise(key+1)**2
    const s=p(a,drift,-.00027),t=p(a+step,drift+.049,-.00019)
    const u=p(a+step*.337,drift+span,.00048),v=p(a+step*.716,drift-.264*span,.00059)
    const stain=aged(under,.646+noise(key+.3)*.666)
    g.face([s,v,u],stain,normal)
    g.face([u,v,t],stain,normal)
    if(j%3){
      const q=p(a+step*.398,drift+.082*span,.00066)
      g.face([s,q,p(a+step*.669,drift+.133*span,.00077)],aged(nickel,.698+.368*noise(key+.44)),normal)
    }
  }
}

// Service gauge. The pressure needle and its movable limit pointer are
// on different planes so the sweep remains legible where they cross.
export function manometer(b:Bench,c:V,r:number,unitText:string,angle:number){
  const {g,n,m,fine}=b
  const p=(x:number,y:number,z:number):V=>add(c,[r*x,r*y,r*z])
  const at=(rad:number,a:number,z:number)=>p(rad*Math.sin(a),rad*Math.cos(a),z)
  g.band(aged(m.frame,.818),c,-r*.364,r*.27,r,0,r*.081,n*2,forward)
  g.band(aged(brass,.799),c,r*.21,r*.389,r*.974,r*.803,.025*r,n*2,forward)
  g.band(ink,c,r*.233,r*.348,r*.841,r*.781,.009*r,n*2,forward)
  g.band(aged(paper,.814),c,r*.237,r*.322,r*.806,0,0,n*2,forward)
  for(let j=0;j<=24;j++){
    const a=(j-12)*.184
    if(!fine&&j%2)continue
    g.beam(j>17?clay:mill,at(j%4?.671:.551,a,.324),at(.742,a,.324),r*.02,r*.021)
    if(fine&&j%4===0)letters(b,String(j/4),at(.463,a,.328),.108*r,ink)
  }
  g.beam(clay,at(.539,1.029,.326),at(.772,1.029,.326),.057*r,.043*r)
  g.beam(ink,at(-.238,angle,.362),at(.673,angle,.362),.038*r,.027*r)
  g.band(aged(iron,.839),c,r*.317,r*.393,r*.112,0,.009*r,9,forward)
  bolt(b,p(0,0,.393),r*.114)
  letters(b,unitText,p(0,-.446,.329),r*.138,tar)
  if(fine){
    for(let j=0;j<4;j++)bolt(b,at(.89,Math.PI*(j+.5)/2,.389),.084*r)
    g.band(nickel,c,r*.347,r*.374,r*.986,r*.954,.004*r,n*2,forward)
  }
}
