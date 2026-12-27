import { random } from './field.ts'
import { planting } from './foliage.ts'
import { airflowGLSL } from '../particles/airflow.ts'
import { lighting, air } from './atmosphere.ts'

// Tapered ribbons, branching leaves and actual cupped petal fans. The
// per-vertex material channel picks stems, glumes, petals or seed heads.
export function plantShape(layer: number) {
  const micro = layer === 8
  const close = layer === 7 || micro
  if (close) layer = 3
  const rng = random(6901 + layer)
  const positions: number[] = [],
    indices: number[] = [],
    traits: number[] = []
  function vertex(
    x: number,
    y: number,
    z: number,
    channel: number,
    shade: number,
    rootX = 0,
    rootZ = 0,
  ) {
    const k = positions.length / 3
    positions.push(x, y, z)
    traits.push(channel, shade, rootX, rootZ)
    return k
  }
  // Smooth curved lamina with tapered tip, changing pitch, and a twist.
  function blade(
    a: number,
    x: number,
    y: number,
    z: number,
    h: number,
    splay: number,
    width: number,
    kind: number,
    short = false,
  ) {
    const rootX = layer === 4 ? 0 : x,
      rootZ = layer === 4 ? 0 : z
    const tx = Math.cos(a),
      tz = Math.sin(a)
    const strain = rng(),
      reach = rng() * 0.41 + 0.73,
      turn = (rng() - 0.5) * 1.56
    const count = micro ? (short ? 9 : 15) : close ? (short ? 4 : 8) : layer === 3 ? (short ? 1 : 3) : 7
    const droop = layer === 3 ? (splay * 0.58 + strain * 0.21) * h : 0.093 * h
    const tint = 0.748 + 0.344 * rng()
    for (let i = 0; i <= count; i++) {
      const t = i / count,
        t2 = t * t
      const throwOut = splay * (0.092 * t + 0.908 * t2) * reach
      const drift = turn * 0.126 * h * t2
      const cx = x + tx * throwOut - tz * drift,
        cz = z + tz * throwOut + tx * drift
      const cy = y + h * t * (1.42 - 0.42 * t) - droop * t2 * t
      const wide = width * (1 - t2) * (0.53 + 0.39 * Math.sin(t * 3.142))
      const wx = wide * Math.sin(a + t * turn),
        wz = wide * Math.cos(a + t * turn)
      const light = tint * (0.494 + 0.586 * t)
      const k = vertex(cx - wx, cy, cz + wz, kind - 0.29, light * 0.86, rootX, rootZ)
      if (i < count) vertex(cx + wx, cy, cz - wz, kind + 0.29, light * 1.12, rootX, rootZ)
      if (i > 0) indices.push(k - 2, k - 1, k)
      if (i > 0 && i < count) indices.push(k - 1, k + 1, k)
    }
  }
  if (layer === 3) {
    for (let i = 0; i < 11; i++) {
      const a = i * 2.4 + rng() * 0.91
      const x = (rng() - 0.5) * 0.77,
        z = (rng() - 0.5) * 0.77
      blade(a, x, -0.088, z, 0.54 + rng() * 0.72, 0.17 + rng() * 0.67, 0.012 + 0.014 * rng(), 0)
    }
    for (let i = 0; i < 18; i++) {
      const t = rng() * Math.PI * 2,
        r = 0.66 * Math.sqrt(rng())
      const x = r * Math.cos(t),
        z = r * Math.sin(t)
      const a = t + 2.3 * (rng() - 0.5)
      blade(a, x, -0.061, z, 0.33 + 0.49 * rng(), 0.136 + 0.22 * rng(), 0.014 + 0.017 * rng(), 0, true)
    }
  } else if (layer === 4) {
    for (let stem = 0; stem < 2; stem++) {
      const a = stem * 2.39
      const h = 1 - stem * 0.249
      const x = Math.cos(a) * 0.161,
        z = Math.sin(a) * 0.161
      for (let k = 0; k < 2; k++) {
        const w = k * 0.005,
          b = 0.005 - w
        const base = vertex(-w, -0.088, b, 0, 0.65)
        vertex(w, -0.088, -b, 0, 0.71)
        vertex(x - w, h, z + b, 0, 1)
        vertex(x + w, h, z - b, 0, 0.89)
        indices.push(base, base + 1, base + 2, base + 1, base + 3, base + 2)
      }
      for (let leaf = 0; leaf < 4; leaf++) {
        const t = 0.22 + leaf * 0.132
        blade(leaf * 2.396 + a, x * t, h * t, z * t, 0.142, 0.124, 0.035, 0)
      }
      const petals = stem ? 8 : 11
      for (let petal = 0; petal < petals; petal++) {
        const angle = ((petal + rng() * 0.16) * 2 * Math.PI) / petals + stem
        const vx = Math.cos(angle),
          vz = Math.sin(angle)
        const tip = 0.067 + 0.026 * rng()
        const curl = 0.039 + 0.032 * rng()
        for (let j = 0; j <= 4; j++) {
          const t = j * 0.25,
            r = t * tip
          const w = 0.019 * Math.sin(t * 3.14159) ** 0.61
          const y = h + curl * t * (1.5 - 0.68 * t)
          const k = vertex(x + vx * r - vz * w, y, z + vz * r + vx * w, 1, 0.55 + 0.628 * t)
          vertex(x + vx * r + vz * w, y + w * 0.23, z + vz * r - vx * w, 1, 0.681 + 0.611 * t)
          if (j > 0) indices.push(k - 2, k - 1, k, k - 1, k + 1, k)
        }
      }
      const center = vertex(x, h + 0.042, z, 2, 1.2)
      for (let i = 0; i < 6; i++) {
        vertex(x + 0.027 * Math.cos(i * 1.047), h + 0.015, z + 0.027 * Math.sin(i * 1.047), 2, 0.9)
        indices.push(center, center + 1 + i, center + 1 + ((i + 1) % 6))
      }
    }
  } else {
    for (let i = 0; i < 19; i++) {
      const a = i * 2.398 + rng() * 1.22,
        h = 0.438 + rng() * 0.67
      const x = 0.19 * Math.cos(a) * rng(),
        z = 0.19 * Math.sin(a) * rng()
      const s = 0.046 + 0.511 * rng()
      blade(a, x, -0.056, z, h, s, 0.011 + 0.02 * rng(), 0)
      if (i >= 4) continue
      // Pollen spikes and stalks form one swept surface. A tapered blade can
      // become edge-on in the wind, leaving a seed head visibly suspended.
      const rings = [
        [-0.09, 0.007, 0],
        [0.26, 0.006, 0],
        [0.61, 0.0051, 0],
        [0.82, 0.0046, 0],
        [0.962, 0.004, 0],
        [0.974, 0.011, 3],
        [0.99, 0.015, 3],
        [1.061, 0.016, 3],
        [1.138, 0.013, 3],
        [1.159, 0.008, 3],
        [1.172, 0.0008, 3],
      ]
      const sides = 7
      const lean = 0.019 + 0.18 * s
      const rise = 0.57 + 0.711 * h
      for (let j = 0; j < rings.length; j++) {
        const [t, radius, kind] = rings[j]
        const midX = x + Math.cos(a) * lean * t * t,
          midZ = z + Math.sin(a) * lean * t * t
        const first = positions.length / 3
        for (let face = 0; face < sides; face++) {
          const turn = a + (face * 2 * Math.PI) / sides
          const q = radius * (1 + 0.071 * Math.sin(5.1 * face + 2.41 * j))
          const value =
            0.713 + 0.184 * Math.cos(turn) + 0.079 * Math.sin(3.65 * face + j * 4.09) + 0.19 * t
          const k = vertex(
            midX + q * Math.cos(turn),
            rise * t,
            midZ + q * Math.sin(turn),
            kind,
            value,
            x,
            z,
          )
          const next = first + ((face + 1) % sides)
          if (j > 0) indices.push(k - sides, next - sides, k, next - sides, next, k)
        }
      }
    }
  }
  return { positions, indices, traits }
}

export const plantVertex =
  '#define CLOSE_GROWTH\n' +
  lighting +
  airflowGLSL +
  planting +
  `
attribute vec3 position;
attribute vec4 origin,detail;
attribute vec4 trait;
uniform float layer;
uniform vec2 direction;
uniform sampler2D cover;
uniform vec3 extent;
varying vec3 albedo;
varying float softness;
varying vec2 blade;
void main(){
  vec3 p=origin.xyz;
  vec3 sight=cameraPosition-(world*vec4(p,1.)).xyz;
  float range=length(sight);
  float seed=detail.z;
  float angle=seed*6.283185;
  vec2 r=vec2(cos(angle),sin(angle));
  float base=layer>4.5?51.:31.;
  float height=origin.w*(1.-smoothstep(base*.55,base,range));
  vec3 part=position;
  vec3 green=mix(vec3(.114,.204,.054),vec3(.623,.492,.155),detail.w*.72);
  vec3 top=vec3(.693,.51,.186);
  float broad=1.375;
#ifdef MEADOW
  green*=vec3(.918,1.211,1.236);
#elif defined(DESERT)
  green=mix(vec3(.213,.177,.102),vec3(.712,.483,.213),detail.w);
#elif defined(MARSH)
  green*=vec3(.84,.956,.781);
#endif
  if(layer>4.5){
    broad=mix(1.83,.81,detail.w);
    green=mix(vec3(.287,.265,.099),vec3(.188,.312,.103),detail.w);
    top=mix(vec3(.722,.492,.246),vec3(.379,.209,.106),detail.w);
  }else if(layer>3.5){
    broad=.88;
    green=vec3(.17,.335,.088);
    float tint=detail.w;
    top=tint<.34?vec3(.74,.398,.873):tint<.485?vec3(.993,.883,.749):tint<.59?
      vec3(.948,.237,.429):tint<.707?vec3(.39,.492,.994):vec3(.984,.658,.11);
#ifdef DESERT
    top=mix(vec3(.84,.203,.072),vec3(1.,.672,.144),tint);
#endif
  }
  float wave=fract(seed*25.223);
  part.y+=.062*part.y*sin(5.93*part.x+14.14*part.z+angle);
  if(layer<3.5){
    part.xz+=part.y*vec2(.11*sin(8.12*part.z+angle),.19*cos(part.x*3.1+seed*11.34));
    part.y*=.846+.27*fract(seed*48.183);
  }
  if(layer>3.5&&layer<4.5){
    part.xz*=.811+.405*wave;
    part.y+=.082*part.x*wave;
    part.x+=.166*part.y*part.y*(wave-.51);
  }
  float phase=dot(p.xz,direction);
  float front=phase*.73-prevailing.z*3.19;
#ifdef WOODLAND
  front=gustPhase(p.xz,prevailing.xy);
#endif
  float gust=sin(front+seed*.54)+.35*sin(phase*2.03-prevailing.z*5.38);
  // Anchor each blade rather than flattening a whole tussock onto its centre.
  // Leaves, seed heads and petals inherit their parent stem's contact triangle.
  mat2 turn=mat2(r.x,r.y,-r.y,r.x);
  float width=broad*(.76+.583*fract(seed*7.11));
  vec2 foot=p.xz+turn*trait.zw*(width*height);
  p.y=landPoint(vec3(foot.x,p.y,foot.y)).y;
  part.xz=turn*part.xz*width;
  // The shared airflow, so a landing ship presses them down and outwards.
  vec3 push=airBend(airAt((world*vec4(p+vec3(0.,.6*height,0.),1.)).xyz).xyz,8.);
  float flutter=.55+.12*gust;
  part.xz+=part.y*part.y*push.xz*flutter;
  part.y*=1.-.55*dot(push,push);
  part.xz+=part.y*(seed-.5)*.34*r;
  p+=part*height;
  illuminate(p,detail.xy);
  vec2 stamp=crownShade(p.xz,texture2D(cover,(p.xz-extent.xy)/extent.z+.5).rg);
  illumination.r*=1.-.79*dapple(p,sun,sat(stamp.r+.51*stamp.g));
  illumination.g*=1.-.26*stamp.g;
  float bloom=step(.5,trait.x);
  float center=1.-step(.3,abs(trait.x-2.));
  vec3 surface=mix(green,top,bloom);
  surface=mix(surface,vec3(dot(surface,vec3(.27,.56,.17))),.159);
  surface=mix(surface,vec3(.97,.581,.066),center);
  float ao=mix(.32,1.,smoothstep(-.02,.69,part.y));
  float facing=.5+.43*dot(r,sun.xz);
  float scatter=pow(sat(-dot(sight/max(.001,range),sun)),4.);
  vec3 fill=vec3(.637,.715,.787)*illumination.g;
#ifdef WOODLAND
  fill+=vec3(.079,.083,.058)*illumination.g;
  // When a blade is narrower than a pixel we see an average of its
  // pale upper surface and its dark foot, never just isolated roots.
  ao=mix(ao,max(.72,ao),smoothstep(8.,24.,range));
#endif
  vec3 beam=vec3(1.18,.991,.783)*illumination.r*(.461+facing+.47*scatter);
  albedo=surface*(fill+beam)*trait.y*ao*(.719+.328*fract(seed*73.41));
  softness=bloom;
  blade=vec2(trait.x==.0?-.567:trait.x/.29,part.y+seed*6.31);
  albedo*=(1.-.243*bloom)*(1.-.19*climateAir.y);
  gl_Position=worldViewProjection*vec4(p,1.);
}
`
export const plantFragment =
  air +
  `
varying vec3 albedo;
varying float softness;
varying vec2 blade;
void main(){
  // Resolve the midrib and veins only when a blade spans several pixels.
  float width=fwidth(blade.x);
  float detail=(1.-smoothstep(.11,.73,width))*(1.-softness);
  float mid=1.-smoothstep(.02,.172,abs(blade.x));
  float split=sin(37.*blade.x+1.6*blade.y)*.041*(1.-smoothstep(.031,.099,width));
  float edge=smoothstep(.69,1.,abs(blade.x));
  float gloss=(.134*mid+.082*edge+split-.051)*detail;
  gl_FragColor=vec4(haze(albedo*(1.+.064*softness+gloss)),1.);
}
`
