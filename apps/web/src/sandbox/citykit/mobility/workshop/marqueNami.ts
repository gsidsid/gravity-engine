import { type Car, sides, iron } from '../../../urban/fleet/schedule'
import { type Body, chalk, teal } from './marqueShell'
import { coal } from './shop'
import { namiEnds } from './namiEnds'
import { namiDoors } from './namiDoors'
import { namiWing } from './namiWell'
import { namiFloor, namiRails } from './namiPlan'
import type { Rib } from '../motor/monocoque'

// Seat the seal 11 mm into the shoulder. Each shut gets its own rib
// irrespective of the wheel arch resolution.
function landing(i:number,heel:number,width:number,ledge:number,shoulder:number,recess=0):Rib{
  const [z,y,x]=namiRails[i]
  return [z,heel,width,ledge,shoulder,x,y+.011,recess]
}

// Roll the rear shoulder up into the luggage window. The window slot
// is a single chord across both spring stations, irrespective of the
// much shallower path of the pressure fold below it.
function haunch(z:number,x:number,w:number,y:number):Rib{
  const [a,h,u]=namiRails[1],[c,k,v]=namiRails[2],t=(z-a)/(c-a)
  return [z,.205,x,w,y,u+(v-u)*t,h+.011+(k-h)*t,0]
}

// A long horizontal scuttle and a firm haunch. The shoulders taper at
// the lamps, with only a slight fall from the front wheel to the nose.
export const nami:Body={
  ink:teal,accent:chalk,paintwork,blind:1,
  frame:{
    floor:namiFloor,pack:.277,
    rear:namiRails[0][0],front:namiRails[4][0],arch:.386,welt:.034,wing:namiWing,
    ribs:[
      [-2.126,.243,.856,.918,.865,.755,.952,0],
      landing(0,.222,.866,.933,.885),
      [-1.93,.212,.858,.942,.894,.81,.979,0],
      landing(1,.207,.852,.951,.898),
      haunch(-1.51,.851,.953,.894),
      haunch(-1.09,.857,.942,.873),
      landing(2,.205,.86,.939,.868,.011),
      [-.63,.205,.863,.934,.856,.831,.939,.018],
      landing(3,.205,.865,.933,.844,.019),
      [.317,.205,.863,.934,.836,.819,.922,.018],
      [.812,.205,.858,.936,.833,.809,.917,.011],
      landing(4,.205,.854,.939,.834),
      [1.49,.205,.847,.947,.846,.803,.892,0],
      [1.91,.214,.852,.933,.833,.779,.876,0],
      [2.058,.23,.858,.918,.828,.762,.869,0],
      [2.144,.239,.853,.904,.822,.741,.866,0],
    ],
  },
  posts:namiRails.map(([z,,,head,y,x])=>[z,head,x,y]),
}

// The rear of the far door needs its folded returns when seen through
// the open sash. Leave the view to the passenger mirror through the
// actual glass, including in the simplified drawings.
function lining(b:Car){
  if(b.theme!=='alpine'||b.fine||!b.mid)return
  const [a,y,x,c,h,w]=namiRails[3],[d,k,m,e,l,v]=namiRails[4]
  b.t.beam(coal,[x-.079,y+.054,a-.025],[m-.081,k+.054,d-.089],.041,.028)
  b.t.beam(iron,[w-.052,h-.041,c-.008],[v-.05,l-.041,e+.013],.021,.034)
}

function paintwork(b:Car){
  namiEnds(b)
  lining(b)
  for(const s of sides)namiDoors(b,s,nami.frame)
}
