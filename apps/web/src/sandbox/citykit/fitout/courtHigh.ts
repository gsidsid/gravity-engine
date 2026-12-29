import { formedTube, metal } from '../../port/metalwork'
import { X, Y, Z } from '../../vessel/geometry'
import type { Site } from '../../urban/fronts/site'
import { bench, brass, gun, hands, iron, nickel, oxide, steel } from './supportsKit'

const flue=metal.enamel(0x546154),clay=metal.turned(0x915535)
const can=metal.satin(0x737a78),hood=metal.enamel(0x887e62)

// The aperture under the hood sits in front of a continuous grease
// baffle. Rise through the wall face, narrow at the two shoulders, then
// branch into the restaurant-side trunk below the separately hung pipe.
function extract(b:Site,z:number){
  const theme=b.ice?'ice':b.dry?'badlands':'alpine'
  const {box,t,at}=bench(b.t,theme,'Apricot extract',0,z,true)
  const h=b.ceiling
  const skin=b.ice?steel:b.dry?oxide:flue
  box(iron,-4.172,3.461,0,.272,.153,5.621)
  box(brass,-4.036,3.443,.013,.087,.057,5.552)
  t.loft(skin,[
    [3.32,.849,.313,.071],[3.738,.849,.313,.071],
    [4.066,.521,.301,.058],[h-.554,.521,.301,.058]
  ],at(-4.012,0,0),[Y,Z,X])
  // A clamped tee extends 101 mm inside the transfer trunk.
  box(can,-3.574,h-.471,0,1.136,.372,.798)
  box(iron,-3.317,h-.472,0,.075,.437,.859)
  box(can,-3.881,h-.663,0,.426,.109,1.057)
  box(iron,-3.72,4.678,0,.059,1.098,.741)
  box(hood,-3.688,4.662,0,.044,.969,.66)
  for(const k of hands){
    box(steel,-3.653,4.697,k*.299,.049,.724,.042)
    box(gun,-3.632,4.628,k*.295,.057,.196,.093)
  }
  box(iron,-3.674,4.955,0,.052,.057,.389)
  box(nickel,-3.655,4.938,0,.043,.022,.323)
  if(b.ice){
    // Insulation holds the elbow warm while the filters are out.
    box(steel,-4.019,5.412,0,.694,.271,1.14)
    box(iron,-4.011,5.421,.012,.713,.055,1.171)
  }
}

// Pneumatic carrier between the shuttered safe and the public tray.
// The service hatch sits in the long straight. Both elbows are tangents
// with a full carrier bore. Stops land in the machine housings below.
function send(b:Site,z:number){
  const theme=b.ice?'ice':b.dry?'badlands':'alpine'
  const {box,t,at}=bench(b.t,theme,'Apricot capsule',0,z,true)
  const a=-3.979,c=1.583,y=4.54,x=3.943
  const skin=b.ice?nickel:b.dry?clay:can
  formedTube(t,skin,[at(x,3.395,a),at(x,y,a),at(x,y,c),at(x,3.387,c)],.126,.422,8)
  for(const u of [a,c]){
    box(gun,4.106,3.499,u,.419,.335,.574)
    box(b.ice?steel:oxide,x,3.593,u,.319,.239,.358)
    box(iron,x,3.706,u,.351,.096,.379)
  }
  for(const u of [a+.735,c-.843]){
    box(iron,4.143,y,u,.323,.158,.118)
    t.pipe(gun,at(x,y,u-.083),at(x,y,u+.082),.158,8)
  }
  const mid=-1.126
  box(iron,4.066,y,mid,.446,.389,.883)
  box(brass,3.856,y,mid,.135,.281,.74)
  box(gun,3.792,y,mid,.065,.207,.657)
  box(steel,3.761,y,mid,.029,.083,.434)
}

export function courtHigh(b:Site,z:number){
  extract(b,z-3.076)
  send(b,z)
}
