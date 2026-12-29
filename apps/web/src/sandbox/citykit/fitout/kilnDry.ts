import { metal } from '../../port/metalwork'
import { X,Y,Z,type V } from '../../vessel/geometry'
import { brass, felt, gun, hands, iron, nickel, oxide, seal, steel } from './supportsKit'
import type { Run } from './traversePlan'

const sienna=metal.enamel(0x985638), zinc=metal.satin(0x7f8177)
const clayskin=metal.grit(0x91735a), dust=metal.grit(0x695342)
const ochre=metal.enamel(0xa47b3b), braid=metal.elastic(0x463e39)
const alert=metal.optic(0x995122)

// Cold side of the extraction hood. The axial screen slides out along
// the rail. The fines pocket below and to the left can be emptied
// separately. Two square bearing dogs clamp it into the folded skirt.
function hopper(a:Run,z:number){
  const {box,t}=a
  const h=a.h+.074,x=-2.093
  t.loft(sienna,[
    [h-1.344,.232,.228,.029],
    [h-1.296,.232,.228,.029],
    [h-1.075,.446,.365,.058],
    [h-.941,.446,.365,.058],
  ],[x,0,z],[Y,Z,X])
  box(iron,x,h-1.321,z,.548,.084,.517)
  box(zinc,x,h-1.38,z,.46,.079,.368)
  box(iron,x,h-1.435,z,.329,.065,.254)
  for(const k of hands){
    box(iron,x+k*.226,h-1.349,z+.006,.071,.149,.317)
    box(brass,x+k*.228,h-1.351,z+.173,.037,.052,.073)
  }
  box(gun,x,h-1.401,z+.168,.115,.069,.175)
  box(ochre,x,h-1.399,z+.262,.328,.058,.069)
}

// Projecting pleats have real openings and an overhanging top shutter.
// The leading edge of the lower pair carries the highest dust load.
function pleats(a:Run,z:number){
  const {t,box,h}=a
  const x=-1.507
  box(iron,x,h-.748,z+.513,1.322,.769,.238)
  box(felt,x,h-.751,z+.627,1.213,.661,.087)
  for(let i=0;i<7;i++){
    const y=h-.46-.089*i
    const p=(u:number,r:number,d:number):V=>[x+u,y+r,z+d]
    const l=p(-.594,-.071,.77),r=p(.594,-.071,.77)
    t.face([p(-.594,.009,.661),p(.594,.009,.661),r,l],i<4?zinc:i===4?clayskin:dust,[0,1,1])
    t.face([l,r,p(.594,-.092,.75),p(-.594,-.092,.75)],i%2?steel:clayskin,[0,-1,1])
    t.face([p(-.594,-.092,.75),p(.594,-.092,.75),p(.594,-.013,.664),p(-.594,-.013,.664)],gun,[0,-1,-1])
  }
  for(const s of hands){
    const u=x+s*.622
    box(s>0?oxide:gun,u,h-.744,z+.678,.085,.844,.223)
    box(steel,u,h-.723,z+.78,.033,.71,.047)
    for(const k of hands)t.pipe(nickel,[u,h-.749+k*.314,z+.776],[u,h-.749+k*.314,z+.822],.028,6)
  }
  box(gun,x,h-.351,z+.661,1.367,.064,.307)
  box(zinc,x,h-.328,z+.796,1.215,.047,.061)
  box(dust,x-.094,h-1.074,z+.662,1.071,.078,.119)
  box(iron,x-.084,h-1.118,z+.719,.979,.046,.048)
  box(iron,x+.211,h-.749,z+.769,.052,.753,.037)

  // Differential pressure test point on the bulkhead.
  const u=-2.363,y=h-.706
  box(iron,u,y,z+.519,.284,.562,.12)
  box(ochre,u,y+.196,z+.576,.19,.048,.052)
  t.turn(steel,[u,y,z],[[.569,.102],[.637,.102],[.658,.089],[.658,.068],[.619,.068]],12,[Z,X,Y])
  t.pipe(seal,[u,y,z+.557],[u,y,z+.63],.073,10)
  box(brass,u,y,z+.633,.102,.027,.043)
  box(clayskin,u,y-.167,z+.586,.114,.056,.046)
}

// A trolley under the top rail and a separately looped motor harness.
// The high end terminates on the existing right-side cable tray.
function traveler(a:Run,z:number){
  const {t,h,box}=a
  const x=.371
  for(const s of hands){
    const q=x+s*.227
    box(iron,q,h-.523,z+.281,.077,.389,.224)
    t.pipe(gun,[q,h-.448,z+.258],[q,h-.448,z+.449],.105,10)
    t.pipe(brass,[q,h-.448,z+.437],[q,h-.448,z+.461],.046,8)
  }
  box(gun,x,h-.7,z+.138,.712,.222,.561)
  box(ochre,x,h-.74,z+.422,.614,.094,.066)
  box(zinc,x,h-.849,z+.096,.442,.129,.371)
  box(iron,x,h-.943,z+.122,.334,.142,.311)
  for(const s of hands)box(steel,x+s*.177,h-.939,z+.117,.072,.164,.231)
  // Copper loops have catenary sag below the carriage. Slide the
  // endpoints into the compression glands before the terminal plate.
  const x0=x+.076,x1=2.509,L=x1-x0
  for(let i=0;i<2;i++){
    const dz=z-.163+.114*i
    const span:[number,number,number,number,number,number][]=[]
    for(let j=0;j<=10;j++){
      const k=.2*j-1
      const sag=(.588-.117*i)*(Math.cosh(1.07)-Math.cosh(k*1.07))/(Math.cosh(1.07)-1)
      const r=i?.029:.042
      span.push([x0+L*j/10,r*(1+.41*k*k),r,r*.58,h-.683-sag,dz])
    }
    t.loft(i?braid:seal,span)
  }
  box(iron,x0,h-.666,z-.109,.171,.223,.306)
  box(steel,x0+.068,h-.677,z-.106,.061,.183,.264)
  box(gun,x1,h-.549,z-.103,.434,.468,.344)
  box(steel,x1-.136,h-.675,z-.146,.187,.194,.354)
  box(iron,x1-.214,h-.68,z-.123,.117,.241,.286)
  box(nickel,x1-.166,h-.329,z+.003,.123,.137,.413)

  // Two shielded emergency markers. The inclined luminous surfaces
  // start in the socket. No scene light, beacon sprite or shadow map.
  const u=1.937,y=h-.669
  box(gun,u,y,z+.114,.528,.326,.468)
  box(oxide,u,y-.057,z+.337,.473,.204,.086)
  box(iron,u,y+.029,z+.403,.487,.057,.163)
  for(const s of hands){
    const l=u+s*.101
    t.face([[l-.069,y-.11,z+.376],[l+.069,y-.11,z+.376],
      [l+.069,y-.071,z+.414],[l-.069,y-.071,z+.414]],alert,[0,-1,1])
    box(steel,u+s*.194,y-.07,z+.391,.04,.156,.119)
  }
  box(iron,u,y-.131,z+.387,.422,.053,.095)
  box(iron,u,y-.07,z+.408,.026,.159,.069)
}

export function filterRail(a:Run,station:number){
  // Place the hoist toward the outer edge of its ceiling bay so that
  // the whole light blade remains visible beneath the drop-out bowl.
  const z=station+.322
  const {box,h,fine}=a
  // The beam is a rolled section. Its centre web attaches at both
  // service lines, outside the shop lights and the lift indicator.
  box(zinc,.816,h-.323,z,3.862,.109,.527)
  box(iron,.821,h-.448,z,3.746,.227,.086)
  box(sienna,.847,h-.563,z,3.713,.084,.429)
  box(gun,2.708,h-.349,z,.762,.466,.595)
  box(iron,-2.527,h-.428,z,1.147,.502,.842)
  box(oxide,-1.641,h-.726,z,1.792,.698,1.024)
  box(felt,-1.474,h-.745,z+.488,1.177,.543,.189)
  if(!fine){
    box(sienna,-2.113,h-1.089,z,.693,.448,.68)
    box(gun,.371,h-.772,z+.119,.684,.354,.536)
    return
  }
  // Reinforced saddle and two span hangers give a direct load path
  // to the slab beside the duct. Leave the blower side accessible.
  for(const x of [-1.941,-.889,1.604]){
    box(iron,x,h-.054,z,.266,.136,.519)
    box(nickel,x,h-.263,z,.089,.412,.141)
    box(gun,x,h-.329,z,.193,.19,.231)
  }
  box(steel,-2.387,h-.426,z+.309,.189,.496,.346)
  box(iron,-1.313,h-.421,z-.534,.074,.272,.157)
  // A hinged second-stage screen drops out below the coarse face.
  // Keep the handle short of the dust bowl and its retaining dogs.
  const bx=-1.211,by=h-1.087
  box(iron,bx,by,z-.028,.803,.073,.715)
  box(zinc,bx,by-.031,z-.021,.723,.051,.644)
  box(felt,bx-.038,by-.058,z-.036,.476,.036,.497)
  for(let j=0;j<4;j++)box(dust,bx-.211+.114*j,by-.082,z-.036,.061,.034,.527)
  for(const k of hands){
    box(iron,bx+.254,by-.067,z+.18*k,.089,.08,.072)
    box(steel,bx+.254,by-.111,z+.18*k,.056,.056,.044)
  }
  box(ochre,bx+.254,by-.128,z+.009,.048,.045,.425)
  hopper(a,z)
  pleats(a,z)
  traveler(a,z)
}
