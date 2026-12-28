import { type Car, sides, steel, iron, seal } from '../../../urban/fleet/schedule'
import { X,Y,Z } from '../../../vessel/geometry'
import { black, casting, edge, hem, panel } from './die'

// The bumper and headlamp pods share this transverse aluminium pressing.
// The pressed legs below it isolate a pair of cooling slots from the central
// radiator. Each slot has its own black shield ahead of the painted wing.
export function hireValance(b:Car) {
  const { t, mid, fine } = b
  casting(b,1,b.ink,[
    [.328,1.711,.518,.139,.038],[.157,1.737,.516,.123,.041],
    [.064,1.694,.504,.101,.029],[.042,1.608,.496,.074,.022],
  ])
  if (!mid) return
  casting(b,1,iron,[
    [.142,.812,.506,.106,.029],[.047,.758,.502,.088,.021],[.031,.714,.501,.059,.017],
  ])
  for(const s of sides) {
    const at = (x:number) => s*x
    t.beam(black,[at(.511),.472,2.386],[at(.637),.251,2.385],.071,.059,.013)
    t.beam(b.ink,[at(.505),.478,2.406],[at(.642),.255,2.397],.046,.041,.009)
    t.beam(iron,[at(.835),.471,2.368],[at(.824),.312,2.372],.069,.085,.016)
    // Shoulder offset follows the tapered top edge of the intake.
    casting(b,1,seal,[
      [.119,.216,.367,.181,.044,at(.72)],[.072,.201,.37,.159,.034,at(.721)],
    ])
    for(let j=0;j<3;j++) {
      const y=.321+.052*j
      t.beam(panel,[at(.673-.026*j),y,2.377],[at(.821),y,2.382],.023,.026,.004)
    }
    // Duct covers run on the actual downward pitch of the bonnet beads.
    // A turned-up metal lip covers the rear edge of each air exit.
    t.loft(black,[
      [1.385,.052,.012,.008,at(.587),.891],[1.422,.073,.019,.009,at(.584),.889],
      [1.61,.065,.02,.011,at(.571),.879],[1.657,.032,.011,.008,at(.565),.878],
    ],[0,0,0],[Z,X,Y])
    for(let j=0;j<3;j++) {
      const z=1.443+j*.068, y=.905-.0035*j, x=.585-j*.005
      t.beam(iron,[at(x-.066),y,z],[at(x+.061),y+.002,z+.022],.028,.033,.005)
      if (fine) t.beam(edge,[at(x-.056),y+.014,z-.008],[at(x+.051),y+.016,z+.011],.007,.009)
    }
    if (!fine) continue
    for (const x of [.134,.314]) {
      t.pipe(black,[at(x),.504,2.411],[at(x),.504,2.422],.015,10)
      t.pipe(steel,[at(x),.504,2.42],[at(x),.504,2.425],.009,6)
    }
    hem(b,edge,[[at(.688),.284,2.397],[at(.789),.284,2.397],[at(.85),.345,2.393]],.012,.012)
  }
}


// The two hangers on each door run past the edges of the opening. Stop
// shoes at the ends of this rail register with the outside hanger when
// the leaf travels 865 mm. The illuminated header stays fixed below.
export function shuttleTrack(b:Car) {
  const { t, mid, fine } = b
  if (!mid) return
  for (const s of sides) {
    const at = (x:number) => s*x
    t.loft(iron,[
      [-1.739,.049,.031,.019,at(.934),2.309],
      [-1.573,.086,.065,.026,at(.961),2.326],
      [-.988,.086,.065,.026,at(.973),2.326],
      [.988,.086,.065,.026,at(.973),2.326],
      [1.573,.086,.065,.026,at(.961),2.326],
      [1.739,.049,.031,.019,at(.934),2.309],
    ],[0,0,0],[Z,X,Y])
    t.box(seal,[at(1.052),2.352,0],[.035,.044,3.175],.009)
    t.box(steel,[at(1.062),2.373,0],[.026,.014,3.118],.004)
    // A centre bulb seal separates the two sliding glass cassettes.
    t.beam(black,[at(1.042),.909,0],[at(.959),2.225,0],.061,.055,.011)
    for (const q of sides) {
      const end=1.576*q
      t.box(black,[at(1.032),2.322,end],[.117,.118,.117],.022)
      t.box(b.accent,[at(1.078),2.308,end],[.041,.073,.093],.011)
      // The retaining bracket ties the cantilevered end into the cantrail.
      t.beam(panel,[at(.791),2.317,q*1.445],[at(1.021),2.327,q*1.429],.087,.069,.011)
      // Low contrast threshold warning rail, trapped under both stiles,
      // with a replaceable reflector insert. Keep each half on its leaf.
      t.box(black,[at(.996),1.236,q*.446],[.052,.069,.811],.013)
      t.box(edge,[at(1.021),1.24,q*.448],[.014,.044,.716],.004)
      t.box(b.accent,[at(1.028),1.237,q*.454],[.007,.018,.575])
      if(!fine)continue
      for(const z of [.088,.795]){
        t.box(iron,[at(1.022),1.239,q*z],[.038,.083,.064],.009)
        t.pipe(steel,[at(1.037),1.24,q*z],[at(1.047),1.24,q*z],.011,6)
      }
      t.pipe(edge,[at(1.089),2.307,end],[at(1.105),2.307,end],.014,6)
      for(const z of [.305,.648]){
        t.box(iron,[at(1.053),2.335,q*z],[.039,.097,.053],.009)
        t.pipe(steel,[at(1.065),2.36,q*z],[at(1.079),2.36,q*z],.017,12)
      }
      // Shoe rub at the outside of each moving threshold slider.
      t.box(seal,[at(1.068),.292,q*.403],[.021,.036,.645],.006)
      t.box(steel,[at(1.079),.293,q*.385],[.01,.009,.492])
    }
  }
}


// The survey tube and sealed sample carrier can be hoisted with the rack.
// Side feet hook the folded gutter and brace the ends of the crossbars.
// The pressure clamps on the locker hinge about the forward edge.
export function estateRig(b:Car) {
  const { t, mid, fine } = b
  if (!mid) return
  for(const s of sides) {
    const at = (x:number) => x*s
    for (const z of [-1.278,.222]) {
      t.loft(black,[
        [1.652,.04,.055,.012,at(.728),z],
        [1.686,.055,.083,.021,at(.718),z],
        [1.742,.063,.067,.018,at(.692),z],
        [1.761,.064,.053,.015,at(.689),z],
      ],[0,0,0],[Y,X,Z])
      t.beam(steel,[at(.772),1.673,z],[at(.69),1.773,z],.047,.074,.009)
      if(fine) {
        t.pipe(panel,[at(.751),1.698,z],[at(.787),1.698,z],.029,10)
        t.pipe(steel,[at(.782),1.698,z],[at(.793),1.698,z],.017,6)
      }
    }
    // Independent hinge knuckles on the tall edge of the cooling hatch.
    for (const y of [1.156,1.405]) {
      t.box(black,[at(.813),y,-1.398],[.047,.057,.155],.009)
      t.pipe(steel,[at(.831),y-.048,-1.411],[at(.831),y+.048,-1.411],.022,fine?12:8)
      if(fine) {
        t.pipe(iron,[at(.831),y-.013,-1.411],[at(.831),y+.016,-1.411],.025,10)
        t.pipe(edge,[at(.829),y,-1.35],[at(.846),y,-1.35],.012,6)
      }
    }
    t.box(iron,[at(.814),1.245,-1.774],[.05,.129,.063],.011)
    t.box(steel,[at(.843),1.241,-1.775],[.026,.089,.042],.007)
    if(fine) t.pipe(black,[at(.852),1.269,-1.774],[at(.86),1.269,-1.774],.011,6)
    // Raised end cheeks keep a wet boot on the bumper step. A pebbled
    // pad and unpainted lip sit above each tow point.
    t.box(black,[at(.835),.419,-2.283],[.093,.138,.189],.021)
    t.beam(steel,[at(.706),.452,-2.4],[at(.84),.448,-2.317],.033,.043,.008)
    t.box(panel,[at(.491),.338,-2.381],[.337,.082,.081],.018)
    if(fine) {
      t.box(edge,[at(.519),.318,-2.42],[.241,.013,.009])
      for (const x of [.367,.611])
        t.pipe(iron,[at(x),.344,-2.411],[at(x),.344,-2.428],.014,6)
    }
  }
  // Rectangular receiver, exposed keeper under the rear number plate.
  casting(b,-1,iron,[
    [.348,.347,.321,.143,.039],[.116,.263,.315,.137,.031],
    [.038,.231,.321,.127,.029],
  ])
  casting(b,-1,steel,[[.049,.168,.321,.117,.018],[.024,.157,.321,.104,.015]])
  casting(b,-1,seal,[[.03,.126,.319,.084,.013],[.019,.117,.319,.075,.011]])
  if(fine) t.pipe(panel,[-.113,.301,-2.403],[.113,.301,-2.403],.017,10)
}
