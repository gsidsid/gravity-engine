// The shop's controls and hardware. Axial distances are from the seating
// face. The first local axis points out of the work, followed by right and up.
import { add, cross, mul, tau, unit, type Axes, type Coating, type V } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { type Yard, pair } from '../mobility/coachwork.ts'
import {
  at, brass, cast, charcoal, clock, dark, die, gun, ivory, mix, nickel,
  oxide, rect, rivet, screw, steel, top, type XY,
} from '../mobility/machining.ts'
import { chip, fretting } from '../mobility/yardwear.ts'
import { stamp } from '../mobility/waybill.ts'

const fir=metal.enamel(0x405951), salt=metal.ceramic(0x9ca9a8), baked=metal.enamel(0x8c5037)
export const oil=metal.glass(0x2d2a22)
export const linen=metal.ceramic(0xc8c1a8), hose=metal.cord(0x262826)
export const crocus=metal.amber(0xba7128)
export const coat=(a:Yard)=>a.ice?salt:a.dust?baked:fir
export const frame=(a:Yard)=>a.ice?metal.satin(0x455c6c):a.dust?metal.satin(0x655249):metal.carbon(0x394443)

// Keep the front face on the same datum when replacing the rolled return
// with straight stock at distance. The back and four sides remain present.
export function cover(a:Yard,m:Coating,p:V,b:Axes,w:number,h:number,d:number,r:number) {
  if(a.fine) die(a,m,p,b,rect(w,h),d,r,3)
  else a.g.box(m,at(p,b,0,0,-d*.5),[d,w,h],0,b)
}

// Levelling shoe with a jacking screw, compression pad and spanner flats.
export function shoe(a:Yard,x:number,z:number,h=.074,r=.054) {
  const {g,fine}=a, p:V=[x,0,z]
  if(!fine) return g.band(charcoal,p,0,h,r,0,0,8,top)
  g.turn(charcoal,p,[[0,0],[0,r*.93],[.005,r],[.014,r],[.016,r*.93],[.016,0]],18,top)
  g.turn(cast,p,[[.013,r*.84],[.017,r*.91],[.022,r*.87],[.032,r*.52],[.033,r*.211]],18,top)
  g.band(nickel,p,.021,h,r*.316,0,.0018,12,top)
  g.turn(steel,p,[[h-.025,r*.302],[h-.024,r*.505],[h-.011,r*.505],[h-.009,r*.32]],6,top,0,tau,true)
}

// A bent round winding. The radial and helical tangents stay perpendicular
// to the round section even when pitch and radius differ substantially.
export function winding(a:Yard,p:V,b:Axes,start:number,end:number,r:number,wire:number,
  turns:number,m:Coating,phase=0) {
  const {g,fine}=a
  // Fine threads warrant fewer samples per pitch than the exposed reels.
  const thread=wire<.004
  const sides=fine&&!thread?7:5, steps=Math.ceil(turns*(!fine?10:thread?14:22))
  const length=end-start
  let firstCap:V[]=[]
  const startTan=unit(add(mul(b[0],length),mul(clock(b,phase)[2],turns*tau*r)))
  for(let i=0;i<=steps;i++) {
    const u=i/steps,theta=phase+turns*u*tau, axes=clock(b,theta)
    const centre=at(p,axes,r,0,start+length*u)
    const tan=unit(add(mul(b[0],length),mul(axes[2],turns*tau*r)))
    const up=cross(tan,axes[1]), first=g.pos.length/3
    const ring:V[]=[]
    for(let j=0;j<sides;j++) {
      const t=tau*j/sides
      const n=add(mul(axes[1],Math.cos(t)),mul(up,Math.sin(t)))
      const q=add(centre,mul(n,wire))
      ring.push(q)
      g.vertex(q,n,m)
      if(i) {
        const x=first+j,y=first+(j+1)%sides
        // End caps have their own vertices, after all sidewall rings.
        g.idx.push(x-sides,x,y,y,y-sides,x-sides)
      }
    }
    if(!i) firstCap=ring
    if(i===steps) {
      g.face(firstCap,m,mul(startTan,-1))
      g.face(ring,m,tan)
    }
  }
}

// Roller bearing at a pivot pin. The head is on a thin floating washer,
// seated several millimetres out of the casting, with a black seal.
export function journal(a:Yard,p:V,b:Axes,r:number,stock:Coating=cast) {
  const {g,fine}=a
  if(!fine) return g.band(stock,p,-.55*r,.27*r,r,0,0,8,b)
  g.turn(stock,p,[[-.48*r,.72*r],[-.35*r,r],[.124*r,r],[.201*r,.898*r],[.201*r,.48*r]],20,b)
  g.band(dark,p,-.03*r,.221*r,.767*r,.47*r,.025*r,18,b)
  g.band(nickel,p,-.603*r,.29*r,.612*r,0,.028*r,16,b)
  screw(a,at(p,b,0,0,.29*r),b,.874*r,steel)
}

// Turned bezel and a physical dial with major and minor divisions. The
// stem enters through the rear. Separate needle, counterweight and stop.
export function dial(a:Yard,p:V,b:Axes,r:number,unitText:string,reading:number,inverse=false) {
  const {g,fine}=a,n=fine?36:10
  const v=(x:number,y:number,z=0)=>at(p,b,x*r,y*r,z*r)
  const face=inverse?metal.enamel(0x26363a):linen,ink=inverse?ivory:gun
  g.turn(gun,p,[[-.86*r,0],[-.86*r,.705*r],[-.68*r,.962*r],[-.15*r,.962*r],[-.11*r,.6*r]],n,b)
  g.band(face,p,-.192*r,0,.901*r,0,0,n,b)
  g.band(nickel,p,-.22*r,.104*r,r,.84*r,fine?.04*r:0,n,b)
  if(!fine) return
  g.band(dark,p,-.056*r,.047*r,.865*r,.811*r,.009*r,36,b)
  for(let i=-15;i<=15;i++) {
    const q=clock(b,i*.159)
    const len=i%5===0?.202:i%2===0?.122:.077
    g.box(i<-11||i>12?oxide:ink,at(p,q,0,(.778-.5*len)*r,.005*r),
      [.021*r,(i%5===0?.041:.019)*r,len*r],0,q)
  }
  stamp(a,v(.013,-.403),b,unitText,.175*r,ink)
  stamp(a,v(0,.425),b,'0',.127*r,ink)
  const axis=clock(b,reading)
  const needle:XY[]=[[-.049,-.217],[.049,-.217],[.012,.711],[-.012,.711]]
  die(a,inverse?crocus:oxide,v(0,0,.048),axis,needle.map(([x,y])=>[x*r,y*r]),.049*r,.006*r,1)
  g.band(steel,p,.026*r,.145*r,.105*r,0,.019*r,12,b)
  rivet(a,v(0,0,.145),b,.061*r,brass)
  for(const s of pair)rivet(a,v(.452*s,-.531),b,.032*r,steel)
  g.turn(cast,v(0,.855,-.459),[[0,.142*r],[.272*r,.165*r],[.319*r,.12*r],[.319*r,0]],12,[b[2],b[0],b[1]])
}

// Rubber grip with tapered ends and a turned ferrule, used on pull levers.
export function grip(a:Yard,p:V,b:Axes,len:number,r:number,wrap:Coating=charcoal) {
  const {g,fine}=a
  if(!fine) return g.band(wrap,p,0,len,r,0,0,7,b)
  g.turn(wrap,p,[[0,0],[0,r*.86],[.07*len,1.13*r],[.119*len,1.11*r],[.16*len,r*.911],
    [.84*len,r],[.955*len,1.074*r],[len,.812*r],[len,0]],14,b)
  for(let i=0;i<9;i++) {
    const u=len*(.172+.075*i)
    g.band(i===0?steel:mix(wrap,dark,.36),p,u,u+.035*len,r*(.976+i*.011),.89*r,0,12,b)
  }
}

// Handwheel with a spun channel, back-dished spokes and free running handle.
export function crank(a:Yard,p:V,b:Axes,r:number,angle:number,stock:Coating=gun) {
  const {g,fine}=a
  g.band(steel,p,-.69*r,.179*r,.231*r,0,fine?.028*r:0,fine?18:7,b)
  const section:XY[]=[[-.113,.929],[-.095,.991],[-.046,1.02],[.061,1.02],
    [.121,.974],[.128,.906],[.093,.853],[-.067,.854],[-.113,.929]]
  if(fine)g.turn(stock,p,section.map(([x,y])=>[r*x,r*y]),32,b)
  else g.band(stock,p,-.1*r,.104*r,r,.822*r,0,10,b)
  for(let i=0;i<3;i++){
    const q=clock(b,angle+i*tau/3)
    g.beam(cast,at(p,q,.145*r,0,-.114*r),at(p,q,.917*r,0),.122*r,.131*r,fine?.012*r:0)
    if(!i) {
      const knob=at(p,q,.902*r,0,.058*r)
      g.pipe(nickel,knob,at(knob,q,0,0,.35*r),.093*r,fine?12:6)
      grip(a,at(knob,q,0,0,.204*r),q,r*.83,.154*r)
    }
  }
  if(fine) screw(a,at(p,b,0,0,.179*r),b,.331*r)
}

// Drag marks and flakes follow a turned or sliding contact patch.
export function slideWear(a:Yard,p:V,b:Axes,w:number,h:number,seed:number) {
  if(!a.fine)return
  fretting(a,at(p,b,0,-.25*h),b,w,h*.14,11,seed)
  fretting(a,at(p,b,.037*w,.17*h),b,w*.842,h*.17,9,seed+14)
  chip(a,at(p,b,-.327*w,-.032*h),b,w*.177,h*.18,seed+97)
  chip(a,at(p,b,.201*w,.347*h),b,w*.075,h*.121,seed-4)
}
