import type { PortTheme } from '../../berths/reserve'
import type { Works } from '../../port/kit'
import { metal } from '../../port/metalwork'
import { type Axes, X, Y, Z } from '../../vessel/geometry'
import { stock } from '../../urban/terminal/profiles'

const vertical:Axes=[Y,Z,X]
const sides=[-1,1]
const recess=metal.elastic(0x171c1e),shoe=metal.satin(0x768182)
const liner=metal.carbon(0x353b3e),steel=metal.turned(0x92999a)
const enamel=metal.enamel(0x945937),cable=metal.cord(0x20262b)
const lock=metal.optic(0xfbb768),cold=metal.optic(0xcce4e3)

/** Terminal load towers occupy the regular pier's blind return at
 * ±19 m. Continuous cores, service channels and their long covers
 * stretch from the intake to the head. All widths remain in metres. */
export function loadTower(g:Works,theme:PortTheme,lod:number){
  const q=g.g,t=stock[theme]
  const ice=theme==='ice',ore=theme==='badlands'
  q.loft(t.rib,[
    [-100,3.061,3.194,.737],[-94,3.053,3.184,.717],
    [-92,2.681,2.822,.562],[-81,2.681,2.822,.562],
    [-80,2.437,2.598,.498],[-12.4,2.437,2.598,.498],
    [-11.5,2.911,3.128,.766],[0,2.911,3.128,.766]
  ],[0,0,0],vertical)
  for(const a of sides){
    // A deep pair of flanges takes the reaction below the head beam.
    q.box(t.dark,[a*2.664,-46.559,0],[.517,71.308,3.375])
    for(const s of sides){
      q.box(t.frame,[a*2.673,-46.736,s*1.732],[.692,71.893,.604])
      if(!lod)continue
      q.box(t.flank,[a*3.028,-46.806,s*1.734],[.144,70.923,.487])
      q.box(shoe,[a*3.082,-46.784,s*1.858],[.106,70.64,.079])
    }
    if(!lod)continue
    q.loft(t.frame,[[-.387,3.319,1.971,.642],[.387,3.319,1.971,.642]],[a*2.893,-84.63,0])
    q.loft(liner,[[-.178,2.312,1.72,.412],[.178,2.312,1.72,.412]],[a*3.112,-84.791,0])
    q.box(recess,[a*3.301,-84.702,0],[.079,3.184,2.871])
    q.box(ice?lock:cold,[a*3.353,-83.697,0],[.041,.266,1.941])
    q.box(t.frame,[0,-46.778,a*2.455],[2.897,72.674,.316])
    q.box(recess,[0,-46.866,a*2.621],[2.633,71.903,.131])
    // Paired thermal lines close into the lower and upper service
    // cabinets. Keep the crossover shafts behind the sight line.
    for(const s of sides){
      const u=s*.617
      if(lod===2)q.pipe(s===a?shoe:cable,[u,-82.455,a*2.733],[u,-10.669,a*2.733],.253,12)
      else q.box(shoe,[u,-46.566,a*2.729],[.385,71.811,.37])
    }
    // The ore terminal uses exposed dust separators. The coastal
    // machine has sealed thermal jackets. The valley uses split,
    // removable armour with an inspection slot between the plates.
    if(ore){
      q.box(recess,[a*2.941,-45.252,0],[.143,57.821,2.699])
      for(const s of sides){
        q.box(enamel,[a*3.02,-45.903,s*1.052],[.186,62.571,.44])
        q.box(steel,[a*3.118,-45.657,s*1.161],[.067,61.326,.094])
      }
      for(let i=0;i<6;i++)q.loft(t.flank,
        [[-.099,3.919,.732,.296],[.099,3.919,.732,.296]],
        [a*3.058,-69.32+9.069*i,0])
    }else if(ice){
      for(let k=0;k<4;k++){
        const y=-70.363+16.119*k
        q.loft(t.flank,[[-.18,7.872,1.341,.728],[.18,7.872,1.341,.728]],[a*3.041,y,0])
        q.box(t.dark,[a*3.219,y-.21,.991*a],[.084,13.28,.207])
        q.box(t.trim,[a*3.266,y+5.233,.999*a],[.046,2.05,.118])
      }
    }else{
      for(const s of sides){
        const z=s*.771
        q.loft(t.rib,[[-.149,29.148,.551,.39],[.149,29.148,.551,.39]],
          [a*3.02,-46.914+s*2.163,z])
        q.box(t.trim,[a*3.169,-47.201+s*2.176,z],[.099,51.129,.592])
      }
      q.box(shoe,[a*2.965,-46.494,0],[.157,64.849,.124])
    }
    for(const y of [-77.846,-16.658]){
      if(a>0)q.loft(t.frame,[[-.546,2.822,3.264,.489],[.546,2.822,3.264,.489]],[0,y,0],vertical)
      q.box(steel,[a*3.277,y,0],[.101,.745,3.894])
      q.box(liner,[0,y,a*2.883],[3.083,1.665,.341])
    }
    if(lod<2)continue
    for(let i=0;i<4;i++){
      const y=-68.526+14.623*i
      q.box(liner,[0,y,a*2.87],[3.243,.756,.367])
      for(const s of sides){
        q.box(steel,[s*1.255,y+.011,a*3.027],[.382,.438,.181])
        q.box(t.dark,[s*1.258,y+.022,a*3.12],[.17,.208,.084])
      }
      if(ore)for(const s of sides)q.box(t.trim,[a*3.177,y,s*.999],[.116,.767,.361])
    }
    for(const s of sides){
      for(let k=0;k<4;k++){
        q.box(t.flank,[a*3.357,-85.981+.422*k,s*.703],[.067,.139,1.103])
      }
      q.box(recess,[a*3.055,-5.827,s*1.616],[.362,7.854,.748])
      q.box(t.flank,[a*3.243,-5.826,s*1.617],[.103,7.382,.486])
      q.box(steel,[a*3.294,-5.804,s*1.633],[.073,5.884,.207])
    }
  }
}
