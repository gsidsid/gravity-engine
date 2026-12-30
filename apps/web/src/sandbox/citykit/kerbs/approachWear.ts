import { finish } from '../../frontage/stock'
import { course } from '../../urban/pavement/finish'
import type { Lines } from '../../urban/pavement/lines'
import { hands, mix, palette, stop, type Paint } from '../../urban/pavement/surface'

// The halt is measured to the vehicle pivot, not the bumper. Front
// axles stop at x=14.07–14.63, with the tandem set at 17.13–18.35.
export const leadIn=26.12
export const pivot=16.12
export const wheel=0.849
export const lane=2.35

// A post-stop acceleration mark continues across the departure side.
// The incoming track frets most just BEFORE the stop, under the axles.
// The saw cuts for the detectors are applied after the rubber.
export function runningTrack(d:Lines,p:Paint,length:number,side:number,detail:boolean){
  const ice=p===palette('ice'),dust=p===palette('badlands')
  const base=mix(p.asphalt,p.track,.32)
  if(length<=stop)return
  for(const hand of hands){
    const z=lane*side+hand*wheel
    if(side>0||length<20){
      d.stroke([stop,z],[length,z],.57,base,course.polish)
      continue
    }
    const outer=hand<0
    const a=pivot-2.32,b=pivot+2.814
    const radius=(outer?.347:.322)+(dust?.051:ice?.024:0)
    const rubber=mix(p.asphalt,p.seam,ice?.416:dust?.281:.53)
    const spent=mix(p.track,p.seam,dust?.422:ice?.376:.587)
    d.cut([[stop,z-.285],[a,z-radius],[a,z+radius],[stop,z+.285]],base,course.polish)
    d.stroke([a,z],[b,z],2*radius,spent,course.polish)
    d.cut([[b,z-radius],[b+1,z-.285],[b+1,z+.285],[b,z+radius]],base,course.polish)
    d.stroke([b+1,z],[length,z],.57,base,course.polish)
    if(!detail)continue
    // Short feathered braking scars. A second, offset polish on the
    // outside shoulder belongs to the rearmost axle of the haulers.
    const bands=outer?[14.382,17.382,18.211]:[14.466,17.617]
    for(const [i,x] of bands.entries()){
      const q=z+hand*(i===1?.118:-.051)
      const w=i===2?.089:.126
      const left=i===0?.451:.302, right=i===1?.461:.35
      d.cut([[x-left,q-w*.58],[x+.078,q-w],[x+right,q-w*.327],
        [x+right-.108,q+w*.44],[x-.051,q+w],[x-left,q+w*.21]],rubber,course.polish)
    }
    if(ice){
      // Salt left outside the wheel tracks. The cable kerf interrupts
      // these slivers on the side nearest the pavement.
      for(const v of hands){
        const u=z+v*(radius-.037)
        d.cut([[14.274,u-.016],[15.92,u-.033],[17.183,u+.023],[15.019,u+.027]],
          mix(spent,p.walk,.242),course.traffic)
      }
    }else if(dust){
      // A narrow windrow of fines pushed aside by the rolling shoulder.
      const u=z+hand*(radius-.039)
      d.cut([[14.168,u-.026],[17.006,u-.034],[18.838,u+.014],[15.121,u+.046]],
        mix(base,p.trim,.264),course.traffic)
    }else{
      const u=z+hand*.233
      d.stroke([15.187,u],[16.838,u],.046,mix(spent,p.seam,.374),course.polish)
    }
  }
}

// A through arrow points along the actual driving lane. The open
// square on the shank reads as a deliberate break in the stencil.
export function stencil(d:Lines,p:Paint,at:number,hand:number,detail=true){
  const z=hand*lane
  const ink=mix(p.paint,p.asphalt,.17)
  const point=at+hand*2.47, neck=at+hand*.17, end=at-hand*2.35
  d.cut([[point,z],[neck,z-.713],[neck,z+.713]],ink)
  d.stroke([neck,z],[end,z],.322,ink)
  if(!detail)return
  const bar=at-hand*1.52
  for(const a of hands)d.stroke([bar,z+a*.234],[bar,z+a*.537],.154,p.trim,finish.paint)
  d.stroke([end-hand*.27,z],[end-hand*.56,z],.322,p.trim)
}

// A paired open chevron aligns the stopped car with the platen. Keep
// it in the outbound queue, well behind the marked loading threshold.
export function queueGuide(d:Lines,p:Paint,end:number) {
  const ice=p===palette('ice'),dust=p===palette('badlands')
  for(const x of [end-5.482,end-4.474]){
    const colour=dust?p.trim:ice?p.paint:mix(p.paint,p.trim,.227)
    for(const s of hands)d.cut([[x,lane],[x-.296,lane],[x-.943,lane+s*.647],
      [x-.647,lane+s*.647]],colour)
  }
  if(ice)for(const v of hands)d.stroke([end-7.41,lane+v*.638],[end-6.855,lane+v*.638],
    .141,p.trim)
  if(dust)d.stroke([end-7.539,lane-.641],[end-7.539,lane+.641],.187,p.paint)
}
