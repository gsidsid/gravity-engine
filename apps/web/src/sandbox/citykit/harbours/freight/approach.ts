import { type Yard, ink, rib, sides } from '../../../urban/admiralty/works'
import { metal } from '../../../port/metalwork'
import { cast, legend, slab, weld } from '../../fabric/armour'
import { returnWall } from '../reveal'
import { panel } from './plant'
import { approach, cart, clear, type Deck, exitLeft, exitRight, head, levels, link, mouths, rear } from './plan'

const floor=metal.grate(0x484b49)
const rescue=metal.optic(0x91ded0)
const tyre=metal.elastic(0x2d3030)
const door=(exitLeft+exitRight)*.5

/** A lateral fire door behind the platform cladding connects the
 * landing to the freight lane. It is independent of the hoist gate. */
function crosswalk(d:Yard,y:number) {
  const [l,r,a,b]=link
  const w=r-l,v=b-a,x=(l+r)*.5,z=(a+b)*.5
  const {box}=d
  box(floor,x,y-.218,z,w,.436,v)
  box(weld,x,y+head+.145,z,w,.29,v+.656)
  for(const s of sides){
    box(d.spine,x,y+1.701,z+(v*.5+.162)*s,w,3.549,.324)
    box(d.feature,x,y-.022,z+1.544*s,w-.122,.071,.123)
    box(cast,x,y+3.412,z+.973*s,w-.092,.139,.32)
    box(rescue,x,y+3.329,z+.973*s,w-.36,.061,.172)
    if(d.mid)for(let i=0;i<=3;i++){
      const u=l+.31+(w-.62)*i/3
      box(weld,u,y+1.742,z+s*1.817,.216,3.499,.251)
      box(ink,u,y+.377,z+s*1.772,.261,.69,.216)
    }
  }
  const sign=returnWall(d,r-.269,z,1)
  slab(sign,[0,y+2.983,2.851,.669,.11],-.198,.131,ink,.066,weld)
  legend(sign,'EXIT',0,y+2.984,.133,2.206,.39,rescue)
  box(cast,r-.269,y+3.349,z,.276,.262,3.269)
}

// The emergency gallery doubles as a rescue opening. A guardrail
// returns across the weather end to prevent a fall to the apron.
function escapeWalk(d:Yard,y:number,start:number,end:number,exposed:boolean) {
  const {box,mid,fine}=d
  const w=exitRight-exitLeft,v=end-start,z=(start+end)*.5
  box(floor,door,y-.206,z,w,.412,v)
  box(cast,door,y+head+.132,z,w+.692,.264,v)
  for(const s of sides){
    box(d.lip,door+(w*.5+.189)*s,y+1.691,z,.391,3.622,v)
    box(d.feature,door+1.602*s,y-.017,z,.109,.061,v-.121)
    box(rescue,door+1.911*s,y+.283,z,.199,.052,v-.157)
  }
  if(exposed){
    const u=start+.136
    box(d.service,door,y+.094,u,w,.184,.143)
    for(const j of [-1,0,1])box(rib,door+j*1.746,y+.591,u,.103,1.199,.137)
    box(weld,door,y+1.162,u,w,.1,.15)
    box(weld,door,y+.694,u,w,.079,.091)
    if(fine)for(const s of sides)box(rescue,door+1.2*s,y+1.162,u-.073,.547,.089,.039)
  }
  const n=Math.max(1,Math.round(v/7.28))
  for(let j=0;j<n;j++){
    const u=start+v*(j+.5)/n
    box(ink,door,y+head-.078,u,w,.216,.342)
    box(rescue,door,y+head-.204,u,2.564,.079,.156)
    if(!mid)continue
    for(const s of sides){
      box(rib,door+1.897*s,y+1.713,u,.177,3.453,.346)
      box(weld,door+1.926*s,y+.767,u,.218,1.472,.36)
    }
  }
}

function haulage(d:Yard,y:number,start:number,end:number,outer:boolean) {
  const {box,mid,fine}=d
  const [a,b]=cart,w=b-a,x=(a+b)*.5,v=end-start,z=(start+end)*.5
  box(floor,x,y-.248,z,w,.496,v)
  box(cast,x,y+clear+.391,z,w+1.371,.476,v)
  const skin=(u:number,p:number,q:number,h:number)=>{
    const s=u<x?-1:1
    box(d.lip,u,y+(clear+h)*.5+.067,(p+q)*.5,.651,clear-h+.247,q-p)
    // A toe plate and a sill angle close the drain at the wall. Keep
    // the opening above the crosswalk free on the inboard left side.
    if(h===0){
      box(rib,x+9.153*s,y-.116,(p+q)*.5,.321,.224,q-p)
      box(weld,x+9.167*s,y+.337,(p+q)*.5,.27,.736,q-p)
      box(d.feature,x+9.123*s,y+.555,(p+q)*.5,.208,.107,q-p-.094)
    }
  }
  skin(b+.524,start,end,0)
  if(outer)skin(a-.524,start,end,0)
  else {
    skin(a-.524,start,link[2],0)
    skin(a-.524,link[2],end,head)
    crosswalk(d,y)
    panel(d,y,-46.81)
  }

  const n=Math.max(1,Math.round(v/7.75)),pitch=v/n
  for(const s of sides){
    const track=x+7.127*s
    box(tyre,track,y-.069,z,.709,.157,v-.107)
    box(d.feature,track+s*.531,y-.022,z,.122,.069,v-.044)
    for(let i=0;i<n;i++){
      const c=start+pitch*(i+.5)
      // Recess the rack and lamps behind the 18 by 12 freight gauge.
      const u=x+9.292*s
      const ground=!outer&&s<0&&c+.401>=link[2]?head:0
      box(rib,u,y+(clear+ground)*.5,c,.481,clear-ground+.081,.721)
      box(d.feature,u-.073*s,y+9.26,c,.397,2.614,.656)
      box(d.light,u-.097*s,y+10.276,c,.371,.482,.707)
      if(!mid)continue
      box(cast,u,y+6.104,c,.512,3.514,.871)
      box(weld,u-.116*s,y+6.133,c,.307,3.134,.241)
      box(ink,x+s*5.186,y+12.278,c,1.384,.517,pitch-.401)
      box(d.light,x+s*5.186,y+12.083,c,.643,.139,pitch-.794)
      for(const j of sides)
        box(d.lip,track+j*.276,y-.029,c,.087,.096,pitch-.29)
      if(!fine)continue
      for(let k=0;k<5;k++){
        const vz=c+pitch*(k-2)*.164
        box(weld,x+8.426*s,y-.035,vz,.839,.09,.146)
      }
    }
  }
  if(outer&&mid) {
    const sign=returnWall(d,b+.215,end-8.057,-1)
    slab(sign,[0,y+4.265,5.736,1.435,.234],-.116,.204,d.service,.076,weld)
    legend(sign,'BAY B',0,y+4.265,.207,4.238,.868,d.light)
  }
}

/** The upper distance from the outer portal to the shaft belongs to
 * the hangar. The two short inner runs are part of the shaft drawing. */
export function approachHall(d:Yard,deck:Deck,outer=false) {
  const y=levels[deck],exposed=outer||deck==='lower'
  const start=exposed?mouths[deck]:rear
  haulage(d,y,start,outer?rear:cart[2],outer)
  escapeWalk(d,y,start,outer?rear:approach,exposed)
}
