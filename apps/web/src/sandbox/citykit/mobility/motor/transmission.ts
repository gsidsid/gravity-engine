import type { DirectionalLight } from '@babylonjs/core/Lights/directionalLight'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Works } from '../../../port/kit'
import { activeColumn } from '../../glazing/air'
import { reflectionSurvey } from '../../roadlights/streetscape'
import { bend, curve } from '../../../land/curve'

// The opaque traffic pass traces the cabin. Where the ray leaves by
// another *window*, the city behind the car supplies the background.
// This second, depth-tested draw absorbs light along that path. It only
// needs the tagged triangles and is shared between all nearby cars.
const stride = 8
const range = 31
// 1/2/5/7 have driver()'s inset panes. The dark partition behind the
// reefer seat stays closed in the opaque pass. Leave the parcel van
// and H82 with their independently backed, sealed glazing.
const vehicleTypes = [0, 1, 2, 4, 5, 7, 10, 11, 12, 13, 14, 17]

export function cutLights(g: Works, slot: number, lod: number) {
  if (lod !== 2 || !vehicleTypes.includes(slot)) return
  const { pos, norm, idx } = g.g
  const { uv } = g.g.content()
  const points: number[] = []
  function glass(j: number) {
    const u = Math.abs(uv[j*2]), v = uv[j*2+1]
    return u > .25 && u < .5 && v < -9.95 && v > -11.03
  }
  // Read the authored stock before the uploader consumes it. The
  // surrounding rubber, paint, roof and wheels stay in the opaque mesh.
  for (let i = 0; i < idx.length; i += 3) {
    if (!glass(idx[i]) || !glass(idx[i+1]) || !glass(idx[i+2])) continue
    for (let j = i; j < i+3; j++) {
      const v = idx[j], f = v*3
      const key = (Math.abs(uv[2*v]) - .25) * 32
      const u = (key - Math.floor(key) - .0625) / .875
      points.push(pos[f], pos[f+1], pos[f+2], norm[f], norm[f+1], norm[f+2],
        (uv[2*v] < 0 ? -1 : 1) * (u + 2), -uv[2*v+1] - 10)
    }
  }
  return points.length ? Float32Array.from(points) : undefined
}

export const throughVertex = String.raw`
precision highp float;
#ifndef BEND
${bend()}
#endif
${curve}
attribute vec3 position, normal;
attribute vec2 uv;
uniform mat4 world, view, projection;
varying vec3 look, facing, site;
varying vec2 pane;
void main() {
  vec4 x = world * vec4(position,1.);
  x.y -= fall(x.xyz);
  vec4 p = view * x;
  look = -p.xyz;
  facing = mat3(view) * mat3(world) * normal;
  pane = uv;
  site = position;
  // The same eye ray, just behind the opaque pane. Occupied parts
  // such as a head restraint already include the outer reflection.
  p.xyz *= 1. + .021/max(.12,length(p.xyz));
  gl_Position = projection * p;
}
`

export const throughFragment = String.raw`
precision highp float;
uniform mat4 view, world;
${reflectionSurvey}
varying vec3 look, facing, site;
uniform vec3 sun;
varying vec2 pane;
void main() {
  float d = max(.001, length(look));
  vec3 v = look / d, n = normalize(facing);
  float front = clamp(dot(n, v),0.,1.);
  vec2 q = vec2(abs(pane.x)-2., pane.y);
  vec2 size = clamp(fwidth(q),vec2(.0001),vec2(.25));
  // Only the near leaf is drawn. The far leaf's loss is included
  // below, so tint does not change when adjacent cars exchange order.
  if (front <= .006) discard;
  bool side = pane.x < 0.;
  float rim = min(min(q.x,q.y),min(1.-q.x,1.-q.y));
  float bond = 1.-smoothstep(.004,.023 + max(size.x,size.y),rim);
  float header = 1.-smoothstep(.03,.29,q.y);
  float path = inversesqrt(.566+.434*front*front);
  float fresnel = .047+.953*pow(1.-front,5.);
  // The lit image is already compressed at this stage. A pane is
  // neutral near the centre with a faint nickel cast in the laminate.
  float transmission = exp2(-(side?1.47:1.13)*path);
  transmission *= (1.-fresnel)*(1.-fresnel);
  transmission *= 1.-.31*header-.36*bond;
  // Reconstruct the outgoing direction in the same frame as the scene
  // sun. The pigment follows the light outside rather than turning a
  // dark street bright blue. At grazing angles show the upper horizon.
  vec3 r = reflect(-v,n) * mat3(view);
  float altitude = r.y - (side?.051:.113) * ((q.y-.5)*1.6+.334*abs(2.*q.x-1.));
  float daylight = smoothstep(-.109,.183,sun.y);
  float sky = smoothstep(-.09,.41,altitude);
  float glint = max(0., dot(r,sun));
  float scatter = .78 * pow(glint,112.) + .19 * pow(glint,13.);
  float edge = exp(-168.*altitude*altitude);
  vec3 pigment = mix(vec3(.034,.046,.049),vec3(.019,.027,.031),bond);
  vec3 field = mix(vec3(.076,.068,.066),vec3(.259,.329,.405),sky);
  field += vec3(1.,.91,.77) * (scatter + .091*edge);
  vec3 environment=mix(vec3(.022,.031,.047),field,daylight);
  // The see-through pass is drawn over the finished image. Match the
  // bearing and floor pitch of the paint ray in compressed colour. The
  // glass absorbs the same fraction whether a wall or sky is reflected.
  vec3 axis;
  float metres;
  vec4 wall=reflectedWall(site,r*mat3(world),.106,123.,axis,metres);
  if(wall.w>0.){
    float across=max(0.,dot(axis,sun*mat3(world)));
    vec3 block=mix(vec3(.168,.198,.217),vec3(.278,.136,.081),blockField.z);
    vec3 frame=block*(.57+.94*across);
    vec3 window=vec3(.041,.064,.094)+.084*sky;
    vec3 late=vec3(.012,.019,.028);
    late+=mix(vec3(.68,.344,.158),vec3(.189,.418,.523),wall.z)*wall.y*wall.x;
    vec3 returnLight=mix(late,mix(frame,window,wall.x),daylight);
    environment=mix(environment,returnLight,wall.w*.946);
  }
  vec3 ink = pigment * (.43+.57*daylight) + environment*(.212+.83*fresnel);
  gl_FragColor = vec4(ink,1.-clamp(transmission,.018,.56));
}
`

export function trafficFilm(root: TransformNode) {
  const scene = root.getScene()
  const mesh = new Mesh('Urban • through light',scene)
  const coat = new ShaderMaterial('Urban • laminated side glass',scene,
    { vertexSource: throughVertex, fragmentSource: throughFragment },
    { attributes: ['position','normal','uv'], uniforms: ['world','view','projection','sun','blockField','blockRow'],
      needAlphaBlending: true })
  const sun = new Vector3(0,1,0)
  coat.setVector3('sun',sun)
  const field = new Vector3()
  const facade: number[] = []
  coat.setVector3('blockField',field)
  coat.disableDepthWrite = true
  coat.backFaceCulling = false
  mesh.metadata = { gravityMobile: true, skipRadiance: true, city: true }
  mesh.alwaysSelectAsActiveMesh = true
  mesh.doNotSyncBoundingInfo = true
  mesh.isPickable = false
  mesh.isVisible = false
  mesh.parent = root
  mesh.material = coat
  let count = 0
  let position = new Float32Array(0), normal = new Float32Array(0), uv = new Float32Array(0)
  function grow(n: number) {
    const size = Math.max(192, n, position.length * 2 / 3)
    const p = new Float32Array(3*size), f = new Float32Array(3*size), t = new Float32Array(2*size)
    p.set(position)
    f.set(normal)
    t.set(uv)
    position = p
    normal = f
    uv = t
    mesh.setVerticesData('position',p,true)
    mesh.setVerticesData('normal',f,true)
    mesh.setVerticesData('uv',t,true)
    mesh.setIndices(Array.from({ length: size }, (_,i)=>i))
  }
  // Compile while the first vehicle meshes are still being prepared.
  // The renderer stores this effect on the actual indexed submesh. On
  // growth or context loss use the closed, tinted path until it is ready.
  grow(3)
  const ready = () => coat.isReady(mesh,false,mesh.subMeshes[0])
  ready()
  // The parked and moving models supply their final pitched, banked
  // transform. No independent clock, camera culling or road sampling.
  function place(sheet: Float32Array | undefined, m: Float32Array, k: number, r2: number) {
    if (!sheet || r2 >= range*range) return 0
    const n = count + sheet.length / stride
    if (3*n > position.length) grow(n)
    for (let j = 0; j < sheet.length; j += stride, count++) {
      for (let a = 0; a < 3; a++) {
        const h = k+a
        position[count*3+a] = m[h+12] + m[h]*sheet[j] + m[h+4]*sheet[j+1] + m[h+8]*sheet[j+2]
        normal[count*3+a] = m[h]*sheet[j+3] + m[h+4]*sheet[j+4] + m[h+8]*sheet[j+5]
      }
      uv[count*2] = sheet[j+6]
      uv[count*2+1] = sheet[j+7]
    }
    // Keep the original opaque optical path through shader warm-up and
    // context recovery. A failed material must never open a clear hole.
    return ready() ? 1 : 0
  }
  function commit() {
    mesh.isVisible = count > 0
    if (count) {
      const d = (scene.getLightByName('Sun') as DirectionalLight | null)?.direction
      if (d) sun.copyFrom(d).normalize().scaleInPlace(-1)
      const ward = activeColumn(scene)
      // The batch and the survey have the same local origin. Never draw a
      // previous disembarkation's reflection over an incoming city.
      if (ward?.root === root && ward.faces.count) {
        const { rows } = ward.faces
        field.set(ward.faces.count,0,ward.theme === 'badlands' ? .94 : ward.theme === 'ice' ? .08 : .39)
        for(let i=0;i<rows.length;i++)facade[i]=rows[i]
        coat.setArray4('blockRow',facade)
      } else field.setAll(0)
      mesh.updateVerticesData('position',position)
      mesh.updateVerticesData('normal',normal)
      mesh.updateVerticesData('uv',uv)
      mesh.subMeshes[0].indexCount = count
      count = 0
    }
  }
  return { place, commit, dispose(){ mesh.dispose(false,false); coat.dispose() } }
}
