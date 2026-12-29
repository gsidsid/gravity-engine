import { Vector3 as V } from '@babylonjs/core/Maths/math.vector'
import { lenses, smooth } from './navigation'

// A chord from the raised cockpit to a chase lens below the stern can
// run right through the pressure shell. Move the eye in the image plane
// to avoid changing the distance travelled along the optical axis.
// The same pose always gives the same correction in either direction.
export function clearHull(eye: V, view: { nose: V, roof: V }, nose: V, roof: V,
  level: number, clearance: number) {
  // When the ship is inverted close to land the upper edge of the
  // picture points straight into the ground. Turn toward the side of
  // the picture instead. The basis stays orthogonal even at the poles.
  const low = (1 - smooth(7, 13, clearance)) * smooth(.15, .7, -roof.y)
  const angle = low * Math.PI / 2
  const along = low === 0 ? view.roof : view.roof.scale(Math.cos(angle))
    .add(V.Cross(view.nose, view.roof).scale(Math.sin(angle)))

  // First clear the enclosing sphere. Continue sqrt along its tangent
  // for shallow chords (half length below 7.5 m), so the travel rate
  // stays finite at the silhouette and the correction fades to zero.
  const offset = V.Dot(eye, along)
  const squared = 14.2 ** 2 - eye.lengthSquared() + offset * offset
  const tangent = 7.5
  let lift = (squared > tangent ** 2 ? Math.sqrt(squared)
    : (squared + tangent ** 2) / (2 * tangent)) - offset
  const feather = .04
  if (lift <= -feather) return false

  // Trim the sphere to the sloping dorsal profile, deployed gear and
  // swept wings. Each face separately clears the Kestrel, including
  // the survey array. Ease between exits, never below the shorter one.
  function face(distance: number, rate: number) {
    if (rate <= .25) return
    const saving = lift - distance / rate
    lift -= saving * smooth(-1, 1, saving) * smooth(.25, .95, rate)
  }
  const x = V.Dot(eye, nose), y = V.Dot(eye, roof)
  const dx = V.Dot(along, nose), dy = V.Dot(along, roof)
  face(5.7 + .12 * x - y, dy - .12 * dx)
  face(6.3 - .24 * x - y, dy + .24 * dx)
  face(4.4 + y, -dy)
  const right = V.Cross(nose, roof)
  const z = V.Dot(eye, right), dz = V.Dot(along, right)
  face(9 - .6 * x - z, dz + .6 * dx)
  face(9 - .6 * x + z, -dz + .6 * dx)
  if (lift <= -feather) return false
  // Round the join to the unmodified chord from the outside.
  if (lift < feather) lift = (lift + feather) ** 2 / (4 * feather)
  const travel = smooth(1.225, 1.26, level) * (1 - smooth(1.66, lenses.close, level))
  const drift = lift * travel
  eye.addInPlace(along.scale(drift))
  // Look back at the original sightline one hull length ahead. Otherwise
  // the stern can leave the picture and fill it again in the next frame.
  // Ease off as the floor redirects the lift sideways in inverted flight.
  const tilt = drift * (1 - low) / 24
  const old = view.nose
  view.nose = old.subtract(view.roof.scale(tilt)).normalize()
  view.roof = view.roof.add(old.scale(tilt)).normalize()
  return true
}
