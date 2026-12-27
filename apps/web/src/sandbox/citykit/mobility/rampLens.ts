import type { Works } from '../../port/kit'
import { metal } from '../../port/metalwork'
import { type V, Z } from '../../vessel/geometry'

const optic=[metal.optic(0xff3526),metal.optic(0xffb736),metal.optic(0x38ed97)]
const core=[metal.optic(0xff6c54),metal.optic(0xffdd85),metal.optic(0x91ffbc)]
const solder=metal.turned(0x847e72)
const arrowGlass=metal.optic(0x16815a)

// The metal lip and the coloured rib stay readable in full daylight.
// The stop and caution positions use concentric bull's-eyes. A release
// onto the belt has a cast chevron rather than a plain through light.
export function insert(g:Works,color:number,arrow:number){
  const t=g.g
  t.pipe(solder,[0,0,.504],[0,0,.722],.329,20,.322)
  t.pipe(arrow?arrowGlass:optic[color],[0,0,.686],[0,0,.759],.309,20,.287)
  if(!arrow){
    t.pipe(core[color],[0,0,.742],[0,0,.776],.202,16,.176)
    return
  }
  const p=(x:number,y:number):V=>[x*arrow,y,.793]
  const outline=[p(-.181,-.169),p(-.026,-.169),p(.195,0),
    p(-.026,.169),p(-.181,.169),p(.031,0)]
  const [a,b,c,d,e,f]=outline
  t.face([a,b,c,f],core[color],Z)
  t.face([f,c,d,e],core[color],Z)
  for(let i=0;i<outline.length;i++){
    const q=outline[i],r=outline[(i+1)%outline.length]
    t.face([q,r,[r[0],r[1],.743],[q[0],q[1],.743]],optic[color],
      [(r[1]-q[1])*arrow,(q[0]-r[0])*arrow,0])
  }
}
