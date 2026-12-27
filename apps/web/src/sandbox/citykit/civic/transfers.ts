import { liftApproach } from './gatehouse.ts'
import { stair } from './flight.ts'
import { spiralStair } from './newel.ts'
import { accessRamp } from './incline.ts'
import { metal } from '../../port/metalwork'
import { type V, add, mul, sub, unit, X, Z } from '../../vessel/geometry'
import { type Job, socket, space, vertical } from './fabrication.ts'
import { blackened, cable, oxide, zinc } from './joinery.ts'

const plate=metal.satin(0x666b68)

const pine=metal.grit(0x69503c)
const ceramic=metal.ceramic(0x7e8587)
const cold=metal.satin(0x586570)
const lead=metal.enamel(0x3a4648)

// Ramp and landing rails share the same offset above walking grade.
// The return grip stays 150 mm below the fall barrier.
export function guard(job:Job,a:V,b:V,n:number) {
  const {g,m,fine,dry,ice}=job
  const axis=unit(sub(b,a))
  const forward=Math.abs(axis[0])<.5
  const at=(t:number,h:number)=>add(add(a,mul(sub(b,a),t)),[0,h,0])
  const stock=ice?cold:dry?oxide:lead
  const width=ice?.064:dry?.048:.057
  const rise=ice?1.117:dry?1.082:1.098
  const plus=forward?X:Z
  g.pipe(m.trim,at(0,rise),at(1,rise),.033,fine?10:6)
  g.pipe(stock,at(0,.929),at(1,.929),.027,7)
  g.beam(blackened,at(0,.063),at(1,.063),.131,.047)
  if(!ice)g.beam(stock,at(0,.516),at(1,.516),.039,.044)
  for(let j=0;j<=n;j++) {
    const p=at(j/n,0)
    g.beam(stock,at(j/n,Math.max(-.066,.001-p[1])),at(j/n,rise),width,width,fine?.011:0)
    g.band(plate,p,Math.max(-.014,.002-p[1]),.114,.065,0,.012,fine?10:6,vertical)
    if(fine) {
      g.pipe(zinc,add(at(j/n,.921),mul(plus,-.048)),add(at(j/n,.921),mul(plus,.049)),.026,7)
      g.band(j===0||j===n?m.accent:lead,p,rise-.116,rise-.072,.041,.022,0,8,vertical)
    }
    if(j===n)continue
    const u=(j+.052)/n,v=(j+.948)/n
    if(ice) {
      g.beam(m.glass,at(u,.577),at(v,.577),.781,.036)
      g.beam(ceramic,at(u+.004,.193),at(v-.003,.193),.218,.074)
      if(fine)g.beam(zinc,at(u+.006,.712),at(v-.006,.712),.031,.056)
    } else if(dry) {
      g.beam(oxide,at(j/n,.136),at((j+1)/n,.882),.039,.037)
      if(fine)g.pipe(cable,at((j+1)/n,.142),at(j/n,.892),.014,7)
    } else {
      const bars=fine?7:3
      for(let k=0;k<bars;k++) {
        const t=(j+(k+.5)/bars)/n
        g.pipe(blackened,at(t,.082),at(t,.921),.014,6)
      }
      g.beam(pine,at(u,.919),at(v,.919),.063,.074,.017)
    }
  }
}

export const crossings=[
  space('service-stair',[2.62,7.671,5.74],'Straight 20-riser stair between split levels. Join the upper walk at 3.24 m and keep the front approach level.',[.44,1.54,1.51,.36],stair,
    socket('upper',[0,3.24,-3.7475],[0,0,-1]),socket('lower',[0,0,3.493],Z)),
  space('spiral-access',[3.48,3.48,4.49],'Enter from +Z just left of centre. Twenty steps climb 3.238 m in one revolution. Connect the upper walk on +X.',[.47,.52,1.58,.27],spiralStair,
    socket('upper',[1.683,3.238,.99],X),socket('lower',[0,0,.37])),
  space('barrier-free-ramp',[2.38,8.02,1.91],'A 540 mm rise over 6.48 m. Join the lower walk at the front and the upper landing at 556 mm.',[.26,1.54,1.54,.52],accessRamp,
    socket('upper',[0,.556,-3.961],[0,0,-1]),socket('lower',[0,.014,3.664],Z)),
  space('lift-approach',[4.49,1.07,4.43],'Lift portal with paired call stations. Keep the 3 m wide and 2.4 m high passage clear.',[.35,1.84,1.84,.16],liftApproach,
    socket('left-feed',[-1.896,0,0]),socket('right-feed',[1.896,0,0])),
]
