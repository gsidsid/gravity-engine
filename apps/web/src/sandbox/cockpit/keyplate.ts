import { overhead, caution } from './regions'
import { Panel, p, type Bed, type V } from './fabrication'
import { contacts } from '../flightdeck/selectors'

// One manufacturing datum for the casting, cap edges and lit faces.
const field = overhead.depth * 2 * Math.tan(.54)
const width = overhead.width * field * 16/9
const height = overhead.height * field
const centre = (.5 - overhead.top - overhead.height/2)*field
export const pitch = width/contacts.length
export const cap = { width:pitch-.005, height:height-.003, y:centre, depth:overhead.depth }
export const station = (i:number) => pitch*(i+.5)-width/2
export const railFace = {width,height:field*caution.height,y:(.5-caution.top-caution.height/2)*field}

export function keyplate(bed:Bed) {
  const origin:V = [0,centre,-cap.depth]
  const plate = new Panel(bed,origin)
  // A deep return under the header keeps the housing attached when the
  // observer looks up past the reading lights or leaves the seat.
  plate.box(p.gasket,0,height*.62,-.04,width+.018,height+.04,.05,.007)
  plate.box(p.seal,0,height*.95,-.016,width-.002,.027,.006,.002)
  plate.box(p.carbon,0,height*.95,-.013,width-.007,.022,.002,.0008)
  plate.box(p.shell,0,0,-.016,width+.026,height+.014,.022,.005)
  plate.box(p.gunmetal,0,0,-.006,width+.023,height+.01,.006,.002)
  plate.box(p.recess,0,0,-.004,width+.002,height+.002,.003,.001)
  const y=railFace.y-centre,h=railFace.height
  plate.box(p.shell,0,y,-.017,width+.022,h+.014,.023,.004)
  plate.box(p.gunmetal,0,y,-.006,width+.02,h+.009,.005,.0015)
  plate.box(p.recess,0,y,-.003,width+.003,h+.002,.003,.001)
  for(const side of [-1,1]){
    for(const y of [-.014,.014])plate.bolt(side*(width/2+.006),y,-.003,.0024)
    plate.bolt(side*(width/2+.0055),y,-.003,.0023)
  }
  for(let i=0;i<contacts.length;i++){
    const x=station(i)
    plate.box(p.keeper,x,0,-.002,pitch-.001,height+.0002,.003,.001)
    plate.box(p.graphite,x,0,-.0015,cap.width+.0015,cap.height+.0015,.0028,.0007)
  }
}
