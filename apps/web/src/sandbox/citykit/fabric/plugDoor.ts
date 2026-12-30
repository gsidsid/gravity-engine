import { type V, sub } from '../../vessel/geometry'
import { type Rig, type XY, iron, gasket, steel, blend, chrome, metal, glass } from '../../motorpool/shop'

// Profiles in the plug's local (rail, up) section. The upper shoulders
// clear the drive cassette. Only one lower radius admits the latch block.
// Sample corresponding corners together so the rolled section remains
// continuous through a small corner and a broad shoulder alike.
function outline(near: boolean, width: number, low: number, high: number, inset: number, window: boolean) {
  const left = -width + inset, right = width - inset
  const top = high - inset, bottom = low + inset
  const shoulders = window ? .099 : .17
  const l = window ? .154 : .034, r = window ? .066 : .034
  const points: XY[] = []
  const count = near ? 5 : 2
  function turn(x: number, y: number, dx: number, dy: number, radius: number) {
    // Keep the centres fixed through the successive metal and rubber lips.
    const w = radius - inset
    for (let i=0; i<=count; i++) {
      const t = i/count, u = 1-t
      points.push([x + w*(dx*u*u - dy*t*t), y + w*(dy*u*u + dx*t*t)])
    }
  }
  turn(left,bottom,1,0,l)
  turn(left,top,0,-1,shoulders)
  turn(right,top,-1,0,shoulders)
  turn(right,bottom,0,1,r)
  return points
}

/** A true aperture. A broad paint polygon immediately under the laminate
 * can punch through it when an elevated vehicle is far from the origin.
 * Each stepped return terminates at the next ring. There is no blind cap
 * behind the view. Both sides of a moving leaf travel as a single part. */
export function plugDoor(r: Rig, side: number, centre: number, paint: number, tint: number) {
  const normal: V = [side,0,0]
  const point = (x: number, u: number, y: number): V => [side*x,y,centre+u]
  const metalRing = (x: number, k: number) =>
    outline(r.near,.604,1.27,3.842,k,false).map(([u,y])=>point(x,u,y))
  const windowRing = (x: number, k: number) =>
    outline(r.near,.451,2.153,3.568,k,true).map(([u,y])=>point(x,u-.003,y))

  // The rings run clockwise as seen on the chart. Choose the return
  // normal from the centre of each straight or curved section, so both
  // handed versions keep outward normals and closed silhouettes.
  function strip(a: V[], b: V[], colour: number, outward: number, enamel = false) {
    for (let i=0; i<a.length; i++) {
      const j=(i+1)%a.length
      let n=normal
      if (outward) {
        const d = sub(a[j],a[i])
        n=[0,d[2]*outward,-d[1]*outward]
      }
      const q=[a[i],a[j],b[j],b[i]]
      if (enamel) r.skin(colour,q,n,metal)
      else r.flat(colour,q,n)
    }
  }
  const rear=metalRing(2.431,0), lip=metalRing(2.477,0)
  const frame=metalRing(2.489,r.near ? .014 : 0)
  const seat=windowRing(2.489,0), back=windowRing(2.431,0)
  const lens=windowRing(2.506,.046)
  strip(frame,seat,paint,0,true)
  strip(rear,r.near?lip:frame,blend(iron,paint,.56),1)
  if (r.near) {
    strip(lip,frame,blend(paint,chrome,.173),1)
    strip(seat,back,iron,-1)
    const rearFacing: V=[-side,0,0]
    for(let i=0;i<back.length;i++){
      const j=(i+1)%back.length
      r.flat(iron,[rear[i],rear[j],back[j],back[i]],rearFacing)
    }
    const collar=windowRing(2.519,.009), land=windowRing(2.519,.018)
    const bead=windowRing(2.53,.026), ridge=windowRing(2.53,.037)
    strip(seat,collar,steel,1)
    strip(collar,land,blend(chrome,steel,.43),0)
    strip(land,bead,iron,1)
    strip(bead,ridge,gasket,0)
    strip(ridge,lens,gasket,-1)
  } else strip(seat,lens,gasket,0)

  // Use the optical centre as the common vertex. Short radials avoid
  // diagonal slivers crossing the entire window in a triangle fan.
  const hub=point(2.506,-.003,2.86)
  for(let i=0;i<lens.length;i++){
    r.skin(tint,[hub,lens[i],lens[(i+1)%lens.length]],normal,glass)
  }
}
