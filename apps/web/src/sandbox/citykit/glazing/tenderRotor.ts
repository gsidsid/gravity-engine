import type { Airframe } from '../../view/airframe'
import { type V, type Coating, add, mul, tau, Y, Z } from '../../vessel/geometry'
import { flightPaint as p } from '../../vessel/paint'
import { boot, ceramic, eroded, forged, hands, shoe, tangent, vertical, witness } from './tenderTools'

type Course = [height: number, radius: number]
const inlet: Coating = [0x252d30, .634, .42]
const oxidised: Coating = [0x655345, .597, .611]
const liner: Coating = [0x242726, .6, .539]
const hot: Coating = [0x9abbb6, .26, 8]

// Dimensions on the blade and the bell are fractions of fan radius.
// Preserve the plane sampled by light/craft. The induction rotor blurs
// below the fixed inlet guides, while the latter carry the bearing load.
function stage(g: Airframe, centre: V, radius: number) {
  const n = g.fine ? 48 : 20
  const xyz = (x: number, y: number, z: number): V =>
    [centre[0]+x*radius, centre[1]+y*radius, centre[2]+z*radius]
  const point = (a: number, r: number, h: number) => xyz(r*Math.sin(a), h, r*Math.cos(a))
  const turn = (m: Coating, rows: Course[], steps = n, start = 0, end = tau) =>
    g.turn(m,centre,rows.map(([h,r]):Course=>[h*radius,r*radius]),steps,vertical,start,end)
  return { g, centre, radius, n, xyz, point, turn }
}
type Stage = ReturnType<typeof stage>

// A replaceable stainless leading edge over the dark heated duct. The
// eight sectors have real cut ends and a recessed land between their ends.
// The two leading shoes have a yellow inspection witness at the lock.
function bell(b: Stage, hand: number) {
  const { g, n, point, turn, radius } = b
  if (!g.fine) {
    // Without rolled panel returns the thinner cowl has no inward-facing
    // skin. A sprung outer land traps the edge of the upper cladding.
    turn(shoe,[[.451,.895],[.518,.984],[.553,.957],[.623,.884],[.619,.802],[.569,.724]])
    turn(inlet,[[.569,.724],[.413,.664],[.216,.649]])
    return
  }
  turn(inlet,[[.484,.897],[.516,.956],[.551,.949],[.599,.873],[.594,.791],
    [.539,.71],[.431,.669],[.325,.654],[.211,.647]])
  const width = tau/8
  for (let j=0;j<8;j++) {
    const a = (j+.5)*width
    const colour = j===1||j===2 ? eroded : j===(hand>0?6:5) ? forged : shoe
    turn(colour,[[.53,.947],[.558,.961],[.592,.932],[.625,.876],
      [.627,.813],[.607,.767],[.561,.721],[.547,.722]],n/8,a-width/2+.006,a+width/2-.006)
    // Flush shouldered pin in a circular black bush on each service joint.
    for (const t of [a-.318,a+.318]) {
      const q=point(t,.842,.6262)
      g.turn(boot,q,[[-.011*radius,.013*radius],[.0027*radius,.013*radius],
        [.0027*radius,.008*radius]],7,vertical)
      g.turn(p.zinc,q,[[-.004*radius,.009*radius],[.0034*radius,.009*radius],
        [.0034*radius,0]],6,vertical)
    }
    if (j===1||j===2||j===5) {
      const t = a+hand*.167
      turn(j===5?ceramic:witness,[[.607,.894],[.628,.872],[.63,.815],[.603,.758]],2,t-.022,t+.022)
    }
  }
  // Abradable liner and the tip clearance cut. Both look inward.
  turn(forged,[[.362,.651],[.344,.646],[.304,.644],[.292,.652]])
  turn(boot,[[.278,.651],[.27,.644],[.24,.643],[.22,.651]])
}

// Guide vane sections, leading edge first. The curved keel rolls from
// positive incidence at the root towards a thinner, swept outer tip.
// These are stationary foils, separated from the rotating disc below.
function guide(b: Stage, a: number, hand: number) {
  const { g, radius, point } = b
  const profile = g.fine
    ? [[-.53,0],[-.431,.109],[-.214,.159],[.193,.125],[.536,.011],
      [.454,-.034],[.105,-.044],[-.384,-.083]]
    : [[-.55,.03],[-.19,.133],[.53,0],[-.24,-.079]]
  const sections = (g.fine?[0,.23,.66,1]:[0,1]).map(u=>{
    const theta=a+hand*(.119*u+.156*u*u)
    const radialStation=.133+.57*u
    const centre=point(theta,radialStation,.35+.089*u+.023*u*u)
    const c=(.119-.036*u)*radius
    const pitch=hand*(.627-.359*u), s=Math.sin(pitch), k=Math.cos(pitch)
    const t=tangent(theta)
    const chord=add(mul(t,k),mul(Y,s)), normal=add(mul(t,-s),mul(Y,k))
    const ring=profile.map(([x,y])=>add(centre,add(mul(chord,x*c),mul(normal,y*c))))
    return {ring,chord,normal}
  })
  for(let j=1;j<sections.length;j++){
    const near=sections[j-1],far=sections[j]
    for(let i=0;i<profile.length;i++){
      const next=(i+1)%profile.length
      const [x,y]=profile[i],[u,v]=profile[next]
      const outward=add(mul(near.chord,y-v),mul(near.normal,u-x))
      const material=i===0||i===profile.length-1?shoe:x>u?inlet:i===1?forged:p.tungsten
      g.face([near.ring[i],near.ring[next],far.ring[next],far.ring[i]],material,outward)
    }
  }
}

function spindle(b: Stage, hand: number) {
  const {g,n,turn,radius,point}=b
  // The horizontal reflective annulus is the moving stage. Its two edges
  // key behind the abradable shroud and the oiled hub, never into the inlet.
  turn(p.shadow,[[.225,.654],[.225,.148]])
  const blades = radius>2?9:7
  for(let k=0;k<blades;k++) guide(b,k*tau/blades+hand*.119,hand)
  const steps=g.fine?32:14
  turn(inlet,[[.201,.185],[.231,.205],[.285,.205],[.309,.181],[.41,.181],
    [.441,.154],[.455,.124],[.457,0]],steps)
  if(g.fine){
    turn(forged,[[.258,.204],[.263,.211],[.28,.211],[.291,.194]],steps)
    turn(p.zinc,[[.401,.176],[.416,.18],[.439,.16],[.445,.14]],steps)
    for(let i=0;i<8;i++){
      const a=tau*i/8+.37
      turn(shoe,[[.434,.15],[.456,.154],[.476,.129],[.475,.086],[.458,.077],[.442,.081]],
        n/8,a-.299,a+.299)
    }
  }
  turn(forged,[[.434,.091],[.463,.101],[.499,.084],[.524,.053],[.528,.028],[.526,0]],steps)
  if(g.fine){
    turn(boot,[[.494,.081],[.507,.078],[.512,.067]],steps)
    // Axial index on the fixed inspection cap, visible between guide vanes.
    for (const s of hands) {
      const t=s>0?.067:.251
      turn(witness,[[.501,.074],[.523,.062],[.533,.023],[.519,.024]],2,t,t+.101)
    }
    const q=point(0,0,.526)
    g.turn(p.tungsten,q,[[-.011*radius,.015*radius],[.005*radius,.015*radius],
      [.005*radius,0]],8,vertical)
  }
}

// The hot diffuser is deeper than the steering cascade. Its insulated
// centre, vanes and lip break up the view of the thermal layer from below.
function discharge(b: Stage, hand: number) {
  const {g,turn,xyz,radius}=b
  const lip:Course[]=[[-.36,.651],[-.534,.682],[-.606,.709],[-.631,.766],[-.612,.811]]
  if(g.fine)lip.push([-.56,.859])
  else lip.push([-.586,.893],[-.551,.931],[-.497,.913])
  turn(forged,lip)
  turn(hot,[[-.406,.108],[-.406,.665]],g.fine?36:18)
  turn(liner,[[-.403,0],[-.493,.068],[-.509,.123],[-.43,.156],[-.37,.16]],g.fine?24:10)
  if(g.fine){
    turn(oxidised,[[-.45,.68],[-.537,.667],[-.566,.703]])
    turn(boot,[[-.583,.711],[-.619,.712],[-.639,.736],[-.627,.779]])
    for(let i=0;i<12;i++){
      const a=i*tau/12
      const inner=b.point(a,.113,-.458),outer=b.point(a+.186*hand,.701,-.453)
      g.beam(i%3?liner:oxidised,inner,outer,.086*radius,.028*radius)
    }
  }
  const pitch=.179*hand,s=Math.sin(pitch),c=Math.cos(pitch)
  const chord:V=[s,-c,0],rise:V=[c,s,0]
  for(let j=-2;j<=2;j++){
    const x=.236*j, h=Math.sqrt(.736*.736-x*x)
    const o=xyz(x,-.609,0)
    if(g.fine){
      // Stagger the two lands so the lip of the last leaf is visible.
      g.loft(liner,[[-h*radius,.047*radius,.012*radius,0],
        [0,.087*radius,.016*radius,0],[h*radius,.047*radius,.012*radius,0]],o,[Z,chord,rise])
      for(const e of hands)g.pipe(oxidised,xyz(x,-.609,e*(h-.067)),xyz(x,-.609,e*(h+.017)),.038*radius,8)
      g.box(forged,add(o,mul(chord,.073*radius)),[h*radius*.681,.031*radius,.033*radius],0,[Z,chord,rise])
    }else g.box(liner,o,[2*h*radius,.137*radius,.034*radius],0,[Z,chord,rise])
  }
}

export function tenderStage(g: Airframe, centre: V, radius: number, hand: number) {
  const b=stage(g,centre,radius)
  bell(b,hand)
  spindle(b,hand)
  discharge(b,hand)
}
