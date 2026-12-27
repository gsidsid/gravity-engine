import type { Works } from '../../port/kit'
import { metal } from '../../port/metalwork'
import { type Coating, X, Y, Z } from '../../vessel/geometry'

const race=metal.satin(0x706960),iron=metal.carbon(0x333a3e)
const gasket=metal.elastic(0x202326),strike=metal.turned(0xaaa293)
const clay=metal.grit(0x87493a),sinter=metal.grit(0x764234)
const grip=metal.amber(0xc38639),zinc=metal.satin(0x888782)

// C4 carries two 194 × 1542 m travelling leaves per side. The crown at
// +4.38 m stays whole beneath the bolted plates. Keep the entire build
// inside the existing rail and cover heights when the two leaves nest.
export function carriageSkin(g:Works,inner:boolean,near:boolean) {
  const plate=(m:Coating,x:number,z:number,w:number,l:number,
    low:number,high:number,k=0)=>{
    g.g.loft(m,[[low,l/2,w/2,k],[high,l/2,w/2,k]],[x,0,z],[Y,Z,X])
  }
  // The right hand race shares the load between travelling locks.
  // Leave the weather tongue, the pilot stripe and all lamp beds clear.
  const rail=inner?72.73:74.63
  plate(iron,rail,0,inner?14.26:11.45,1465.7,4.26,4.68,3.11)
  for(const s of [-1,1]){
    plate(race,rail+s*3.72,0,1.74,1458.11,4.57,4.898)
    plate(zinc,rail,s*370.76,1.13,714.76,4.53,4.824)
  }
  for(const z of [-672,-518,-319,-115,115,319,518,672]){
    plate(sinter,rail,z,12.46,25.44,4.24,5.064,3.27)
    plate(Math.abs(z)===319?grip:race,rail,z-1.93,9.53,7.24,4.977,5.216,1.71)
    if(near)for(const s of [-1,1])plate(strike,rail+s*3.22,z+6.37,1.91,2.63,4.99,5.141,.44)
  }
  if(inner){
    // Paired service hatches are staggered across the clear line of
    // flight. The broad centre arrow and 04 stencil retain the full
    // width of the original paint, even across the end bearings.
    for(const s of [-1,1])for(const side of [-1,1]){
      const x=side*32.69
      const joints=s===side?[348,485,587,727]:[339,427,611,727]
      for(let j=0;j<3;j++){
        const a=joints[j],b=joints[j+1],z=s*(a+b)*.5,l=b-a-3.72
        plate(iron,x,z,52.74,l,4.274,4.592,8.64)
        plate(j===1?sinter:clay,x,z,48.92,l-4.61,4.541,4.81,7.49)
        const p=x+side*16.36
        plate(gasket,p,z,7.41,l-22,4.68,4.906,2.32)
        plate(j===1?zinc:race,p,z+s*3.5,3.046,l-37.92,4.865,5.083,.79)
        if(near)for(const k of [-1,1]){
          const q=x-side*16.18
          plate(iron,q,z+k*(l*.5-14),9.64,13.49,4.73,5.021,2.53)
          plate(zinc,q,z+k*(l*.5-13),6.31,3.21,4.977,5.154,1.13)
        }
      }
      // Transverse inspection doors either side of the identifier.
      plate(iron,x,s*103.61,53.4,98.43,4.293,4.631,8.88)
      plate(race,x,s*103.49,48.12,92.18,4.573,4.807,7.37)
      for(const k of [-1,1]){
        const q=s*103.49+k*19.83
        plate(sinter,x,q,42.73,36.71,4.722,4.967,6.26)
        plate(grip,x-side*9.13,q,14.16,2.61,4.892,5.097,.74)
      }
    }
    return
  }

  // The cover rides on the high track. Filter packs exhaust along the
  // leading edge, opposite the factory ribbed strip. Pair the wide
  // plenums around a shorter cross-head at the motor access station.
  for(const s of [-1,1]){
    for(const [i,[start,end]] of [[39,208],[224,485],[507,729]].entries()){
      const x=-63.74,z=s*(start+end)*.5,l=end-start
      plate(iron,x,z,31.87,l,4.23,4.737,7.64)
      plate(gasket,x,z,23.33,l-13.3,4.645,4.899,6.19)
      const slots=i===0?4:i===1?7:5
      const pitch=(l-38)/slots
      for(let k=0;k<slots;k++){
        const q=z+(k-(slots-1)/2)*pitch
        plate(k===0?sinter:race,x,q,20.21,.61*pitch,4.83,5.336,3.17)
        if(near)plate(zinc,x,q+s*.214*pitch,16.73,1.98,5.24,5.486,.57)
      }
      for(const e of [-1,1]){
        plate(clay,x+e*13.37,z,3.79,l-19.32,4.623,5.577,1.09)
        plate(e===s?grip:zinc,x,z+e*(l*.5-9.37),15.24,4.17,4.697,5.118,1.36)
      }
    }
    const x=41.33
    plate(sinter,x,s*364,7.04,712,4.24,4.699,2.63)
    plate(race,x,s*364,3.69,696,4.54,4.97)
    for(const p of [92,265,527,684]){
      plate(iron,x,s*p,8.23,25.23,4.363,5.234,1.49)
      if(near)plate(zinc,x,s*p,6.15,3.57,5.081,5.436,.9)
    }
  }
  plate(iron,-10,0,70,40.71,4.22,4.991,7.98)
  for(const s of [-1,1]){
    plate(clay,-10+s*16.57,0,31.41,33.18,4.816,5.351,4.813)
    plate(grip,-10+s*16.57,-4.32,18.83,3.11,5.238,5.584,.71)
  }
}
