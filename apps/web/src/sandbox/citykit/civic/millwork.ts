import { metal, milled } from '../../port/metalwork'
import { type V, add, tau } from '../../vessel/geometry'
import { type Job, forward, signs, vertical } from './fabrication.ts'
import { blackened, chalk, fastener, oxide, rubber, stamp, zinc } from './joinery.ts'
import { rust, seep, strike } from './wear.ts'

const brass=metal.satin(0x775d43)
const iron=metal.satin(0x46504e)
const lead=metal.satin(0x606666)
const grease=metal.grit(0x35352f)
const paint=metal.enamel(0x803e2f)
const scale=metal.grit(0x9c9882)

// Flanged outlets seat in the wall at point p. The plug stands proud
// of a rubber land and the fasteners follow the bolt circle on the rim.
export function spigot(job:Job,p:V,r:number,plug=true) {
  const {g,fine}=job,n=fine?16:9
  const at=(z:number):V=>add(p,[0,0,r*z])
  g.band(iron,p,-r*.41,.311*r,r,0,r*.047,n,forward)
  g.band(rubber,p,.26*r,.392*r,.742*r,0,.024*r,n,forward)
  g.band(lead,p,.313*r,.79*r,.641*r,.418*r,.046*r,n,forward)
  g.band(brass,p,.764*r,.941*r,.672*r,.371*r,.039*r,n,forward)
  if(plug) {
    g.pipe(grease,at(.677),at(1.034),.448*r,8)
    g.pipe(zinc,at(.996),at(1.203),.216*r,6)
    if(fine)g.box(blackened,at(1.204),[.281*r,.052*r,.031*r])
  } else {
    g.pipe(blackened,at(.187),at(.494),.525*r,n)
  }
  if(fine)for(let i=0;i<6;i++) {
    const a=tau*i/6+.122
    fastener(g,add(p,[.867*r*Math.cos(a),.867*r*Math.sin(a),.311*r]),r*.089)
  }
}

// Thick forged handwheel, including the relieved back, square taper and
// pressed grip. The axle extends into the valve body by one wheel radius.
export function handwheel(job:Job,at:V,r:number,count=5) {
  const {g,dry,fine}=job
  const n=fine?24:12
  const stock=dry?brass:paint
  g.band(lead,at,-r*1.13,.071*r,.132*r,0,r*.041,8,forward)
  g.band(iron,at,-.816*r,-.273*r,.283*r,0,.038*r,8,forward)
  g.band(stock,at,-.216*r,.089*r,.232*r,0,.031*r,n,forward)
  g.band(zinc,at,.031*r,.163*r,.146*r,0,.017*r,6,forward)
  g.band(stock,at,-.094*r,.112*r,r,.837*r,.029*r,n,forward)
  if(fine)g.band(oxide,at,.082*r,.133*r,.934*r,.861*r,.013*r,n,forward)
  for(let i=0;i<count;i++) {
    const a=tau*i/count+.124
    const p=(u:number,t:number,z:number)=>add(at,[r*u*Math.cos(a+t),r*u*Math.sin(a+t),r*z])
    g.pipe(stock,p(.164,.303,-.084),p(.936,0,.012),r*.062,fine?8:5,r*.077)
    if(fine&&i===1) {
      g.pipe(lead,p(.905,0,.017),p(.905,0,.647),r*.058,7)
      g.pipe(rubber,p(.905,0,.197),p(.905,0,.658),r*.091,9,r*.074)
    }
  }
}

// A service plate is stamped into the little recess between fasteners.
// Keep its old run marks local to the lower half of the plate.
export function tag(job:Job,at:V,id:string,w=.22) {
  const {g,fine}=job
  milled(g,iron,at,w,.451*w,.023,.013,.004,3)
  const z=at[2]+.0115
  if(fine) {
    for(const s of signs)fastener(g,[at[0]+s*.396*w,at[1]+.039*w,z],w*.053)
    seep(job,[at[0]+.143*w,at[1]-.079*w,z],.201*w,.132*w,w+.083,rust)
    strike(job,[at[0]-.171*w,at[1]-.161*w,z],.144*w,.059*w,.4+w)
  }
  stamp(g,id,add(at,[0,.04*w,.011]),w*.207,chalk)
}

// A field pressure indicator with an offset pivot and real bezel. Its
// lower leg sockets into a supply line beneath the mounting point.
export function dial(job:Job,at:V,r:number) {
  const {g,fine}=job
  const p=(x:number,y:number,z:number):V=>add(at,[r*x,r*y,r*z])
  const n=fine?20:10
  g.pipe(iron,p(0,-1.901,-.107),p(0,-.69,-.107),r*.216,8)
  g.band(brass,at,-1.623*r,-1.241*r,.349*r,0,.041*r,7,vertical)
  g.band(iron,at,-.36*r,.124*r,r,0,.067*r,n,forward)
  g.band(zinc,at,.011*r,.289*r,.957*r,.771*r,.041*r,n,forward)
  g.band(scale,at,.074*r,.181*r,.834*r,0,0,n,forward)
  g.pipe(rubber,p(0,-.153,.161),p(0,-.153,.286),.107*r,7)
  g.pipe(paint,p(-.073,-.19,.241),p(.491,.299,.224),.039*r,6)
  if(fine)for(let j=-5;j<=5;j++) {
    const a=j*.39
    const u=(t:number)=>p(t*Math.sin(a),t*Math.cos(a),.184)
    g.pipe(j>3?paint:grease,u(j%2===0?.539:.617),u(.723),r*.026,5)
  }
}
