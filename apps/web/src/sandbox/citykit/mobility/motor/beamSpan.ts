import type { Matrix } from '@babylonjs/core/Maths/math.vector'

// The existing traffic light survey gives the midpoint and the right
// lens in the banked road frame. Rotate that half-span through the site
// frame, keeping the pitch and camber. The last component distinguishes
// a stop pair (-1) from dipped beams (+1 and the distance in metres to
// their overlap). Zero leaves a conventional line light untouched.
export function beamSpan(out: Float32Array, frame: Matrix, x:number, y:number, z:number,
  tail:boolean, overlap=0) {
  const m=frame.m
  out[0]=x*m[0]+y*m[4]+z*m[8]
  out[1]=x*m[1]+y*m[5]+z*m[9]
  out[2]=x*m[2]+y*m[6]+z*m[10]
  out[3]=tail ? -1 : 1+overlap
}
