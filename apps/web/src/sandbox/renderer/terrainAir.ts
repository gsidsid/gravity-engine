import type { Camera } from '@babylonjs/core/Cameras/camera'
import type { Effect } from '@babylonjs/core/Materials/effect'
import type { Matrix } from '@babylonjs/core/Maths/math.vector'
import type { LightFrame } from '../light/pipeline'
import { liquids } from '../light/matter.ts'

export const airUniforms = ['airScreen', 'airLens', 'airObserver', 'airColumn', 'airLimits']

type Primary = {
  camera: Camera
  observer: Matrix
  screen: [number, number, number, number]
  lens: readonly number[]
  column: [number, number, number, number]
  limits: [number, number, number, number]
}

/** Only the primary opaque draw will be shaded through this air. The
 * cube, warm-up draws and the pilot's near plane keep the full material. */
export class TerrainAir {
  private primary?: Primary

  prepare(camera: Camera, projection: Matrix, lens: readonly number[], w: number, h: number,
          frame: LightFrame, view: number, radius: number) {
    this.primary = undefined
    const [strength, wet, sight, datum] = frame.haze
    // ThroughAir has equal extinction in all channels below 4 km sight.
    if (!(strength === 1 && sight >= .09 && sight < 4 && wet >= 0 && wet <= 1 &&
      Math.abs(datum) < 1e5 && frame.sunward.y > .08 && frame.sunward.y <= 1.001) ||
      frame.site || frame.raySite || frame.cabin !== 0 || view !== 0) return
    const { snowDepth, lying, hoar, pack, tide, liquid, yard } = frame.weather
    const [high, from, full] = pack
    if (!(yard === -1 && liquid === liquids.water && snowDepth === 0 && lying === 0 && hoar === 0 &&
      (high === 0 || (high > 0 && Number.isFinite(high) && Math.abs(from) < 1e5 &&
        full > from && Number.isFinite(full))) && Math.abs(tide[0]) < 1e5 && tide[1] >= 0 && tide[1] < 1e3)) return

    const { minZ, maxZ, viewport } = camera
    if (!(radius >= 1e6 && Number.isFinite(radius) && w >= 2 && h >= 2 && Number.isInteger(w) && Number.isInteger(h) &&
      minZ >= .055 && minZ < 1e3 && maxZ > minZ && maxZ <= 1e7 &&
      viewport.x === 0 && viewport.y === 0 && viewport.width === 1 && viewport.height === 1 &&
      projection.m[11] === -1 && projection.m[15] === 0 &&
      lens.length === 4 && lens.every(Number.isFinite) && lens[0] > 0 && lens[0] < 6 && lens[1] > 0 && lens[1] < 6)) return
    const observer = camera.getWorldMatrix(), m = observer.m
    if (!(m[15] === 1 && Math.hypot(m[12], m[13], m[14]) < 1e5)) return
    // A rigid camera preserves the length of a mirrored ray. Even at
    // the 160 km cut this tolerance leaves under a metre of error.
    for (let a = 0; a < 12; a += 4)
      for (let b = a; b < 12; b += 4) {
        const dot = m[a] * m[b] + m[a+1] * m[b+1] + m[a+2] * m[b+2]
        if (!(Math.abs(dot - (a === b ? 1 : 0)) < 2e-6)) return
      }
    const amount = Math.min(1, 2 * (4 - sight), 10 * (frame.sunward.y - .08))
    this.primary = {
      camera, observer, lens, screen: [w, h, minZ, maxZ],
      column: [.05 + 3.9 / sight + .09 * wet, datum, Math.max(0, (m[13] - datum) * .00074), amount],
      limits: [high > 0 ? from : 1e7, .5 / radius, tide[1] > 0 ? tide[0] + 1.4 * tide[1] : -1e7,
        Math.hypot(lens[0] / w, lens[1] / h)],
    }
  }

  bind(effect: Effect, camera: Camera | null) {
    const p = this.primary
    if (!p || camera !== p.camera) {
      effect.setFloat4('airScreen', 0, 0, 0, 0)
      return
    }
    effect.setFloat4('airScreen', ...p.screen)
    effect.setFloat4('airLens', p.lens[0], p.lens[1], p.lens[2], p.lens[3])
    effect.setMatrix('airObserver', p.observer)
    effect.setFloat4('airColumn', ...p.column)
    effect.setFloat4('airLimits', ...p.limits)
  }
}

export const terrainAirGLSL = `
#if defined(TILED) && defined(GLOBE) && !defined(GLACIAL) && !defined(GRADED_SITE) && !defined(STREETS) && !defined(YARD_EDGE) && !defined(CUT)
#define TERRAIN_AIR
uniform highp mat4 airObserver;
uniform highp vec4 airScreen,airLens,airColumn,airLimits;
float airMetres(float z){
  return airScreen.z/(max(0.,1.-z)+z*(airScreen.z/airScreen.w));
}
// Lower bound for the optical depth in throughAir. Weather and mirror
// rays read rounded depth. Shading may read groundMark's half-float W
// instead, so enclose both along the same jittered ray.
float groundDepth(float grain){
  vec2 ndc=gl_FragCoord.xy/airScreen.xy*2.-1.;
  vec3 ray=mat3(airObserver)*vec3((ndc+airLens.zw)*airLens.xy,-1.);
  vec3 o=airObserver[3].xyz;
  float d=length(ray),z=gl_FragCoord.z;
  float rawLo=airMetres(max(0.,z-2.4e-7)),rawHi=airMetres(min(1.,z+2.4e-7));
  float mark=1./max(gl_FragCoord.w,1.e-6);
  float lo=z>.999996?min(rawLo,mark*.998):rawLo;
  float hi=z>.999996?max(rawHi,mark*1.002):rawHi;
  if(!(lo>0.&&hi*d<160000.))return 0.;
  // Curved altitude is convex along the ray. Its maximum must be
  // below the snow line and even the flat lower limit above the tide.
  vec3 a=o+ray*rawLo,b=o+ray*rawHi;
  float cap=max(a.y+dot(a.xz,a.xz)*airLimits.y,b.y+dot(b.xz,b.xz)*airLimits.y);
  if(!(cap+4.<airLimits.x&&min(a.y,b.y)>airLimits.z+4.))return 0.;
  // In mirrored_ a water receiver can see a point up to 140.05 m
  // away. Allow its depth tolerance (26 cubic steps), normal lift
  // and half a pixel. Test even the closest, highest such receiver.
  float pad=147.+28.*d+(rawHi+28.)*(.001+airLimits.w);
  float m=lo*d-pad;
  if(m<=420.||m*grain<.65)return 0.;
  float ymax=o.y+max(ray.y*lo,ray.y*hi)+pad;
  float foot=max(0.,(ymax-airColumn.y)*.00074),top=airColumn.z,dh=foot-top;
  float thin=abs(dh)<.01?exp(-.5*(top+foot)):(exp(-top)-exp(-foot))/dh;
  return .995*m*.001*(.022+airColumn.x*thin)*smoothstep(420.,620.,m)*smoothstep(.65,.85,m*grain);
}
#endif
`
