import { type Camp, amber, black, flange, gasket, oxide, rubbed, zinc } from '../../../urban/fleet/bodyworkCampFrame'
import { type V,Y } from '../../../vessel/geometry'
import { iron, seal, steel, sides } from '../../../urban/fleet/schedule'
import { metal, formedTube } from '../../../port/metalwork'
import { insert, pin, top } from './form'

const walk=metal.grate(0x655e50)
const woven=metal.cord(0x776444)
const bronze=metal.satin(0x967447),coal=metal.carbon(0x454548)
const perch=metal.grit(0x354146)

// An optical survey head folds into the protection of the load hoop.
// The indexing detent, upper clamp and both tie straps travel with the
// instrument. The sample bags are kept clear of the sparewheel clamp.
export function pickupBed(v:Camp){
  const {t,mid,fine}=v
  t.box(iron,[-.574,1.824,-.871],[.337,.171,.173])
  t.box(v.paint,[-.576,1.84,-.93],[.286,.132,.112])
  t.pipe(steel,[-.574,1.854,-.936],[-.574,1.958,-.936],.09,mid?12:8)
  t.pipe(black,[-.574,1.943,-.936],[-.574,1.996,-.936],.117,mid?16:8)
  if(!mid)return
  for(const s of sides){
    // Steel grille uprights under the crossbar, clear of the cab glass.
    const x=s*.729
    t.beam(zinc,[x,1.136,-.723],[x,1.828,-.795],.044,.048)
    t.box(iron,[x,1.808,-.838],[.093,.096,.093])
    t.box(woven,[s*.32,1.438,-.829],[.507,.054,.061])
    // Tailgate heel folds into the last load-bay upright. The outer
    // box section stays outboard of both existing gate latch points.
    t.box(flange,[s*.863,1.33,-2.645],[.094,.323,.087])
    t.box(zinc,[s*.819,1.448,-2.676],[.192,.039,.049])
    t.box(steel,[s*.529,1.404,-2.641],[.196,.042,.066])
    if(fine) {
      t.pipe(iron,[s*.858,1.313,-2.678],[s*.858,1.313,-2.709],.027,6)
      t.pipe(seal,[s*.819,1.446,-2.69],[s*.819,1.446,-2.719],.012,8)
    }
  }
  // Spare is clamped flat. Keep the tread cheeks broad at distance.
  const count=fine?22:12
  for(let j=0;j<count;j++) {
    const a=2*Math.PI*j/count,x=Math.cos(a),z=Math.sin(a)
    t.box(gasket,[.271+.443*x,1.3,-1.744+.443*z],[.061,.166,fine?.074:.119],0,
      [[x,0,z],Y,[-z,0,x]])
  }
  t.pipe(steel,[.271,1.427,-1.744],[.271,1.493,-1.744],.067,6)
  if(!fine)return
  for(const s of sides) {
    const z=-1.744+.314*s
    t.box(iron,[.267,1.16,z],[.883,.083,.074])
    t.box(oxide,[.644,1.198,z],[.084,.097,.094])
    pin(v,[.644,1.246,z],top,.017)
  }
  t.beam(bronze,[.196,1.476,-1.769],[.349,1.476,-1.72],.032,.031)
  for(let j=0;j<4;j++) {
    const x=-.373+j*.126
    t.pipe(iron,[x,1.794,-.851],[x,1.794,-.887],.03,9)
  }
}


// A second ram is folded beside the return boom. The hose pair crosses
// the pin on a guide, passing down to the pressure locker behind the cab.
// Opposite it, an open service tray has formed lips and two lift shackles.
export function carrierBed(v:Camp){
  const {t,mid,fine}=v
  const x=-.103
  t.pipe(flange,[x,2.72,-.714],[x,2.72,-2.116],.107,mid?16:8)
  t.pipe(rubbed,[x,2.72,-2.071],[x,2.72,-2.759],.069,mid?16:8)
  for (const z of [-.807,-2.647]){
    t.box(iron,[-.224,2.721,z],[.393,.144,.16])
    t.pipe(v.spare,[x,2.708,z-.066],[x,2.708,z+.064],.131,mid?12:8)
  }
  t.box(perch,[.679,2.446,-1.687],[.919,.11,1.687])
  if(!mid)return
  insert(v,walk,[.691,2.509,-1.715],top,.811,1.538,.039,.046)
  for(const s of sides){
    const z=-1.706+s*.744
    t.box(zinc,[.676,2.504,z],[.928,.094,.067])
    t.box(steel,[.681+s*.417,2.506,-1.716],[.051,.089,1.553])
    // Keeper tabs retain the outer track of the sliding shutter.
    t.box(flange,[1.224,1.898,-1.669+s*1.151],[.149,1.037,.132])
    t.box(iron,[1.293,1.898,-1.676+s*1.152],[.063,1.004,.053])
    t.box(v.white,[1.317,1.92,-1.67+s*1.151],[.031,.219,.023])
    if(!fine)continue
    t.pipe(black,[x,2.72,z-.053],[x,2.72,z+.04],.117,12)
    const u=.674+s*.391
    formedTube(t,zinc,[
      [u,2.453,-1.868],[u,2.622,-1.868],[u,2.622,-1.553],[u,2.452,-1.553],
    ],.022,.051,8)
    for(const a of [-.22,.22])t.pipe(iron,[u,2.473,-1.71+a],[u,2.558,-1.71+a],.031,6)
    const p:V=[-.192,2.961,-1.163+s*.351]
    t.box(flange,p,[.233,.106,.091])
    t.pipe(zinc,[p[0],p[1],p[2]],[p[0],p[1]+.085,p[2]],.027,6)
  }
  t.box(coal,[1.191,2.373,-1.668],[.143,.139,2.398])
  t.box(rubbed,[1.262,2.373,-1.666],[.033,.053,2.118])
  for(const z of [-2.53,-.801]){
    t.box(amber,[1.271,2.371,z],[.033,.074,.159])
    t.box(steel,[-.102,2.706,z],[.249,.183,.069])
  }
  if(!fine)return
  for(let j=0;j<2;j++) {
    const u=-.109+j*.068
    formedTube(t,gasket,[
      [u,2.409,-.616],[u,2.953,-.616],[u,2.953,-1.848],[u,2.742,-1.848],
    ],.021,.061,9)
    t.pipe(steel,[u,2.758,-1.848],[u,2.847,-1.848],.032,12)
    t.pipe(oxide,[u,2.405,-.616],[u,2.518,-.616],.031,8)
  }
  t.pipe(steel,[-.748,2.793,-3.063],[-.748,2.792,-2.696],.041,8)
  t.box(oxide,[-.756,2.783,-2.76],[.114,.121,.291])
}
