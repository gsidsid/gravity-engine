import { metal } from '../../port/metalwork'
import { type Yard, sides, rib, ink } from '../../urban/admiralty/works'
import { alloy, binder, oil, bloom } from '../summits/copperCast'

// A checker looking up the press needs to see a cold hydraulic leak
// against the hot furnace slit. Blue-grey inspection light on the ram,
// sodium on the foot deck. All three rows travel with the cradle.
const quartz=metal.optic(0x9bbdc3)
const tungsten=metal.optic(0xd8a66c)
const ceramic=metal.ceramic(0x949487)
const scorched=metal.grit(0x5b3930)

function thrower(d:Yard,x:number,y:number,z:number,hot:boolean) {
  const {box,t,mid,fine}=d
  const w=hot?4.22:7.43
  box(oil,x,y,z,w,.764,2.736,.23)
  box(rib,x,y-.303,z+.433,w-.282,.411,1.536)
  box(hot?tungsten:quartz,x,y-.484,z+.509,w-.608,.224,.876)
  // The aperture points down and back across the face of the machine.
  // The dedicated throw has no camera-facing flare.
  d.g.lamp([x,y-.648,z+.438],hot?0xffbd79:0xcae8f2,hot?2.94:4.22,-1)
  if(!mid)return
  box(bloom,x,y-.286,z+1.175,w-.016,.681,.426)
  box(hot?binder:ceramic,x,y-.173,z+1.368,w-.646,.289,.127)
  for(const s of sides){
    const v=x+s*(w*.5-.271)
    box(alloy,v,y-.079,z+.447,.524,1.077,2.127,.173)
    if(!fine)continue
    t.pipe(ink,[v,y-.063,z+1.334],[v,y-.063,z+1.592],.193,10)
    t.pipe(bloom,[v,y-.063,z+1.537],[v,y-.063,z+1.647],.129,6)
  }
  if(fine)for(const k of [-1,0,1])
    box(ink,x+w*k*.224,y-.566,z+.476,.117,.161,1.133)
}

function shoe(d:Yard,x:number,y:number,s:number){
  const {box,t,mid,fine}=d
  const q=x+s*23.18
  // Side apertures are shielded by the outer jaw. The bright strip is
  // on the inboard lip so the light falls across the wear face.
  box(bloom,q,y,43.506,3.923,2.264,2.126,.384)
  box(ink,q,y-.158,44.68,2.427,1.688,.937)
  box(quartz,q-.362*s,y-.217,45.103,1.168,.793,.256)
  d.g.lamp([q-s*.396,y-.699,45.331],0xc6e1e7,3.66,-1)
  if(!mid)return
  box(d.lip,q,y+.814,44.914,3.448,.453,1.877,.168)
  box(oil,q+s*1.392,y-.109,44.574,.519,2.043,1.797,.163)
  if(!fine)return
  for(const k of sides){
    const u=q+s*1.391
    t.pipe(alloy,[u,y+k*.512,45.364],[u,y+k*.512,45.578],.139,8)
  }
}

export function skipInspection(d:Yard,x:number) {
  const {box,mid,fine,t}=d
  for(const s of sides){
    // The upper floods bolt through the underside of the tie beam.
    // Two recessed arms clear the bearing plunger and travel with it.
    const u=x+s*13.71
    box(bloom,u,521.463,43.692,8.746,1.351,2.568,.375)
    thrower(d,u,520.517,44.174,false)
    // The narrower pair is tucked between the existing gallery corbels.
    thrower(d,x+s*12.447,469.911,45.646,true)
    for(const h of [461.174,514.336])shoe(d,x,h,s)
    if(mid){
      for(const k of sides){
        const v=u+k*2.886
        box(oil,v,521.092,45.079,1.067,1.789,1.143,.176)
        if(fine)t.pipe(alloy,[v,521.312,45.511],[v,521.312,45.877],.247,8)
      }
      // Protected loom drops to the gland on the side of the ram.
      const v=x+17.428*s
      t.pipe(scorched,[v,504.611,41.267],[v,520.994,41.267],.246,10)
      for(const h of [506.086,513.11,518.477])
        box(alloy,x+s*16.803,h,41.221,1.975,.418,1.102,.157)
    }
    // Light reflected from the incandescent slit into its lower cheek.
    // Split the source along the bar so there is no central hot spot.
    for(const [h,z] of [[441.871,35.032],[459.551,33.532]]){
      d.g.lamp([x+s*5.863,h,z],0xff7c31,3.34,-1)
      d.g.lamp([x+s*13.267,h,z],0xfb6728,2.62,-1)
    }
  }
  // A shallow hood shades the inspection number, well behind the rail.
  box(oil,x,479.018,45.128,8.983,.802,3.228,.219)
  thrower(d,x,478.561,46.258,false)
}
