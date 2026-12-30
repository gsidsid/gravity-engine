import { articles } from './maker'
import { type V, mul, add } from '../../vessel/geometry'
import { type Bench, sides, towards, gasket, soot, titanium, blackOxide, nickel, tube,
  bronze, fired, seal, cable } from './rigBench'

// Tangential scavenge duct beside a variable-pitch centrifugal intake.
// The split fan ring is carried in a fork on machined shims. A trap
// under the outer duct can be pulled without moving the impeller.
export function intake({at,t,block,near,stud,union,pad,count}:Bench) {
  const tint=articles[2].shell
  const x=-.173,y=2.024,z=.639,o=at(x,y,z),n=near?44:count
  for(const s of sides) {
    const a=x+s*.554
    pad(a,z,.348,.534)
    block(blackOxide,a,1.268,z,.152,.152,.417,.017)
    for(const side of sides)t.beam(titanium,at(a,1.244,z+side*.137),
      at(x+s*.356,1.578,z+side*.114),.11,.088,near?.013:0)
    if(near) {
      block(seal,a,1.315,z+.207,.132,.054,.034,.008)
      stud(a,1.317,z+.223,.016)
    }
  }
  t.turn(soot,o,[[-.278,0],[-.278,.541],[-.221,.629],[-.168,.589],[-.16,0]],n,towards)
  t.turn(tint,o,[[-.251,.579],[-.228,.658],[-.178,.691],[.163,.691],
    [.214,.659],[.217,.596],[.169,.564],[-.175,.568],[-.243,.602]],n,towards)
  t.turn(nickel,o,[[.161,.595],[.209,.604],[.26,.641],[.27,.66],[.261,.676],
    [.23,.68],[.181,.673]],n,towards)
  t.band(blackOxide,o,.211,.253,.628,.583,.006,n,towards)
  t.band(gasket,o,.125,.177,.704,.647,near?.006:0,n,towards)
  // Four cross sections control root thickness, back sweep and blade
  // pitch. Broad faces are visible at the front and through the ring.
  const countBlades=near?15:11
  for(let i=0;i<countBlades;i++){
    const a=i*2*Math.PI/countBlades,dx=Math.cos(a),dy=Math.sin(a)
    const axis:V=[dx,dy,0],u:V=[-dy*.8,dx*.8,.6],v:V=[dy*.6,-dx*.6,.8]
    const m=i%5?blackOxide:titanium
    t.loft(m,[[.112,.033,.021,0],[.259,.059,.013,0,-.031,-.021],
      [.474,.099,.01,0,-.119,-.049],[.608,.083,.007,0,-.174,-.072]],
      add(o,[0,0,.079]),[axis,u,v])
    if(near) {
      const edge=(r:number,h:number,d:number)=>add(add(add(o,[0,0,.079]),mul(axis,r)),add(mul(u,h),mul(v,d)))
      t.beam(i===0?fired:nickel,edge(.259,.031,-.013),edge(.484,-.023,-.044),.01,.012)
    }
  }
  t.turn(blackOxide,o,[[-.224,.085],[.016,.161],[.145,.184],[.188,.161],[.228,0]],n,towards)
  t.band(titanium,o,.117,.17,.196,.146,.005,n,towards)
  t.turn(fired,o,[[.168,.137],[.217,.123],[.288,.078],[.308,.055],[.308,0]],near?24:12,towards)
  // Filter separator with independent edge rails and a lower trap.
  block(blackOxide,.659,2.264,.594,.469,.604,.52,.054)
  block(tint,.847,2.088,.611,.322,1.338,.632,.046)
  block(soot,.861,2.09,.933,.259,1.197,.049,.01)
  block(titanium,.89,1.326,.665,.256,.313,.436,.031)
  block(blackOxide,.888,1.174,.668,.331,.087,.549,.012)
  for(let i=0;i<(near?13:6);i++){
    const dy=near?.075:.155
    block(i%4?blackOxide:titanium,.862,1.675+dy*i,.964,.227,.031,.052,.004)
  }
  if(!near)return
  t.band(bronze,o,.251,.266,.626,.611,.002,n,towards)
  t.band(soot,o,.294,.319,.066,.036,.003,18,towards)
  t.band(nickel,o,.293,.33,.033,0,.004,8,towards)
  for(let i=0;i<18;i++){
    const a=(i+.25)*Math.PI/9
    stud(x+.651*Math.cos(a),y+.651*Math.sin(a),z+.26,.015,i%3?blackOxide:nickel)
    if(i%2===0)stud(x+.149*Math.cos(a),y+.149*Math.sin(a),z+.198,.009)
  }
  // Feed throttle on the clean side and a split band at the extraction
  // housing, keyed into the outer shell. The hose follows the frame.
  block(titanium,.483,2.345,.811,.176,.447,.196,.016)
  for(const s of sides){
    block(soot,.483,2.314+.158*s,.917,.123,.068,.057,.008)
    stud(.485,2.314+.158*s,.943,.014)
    block(nickel,.846+s*.146,2.108,.909,.022,1.183,.054,.004)
  }
  block(seal,.876,2.585,.98,.166,.061,.063,.009)
  block(nickel,.846,1.569,.96,.184,.068,.037,.006)
  union(tube,[[.919,2.673,.729],[.919,2.807,.729],[.846,2.88,.729],
    [.12,2.88,.729],[.038,2.798,.729],[.038,2.582,.729]],.018)
  union(cable,[[.687,1.649,.821],[.52,1.649,.821],[.446,1.575,.821],
    [.446,1.347,.821],[.396,1.297,.821],[.311,1.297,.821]],.023)
}
