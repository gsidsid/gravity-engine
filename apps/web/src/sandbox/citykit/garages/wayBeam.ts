import { metal } from '../../port/metalwork'
import { type Yard, iron, nickel, steel, sides } from './yard'

const zinc=metal.satin(0x949b99),rubber=metal.elastic(0x33362f)
const returnPipe=metal.satin(0x886557),brass=metal.turned(0xa88a64)

// Crossheads attach to the five existing beam ends. The formed flanges
// turn in above the light diffuser, preserving its full 4.119 m width.
function shoe(b:Yard,z:number,s:number,outer:boolean){
  const {box,t}=b
  box(b.frame,2.823*s,3.56,z,.994,.214,.425)
  box(zinc,2.87*s,3.442,z,.962,.051,.456)
  if(!outer||!b.fine)return
  box(iron,3.107*s,3.534,z,.294,.186,.702)
  for(const k of sides){
    const a=z+.262*k
    box(steel,3.106*s,3.444,a,.312,.063,.137)
    t.pipe(nickel,[3.082*s,3.387,a],[3.082*s,3.43,a],.046,6)
  }
}

// Remove the exposed services from the beam section. A separate saddle
// carries them across each bay. Only the first run feeds the charger.
function leadIn(b:Yard){
  const {box,t,v,ice,dry,fine}=b
  const d=v-6.122
  if(ice){
    // Sleeved glycol return from the air handler, on thermally isolated
    // rings. The undersides of both lines clear the signed ceiling.
    for(const x of [-2.754,-3.137]){
      t.pipe(b.skin,[x,3.503,d-3.049],[x,3.503,d+4.487],.106,fine?12:7)
      for(const z of [d-2.974,d+4.416]){
        box(iron,x,3.525,z,.258,.284,.184)
        if(fine)t.pipe(steel,[x,3.503,z-.119],[x,3.503,z+.119],.126,12)
      }
    }
    box(b.frame,-3.104,3.531,d-3.145,1.125,.276,.35)
    box(b.paint,-3.025,3.422,d-3.217,.913,.079,.182)
    if(fine)for(const pitch of [-1.362,.788,2.872]){
      box(steel,-2.954,3.397,d+pitch,.664,.049,.067)
      for(const s of sides)box(zinc,-2.954+.286*s,3.522,d+pitch,.031,.294,.052)
    }
  }else if(dry){
    // The feed tray supplies the public-side dust cassettes. The open rungs
    // leave room to reach the cable cleats from underneath.
    for(const x of [-2.672,-3.126])box(b.frame,x,3.476,d+.71,.062,.168,7.479)
    box(iron,-3.072,3.531,d-3.062,1.046,.264,.373)
    for(const x of [-2.813,-3.014])
      t.pipe(x<-3?returnPipe:rubber,[x,3.51,d-2.978],[x,3.51,d+4.466],.071,7)
    for(const z of [d-1.285,d+2.687])box(steel,-2.898,3.576,z,.539,.183,.081)
    if(fine)for(let j=0;j<=10;j++)
      box(j%3?steel:b.paint,-2.899,3.418,d-2.614+j*.662,.502,.044,.091)
  }else{
    // Alpine. The pressed sump liner has a copper weather lip and a row
    // of open vents with a true reveal. The outlet necks into the pier.
    box(iron,-2.887,3.551,d+.713,.586,.213,7.493)
    box(b.frame,-3.122,3.522,d-3.059,.982,.28,.306)
    for(const s of sides)box(zinc,-2.881+s*.279,3.491,d+.71,.072,.176,7.428)
    box(returnPipe,-2.609,3.416,d+.714,.11,.064,7.401)
    if(fine)for(let i=0;i<13;i++)
      box(steel,-2.89,3.431,d-2.674+i*.568,.54,.071,.299)
  }
}

function corridor(b:Yard,s:number){
  const {v,t,box}=b
  // Keep the accessible cross-connections to the EV, payment porch and
  // dealership in the first 15 m entirely clear. Beyond that point the
  // rub rail attaches directly to the structural wall on each side.
  const count=b.family===101?4:3,step=(2*v-16.75)/count
  for(let n=0;n<count;n++){
    const z=v-15.364-(n+.5)*step,r=step*.5-.094
    const end=n===0||n===count-1
    box(iron,3.385*s,.318,z,.076,.386,2*r-.012)
    box(b.frame,3.354*s,.341,z,.064,.154,2*r-.056)
    if(end){
      box(b.frame,3.382*s,1.876,z+r-.61,.043,2.634,.893)
      box(b.skin,3.364*s,1.898,z+r-.608,.031,2.421,.799)
    }
    const x=3.325*s
    t.pipe(nickel,[x,1.008,z-r],[x,1.008,z+r],.036,8)
    for(const k of [-.876,0,.876])
      box(steel,3.375*s,.973,z+r*k,.142,.119,.087)
  }
}

export function wayBeam(b:Yard){
  if(!b.mid)return
  for(const s of sides)for(let i=0;i<=4;i++){
    const outer=i===0||i===4
    if(i===4||b.fine)shoe(b,(i/4-.5)*(2*b.v-2.64),s,outer)
  }
  leadIn(b)
  if(!b.fine)return
  // The opening is flush with the deck. Back each service run off the
  // crosshead so the flange, hanger and cable coupler read separately.
  const {box}=b
  const pitch=(2*b.v-2.64)*.25
  for(const s of sides){
    corridor(b,s)
    for(let i=s===-1?1:0;i<4;i++){
      const z=b.v-1.32-pitch*(i+.5),x=2.941*s
      box(iron,x,3.553,z,.308,.119,pitch-.277)
      box(steel,x,3.488,z,.257,.053,pitch-.379)
      for(const j of sides){
        const k=z+j*.311*pitch
        box(b.frame,x,3.525,k,.37,.282,.112)
        box(brass,x,3.416,k,.259,.076,.153)
      }
    }
  }
}
