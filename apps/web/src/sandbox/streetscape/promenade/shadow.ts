import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture'
import { Texture } from '@babylonjs/core/Materials/Textures/texture'
import type { Scene } from '@babylonjs/core/scene'
import type { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import type { Parts } from './workshop'
import type { Feature } from './survey'

import { project, size, type Cast, type LightPage } from './raster'

// A single optical page follows the nearest usable seating group. The
// worker can finish after the visitor has left, or after the next group
// has taken priority. Apply a result only if its geometry still fits.
// Reuse a page across identical orientations instead of casting it twice.
export function lightMap(scene: Scene) {
  let page: RawTexture | undefined, displayed: Cast | undefined, pending: LightPage | undefined
  let busy = false
  const centre = new Vector3(0, -500, 0),
    slope = new Vector3()
  const axes = new Vector3()
  function upload(job: LightPage) {
    if (!page) {
      page = RawTexture.CreateRGBATexture(
        job.pixels,
        size,
        size,
        scene,
        false,
        false,
        Texture.NEAREST_SAMPLINGMODE,
      )
      page.wrapU = page.wrapV = Texture.CLAMP_ADDRESSMODE
      page.name = 'Terrace • contact & sun'
    } else page.update(job.pixels)
    displayed = job.request
  }
  return {
    receive(message: LightPage) {
      pending = message
      busy = false
    },
    set(
      feature: Feature | undefined,
      layers: Parts[],
      sun: Vector3,
      worker?: Pick<Worker, 'postMessage'>,
    ) {
      axes.setAll(0)
      if (!feature || !layers.length) return
      const { s, c, position } = feature
      const dx = (sun.x * c - sun.z * s) / Math.max(0.16, sun.y)
      const dz = (sun.x * s + sun.z * c) / Math.max(0.16, sun.y)
      const fits = (cast?: Cast) =>
        cast?.venue === feature.use && cast.staffed === (layers.length === 2)
      if (pending) {
        if (fits(pending.request)) upload(pending)
        pending = undefined
      }
      if (
        !displayed ||
        !fits(displayed) ||
        Math.abs(dx - displayed.dx) + Math.abs(dz - displayed.dz) >= 0.008
      ) {
        const request: Cast = { venue: feature.use, staffed: layers.length === 2, dx, dz }
        if (worker) {
          if (!busy) {
            busy = true
            worker.postMessage(request)
          }
        } else upload({ request, pixels: project(layers, dx, dz, feature.use === 'porch') })
      }
      if (!displayed || !fits(displayed)) return
      centre.copyFromFloats(...position)
      axes.copyFromFloats(c, feature.use === 'porch' ? 1 : displayed.staffed ? -1 : 0, s)
      slope.copyFromFloats(displayed.dx, 0, displayed.dz)
    },
    tune(material: ShaderMaterial) {
      // Both street shaders declare this binding even when no terrace is
      // close enough to cast. Zero axes disable shading until the page fits.
      material.setInternalTexture('castPage', page?.getInternalTexture() ?? scene.getEngine().emptyTexture)
      material.setVector3('centre', centre).setVector3('axes', axes).setVector3('slope', slope)
    },
    dispose() {
      page?.dispose()
      pending = undefined
    },
  }
}

export const castShader = `
uniform sampler2D castPage;
uniform vec3 centre,axes,slope;
vec3 terrace(vec3 p){
  vec3 q=p-centre;
  return vec3(q.x*axes.x-q.z*axes.z,q.y,q.x*axes.z+q.z*axes.x);
}
vec2 localShade(vec3 p,vec3 n){
  if(abs(p.x)>13.91||abs(p.z)>13.91||abs(p.y)>9.91||length(axes.xz)<.5)return vec2(1.);
  vec2 st=(p.xz-p.y*slope.xz)/28.+.5;
  vec2 uv=p.xz/28.+.5;
  float ambient=texture2D(castPage,uv).b;
  float shade=0.;
  vec2 q=st*512.-.5,weight=fract(q),ll=floor(q);
  if(max(abs(st.x-.5),abs(st.y-.5))<.497){
    // The coarse forms further out lie up to a cell beside the surface that cast
    // this page. A cell grows with the distance at which its form is shown.
    float bias=max(.019+.058*(1.-abs(dot(n,sun))),.003*length(eye));
    for(int j=0;j<2;j++)for(int i=0;i<2;i++){
      vec2 tap=vec2(i,j);
      vec2 a=texture2D(castPage,(ll+tap+.5)/512.).rg;
      float level=dot(a,vec2(256.,1.))*(255./8192.);
      vec2 z=1.-abs(weight-tap);
      shade+=smoothstep(bias,bias+.056,level-p.y)*z.x*z.y;
    }
  }
  return vec2(1.-.934*shade,1.-.873*ambient*(1.-smoothstep(.172,.361,p.y)));
}
`
