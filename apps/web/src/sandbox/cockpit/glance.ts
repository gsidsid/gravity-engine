import { Quaternion as Q, Vector3 as V } from '@babylonjs/core/Maths/math.vector.js'
import { clamp } from '../simulation/frames.ts'
import { smooth } from '../view/navigation.ts'
import { caution, fullPlate, overhead } from './regions.ts'

type View = { eye:V, nose:V, roof:V }

// Consume the camera's pending rotation before its external inertia runs.
// Turn the eye about its optical centre and undo that turn on the cabin,
// which is parented to the eye. This never steers the ship or chase lens.
export function headLook() {
  let yaw = 0, pitch = 0, aimX = 0, aimY = 0
  function clear() { yaw = pitch = aimX = aimY = 0 }
  function step(level:number, dx:number, dy:number, dt:number, reduced:boolean) {
    const blend = smooth(.57, .94, level) * (1 - smooth(1.04, 1.21, level))
    if (!blend) { clear(); return }
    aimX = clamp(aimX + dx * 1.06, -.22, .22)
    aimY = clamp(aimY + dy * 1.06, -.16, .145)
    const gain = reduced ? 1 : -Math.expm1(-28 * dt)
    yaw = Math.abs(yaw - aimX) < .00005 ? aimX : yaw + (aimX - yaw) * gain
    pitch = Math.abs(pitch - aimY) < .00005 ? aimY : pitch + (aimY - pitch) * gain
    if (yaw || pitch) return Q.RotationYawPitchRoll(yaw * blend, pitch * blend, 0)
  }
  return { clear, step }
}

export function turnEye({ eye, nose, roof }:View, turn:Q):View {
  const view = Q.RotationQuaternionFromAxis(V.Cross(nose, roof), roof, nose.negate()).multiply(turn)
  return { eye, nose:new V(0,0,-1).applyRotationQuaternion(view), roof:V.Up().applyRotationQuaternion(view) }
}

// A control starts at design ray (x,-y,-f) in CSS pixels around the
// centre of the lens. Rotate it like the panel, then divide by -z just
// as the camera does. Translation is exact on the switch face. The deck
// approximation is needed only while moving into the plot.
export function controlProjection(rotation:Q, position:V, height:number, fov:number, depth:number) {
  const design = height / (2 * Math.tan(.54))
  const f = height / (2 * Math.tan(fov / 2))
  const k = f / design
  const x = V.Right().applyRotationQuaternion(rotation)
  const y = V.Up().applyRotationQuaternion(rotation)
  const z = new V(0,0,1).applyRotationQuaternion(rotation).subtractInPlace(position.scale(1/depth))
  return [ k*x.x, -k*x.y, 0, -x.z/design, -k*y.x, k*y.y, 0, y.z/design,
           0, 0, 1, 0, -f*z.x, f*z.y, 0, z.z ]
}

export function canReachOverhead(m: number[], w:number, h:number) {
  if (!fullPlate(w,h)) return false
  for (const side of [-.5,.5]) {
    const x = side * overhead.width * w, y = (overhead.top - .5)*h
    const d = x*m[3]+y*m[7]+m[15]
    const left = .5*w + (x*m[0]+y*m[4]+m[12])/d
    const top = .5*h + (x*m[1]+y*m[5]+m[13])/d
    if (d <= 0 || left < 8 || left > w-8 || top < Math.max(54,.058*h)) return false
  }
  return true
}

// Keep accessible controls registered to the physical faces. Skip camera
// vibration (subpixel) and avoid writing styles on steady frames.
export function locateControls(host:HTMLElement) {
  let previous = ''
  host.style.setProperty('--bank-width', overhead.width*100+'%')
  host.style.setProperty('--bank-height', overhead.height*100+'%')
  host.style.setProperty('--bank-top', overhead.top*100+'%')
  host.style.setProperty('--caution-top',caution.top*100+'%')
  host.style.setProperty('--caution-height',caution.height*100+'%')
  host.style.setProperty('--caution-key',caution.key*100+'%')
  return (w:number, h:number, level:number, fov:number, angle:number, seat:number,
    panel:number, turn?:Q) => {
    if (!seat || level > 1.345) {
      if (previous === 'away') return
      previous = 'away'
      host.removeAttribute('data-overhead')
      host.removeAttribute('data-looking')
      return
    }
    const signature = [w,h,level,turn?.x,turn?.y].join('/')
    if(previous === signature) return
    previous = signature
    const inverse = turn?.conjugate() ?? Q.Identity()
    const q = inverse.multiply(Q.RotationYawPitchRoll(0,angle,0))
    const travel = 1-seat
    const offset = new V(0, -.05*travel, .11*panel+.89*travel).applyRotationQuaternion(inverse)
    const plate = controlProjection(q,offset,h,fov,overhead.depth)
    const deck = controlProjection(q,offset,h,fov,.73)
    host.style.setProperty('--bank-transform','matrix3d('+plate.join(',')+')')
    host.style.setProperty('--deck-transform','matrix3d('+deck.join(',')+')')
    host.toggleAttribute('data-overhead',canReachOverhead(plate,w,h))
    host.toggleAttribute('data-looking',!!turn)
  }
}
