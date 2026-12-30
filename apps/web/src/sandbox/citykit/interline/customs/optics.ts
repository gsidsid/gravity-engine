// The transponder posts and the overhead readers take the same two bayonet
// mounts. Dimensions here are radii of the clear housing, not metres.
import { ink, zinc, type Yard } from '../../../urban/admiralty/works'
import { metal } from '../../../port/metalwork'
import { X, Y, Z, type Axes, type Coating, type V } from '../../../vessel/geometry'
import { rim } from '../section'

const axle: Axes = [Z, X, Y]
const broadband = metal.optic(0x58c9df)
const narrow = metal.optic(0xffac46)
const violet = metal.glass(0x302b41)
const cobalt = metal.glass(0x143747)
const crown = metal.glass(0x172634)
const pupil = metal.glass(0x07111e)
const seat = metal.carbon(0x20282c)
const bronze = metal.turned(0x996442)
const anodised = metal.satin(0x455864)
const brass = metal.satin(0x775139)
const witness = metal.ceramic(0xcac5ac)

type Section = [distance: number, radius: number]

// One continuous cross section. Each rim belongs to exactly one surface.
// The dark gaps in the emitter are physical bridges in the contact carrier.
export function objective(r:Yard,x:number,y:number,z:number,b:number,warm=false) {
  const {t,mid,fine} = r
  const lamp = warm ? narrow : broadband
  const base:V = [x,y,z]
  if (!mid) {
    t.turn(seat,base,[[-b*.218,b],[b*.446,b*.959],[b*.577,b*.772]],8,axle)
    t.turn(lamp,base,[[b*.577,b*.772],[b*.577,b*.563]],8,axle)
    t.turn(crown,base,[[b*.577,b*.563],[b*.584,0]],8,axle)
    return
  }
  // Chord error below 2 mm on a full-size head. The small infrared
  // rangefinder uses a smaller thread and two fewer bays.
  const n = fine ? b>.4 ? 40 : 28 : b>.4 ? 20 : 16
  const stock = warm ? bronze : rim
  const collar = warm ? brass : anodised
  const coating = warm ? violet : cobalt
  let last: Section = [-.227,.937]
  function rimTo(m:Coating,...points: Section[]) {
    const path:[number,number][]=[last,...points].map(([u,v])=>[b*u,b*v])
    t.turn(m,base,path,n,axle)
    last=points[points.length-1]
  }
  if (fine) {
    rimTo(seat,[.115,.937],[.124,.986])
    rimTo(stock,[.169,.986])
    rimTo(ink,[.179,.946],[.222,.946])
    rimTo(collar,[.242,1],[.414,1])
    rimTo(stock,[.444,.966],[.486,.966],[.549,.939])
  } else rimTo(collar,[.443,.988],[.549,.939])
  rimTo(stock,[.628,.912],[.628,.817])
  rimTo(ink,[.581,.787],[.498,.787])
  if(fine)rimTo(zinc,[.498,.741])
  // Solid ceramic separators retain the illuminators. Sweep each bay
  // with its adjacent breaks ending at the same point on the circle.
  const outer=last[1],inner=.621
  if(fine){
    const pitch=2*Math.PI/n
    const marks = b>.4 ? 4 : 2
    for (let i=0;i<marks;i++) {
      const start=i*n/marks
      // Cut the light guide into sectors on the face. A partial lathe
      // would try to close the meridian of this zero-thickness surface.
      const end=(step:number,radius:number):V=>[
        x+b*radius*Math.cos(step*pitch), y+b*radius*Math.sin(step*pitch), z+b*.498,
      ]
      for (let step=start;step<start+n/marks;step++)
        t.face([end(step,outer),end(step+1,outer),end(step+1,inner),end(step,inner)],
          step===start?seat:lamp,Z)
      const a=(start+.5)*pitch, u=Math.cos(a),v=Math.sin(a)
      // Index stamp on the ground flat, with a fixed key on the upper seat.
      const at=(rad:number,h:number):V=>[x+b*rad*u,y+b*rad*v,z+b*h]
      t.pipe(i===1?witness:seat,at(.863,.615),at(.863,.642),b*.034,6)
    }
    last=[.498,inner]
  }else rimTo(lamp,[.498,inner])
  rimTo(seat,[.545,.594],[.545,.532])
  rimTo(ink,[.396,.502],[.396,.462])
  // Coated front element. The pupil and reflection come from the actual
  // lens profile, so a highlight follows the viewing direction.
  rimTo(coating,[.479,.406])
  if(fine)rimTo(crown,[.542,.317],[.588,.221])
  rimTo(pupil,[.619,0])
}
