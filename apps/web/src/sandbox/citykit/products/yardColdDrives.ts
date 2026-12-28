import { metal } from '../../port/metalwork'
import { type V } from '../../vessel/geometry'
import { bell, brass, ceramic, fore, joint, lip, steel, type Vessel } from './exhibit'
import { graphite, nickel, oxide, soot, tool } from './yardTooling'

/** A cold showroom bell. The throat closes onto an insulated transport
 * plug. Each jacket overlaps the pressure case at its leading return and
 * each guide penetrates the clamp below it. Nothing in the engine glows. */
export function coldDrive(p:Vessel,at:V,r:number,line:3|5|6){
  bell(p,at,r)
  const {t,detail}=p
  const hot=line===6,arc=line===5
  const casing=hot?metal.satin(0x675343):arc?metal.satin(0x655f62):metal.satin(0x485756)
  const count=hot?8:arc?6:10
  const turns=detail>1?36:detail?24:16
  // Two broad ribs shoulder the drive into the tail bulkhead.
  t.band(graphite,at,-.219*r,.067*r,1.059*r,.798*r,0,turns,fore)
  t.band(casing,at,-.148*r,-.045*r,1.133*r,.981*r,0,turns,fore)
  if(!detail)return
  t.turn(soot,at,[[-1.035,.917],[-.687,.736],[-.442,.647],[-.488,.599],[-.641,.626],
    [-1.035,.833],[-1.035,.917]].map(([z,x]):[number,number]=>[z*r,x*r]),turns,fore)
  t.band(oxide,at,-1.048*r,-1.009*r,.892*r,.821*r,0,turns,fore)
  const sleeve=hot?ceramic:arc?steel:p.colour
  for(let i=0;i<count;i++){
    const a=(i+.5)*2*Math.PI/count
    const normal:V=[Math.cos(a),Math.sin(a),0]
    const f=tool(p,at,[-normal[1],normal[0],0],[0,0,1],normal)
    const w=r*(hot?.57:arc?.657:.443)
    // Replaceable outer heat shoes. The visible scallop follows the
    // thrust axis, leaving the darker wound composite in each gap.
    const proud=arc?1.151:hot?1.162:1.123
    t.loft(i%3===0?casing:sleeve,[
      [1.031*r,w*.53,.247*r,.048*r],[proud*r,w*.5,.202*r,.039*r],
      [(proud+.044)*r,w*.403,.161*r,.028*r]],f.point(0,-.719*r,0),f.die)
    const h=r*(proud+.044)
    f.pad(soot,0,-.726*r,w*.656,.178*r,h-.024,h+.019)
    f.pad(i%2?nickel:p.accent,0,-.736*r,w*.479,.065*r,h+.011,h+.036)
    f.pad(hot?brass:lip,0,-.241*r,w*.358,.357*r,r*1.047,r*1.145)
    if(detail>1){
      f.pad(graphite,0,-.258*r,w*.235,.251*r,r*1.126,r*1.166)
      f.bolt(0,-.197*r,r*1.166,.036*r)
      // Heel of the ceramic lining is buried in the machined cone.
      // The short throat vanes leave a clear dark central aperture.
      t.loft(i%2?casing:oxide,[
        [-.965*r,.028*r,.066*r,.013*r,0,.804*r],
        [-.633*r,.023*r,.049*r,.008*r,0,.612*r]],at,[[0,0,1],f.frame[0],normal])
    }
  }
}
