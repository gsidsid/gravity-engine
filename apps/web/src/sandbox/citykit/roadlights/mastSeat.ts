import { metal } from '../../port/metalwork'
import { X, Y, Z } from '../../vessel/geometry'
import { type Mast, dark, edge, mill, steel } from './mastShop'

const lime=metal.grit(0x727774),fret=metal.enamel(0x655142)
const forged=metal.satin(0x535b5d),tallow=metal.turned(0x756956)
const ferric=metal.grit(0x684435),worn=metal.satin(0x898c80)
const tie=[-1,1] as const

// One common levelling pad, then a transverse welded I base. The
// hold-downs are exposed at the ends so a socket can reach them
// without taking the equipment out. Width never exceeds the coping.
export function seat(a:Mast){
  const {t,near,ice,dry,p,lod,pillar}=a
  if(!lod){
    pillar(p.frame,0,1.039,1.526,2.371,.429,.077)
    return
  }
  const shoe=dry?fret:ice?p.frame:forged
  const web=ice?p.flank:dry?forged:p.frame
  pillar(ice?p.rib:dry?p.rib:lime,0,1.039,1.109,2.371,.429,.062)
  pillar(shoe,0,1.101,1.178,2.415,.421,.036)
  pillar(web,0,1.172,1.466,1.946,.113,.024)
  pillar(shoe,0,1.449,1.532,2.048,.402,.035)
  for(const q of tie){
    // The paired stiffeners lie directly below the post flanges. A
    // tapered cut on the outer edge leaves an outlet over the casting.
    const x=q*(dry?.919:ice?.745:.811)
    t.loft(steel,[
      [1.168,.033,.184,.008],[1.262,.032,.181,.007],
      [1.383,.032,.126,.007],[1.456,.032,.125,.007],
    ],[x,0,0],[Y,X,Z])
    t.box(web,[q*.337,1.317,0],[.046,.292,.327])
    t.box(mill,[q*.974,1.315,0],[.046,.297,.268])
    for(const s of tie){
      const u=q*1.101,z=s*.119
      t.pipe(dry?tallow:steel,[u,1.169,z],[u,1.273,z],.058,6)
      if(!near)continue
      t.pipe(dark,[u,1.174,z],[u,1.202,z],.079,10)
      t.pipe(dry?ferric:worn,[u,1.198,z],[u,1.213,z],.069,10)
      t.pipe(edge,[u,1.263,z],[u,1.306,z],.031,9,.027)
      t.box(dry?ferric:forged,[q*.59,1.217,s*.064],[.317,.086,.022])
      t.box(dark,[q*.581,1.436,s*.139],[.363,.036,.038])
      t.box(worn,[q*.568,1.434,s*.156],[.319,.024,.019])
      // Preserve a dark heel up the unground side of each weld.
      t.box(dry?ferric:mill,[x-q*.029,1.213,s*.106],[.022,.081,.137])
    }
  }
  if(!near)return
  pillar(mill,0,1.079,1.108,2.377,.432,.051)
  pillar(worn,0,1.154,1.168,2.422,.425,.03)
  pillar(ice?steel:worn,0,1.511,1.527,2.057,.409,.029)
  for(const s of tie){
    // Inboard inspection lug and a pair of grub screws. It sits
    // between the ribs and is sheltered under the wide top flange.
    t.box(dark,[0,1.316,s*.069],[.391,.159,.047])
    t.box(shoe,[0,1.318,s*.091],[.349,.128,.028])
    t.box(worn,[-s*.058,1.34,s*.106],[.104,.018,.007])
    for(const q of tie)
      t.pipe(steel,[q*.142,1.303,s*.102],[q*.142,1.303,s*.124],.023,6)
  }
}
