import type { Scene } from '@babylonjs/core/scene'

// Moving air around the ships, shared by everything that light things hang in
// or grow in: snow, rain, dust, smoke, spray, leaves and water. Wind, exhaust
// and wakes are one velocity, so no reader needs to know what caused it.
//
// The field is a function of place, not a grid. A few uniforms describe it, a
// reader evaluates it where it needs it, and an unread field costs nothing.
// Scene axes: east, up, south in metres. The scene origin rides with the ship.

export type Triple = readonly [number, number, number]
/** One burning engine, or a cluster that acts as one. */
export type Jet = {
  /** Centre of the exit, and unit direction of the gas. */
  at: Triple
  along: Triple
  thrust_n: number
  /** Speed of the gas at the exit, and radius of a round exit of equal area. */
  speed_m_s: number
  radius_m: number
  /** Height of the solid or water surface below it. */
  ground_m: number
}
/** A craft that drags air along and presses it down to stay up. */
export type Mover = {
  id: string
  at: Triple
  /** Velocity through the air. */
  velocity_m_s: Triple
  weight_n: number
  span_m: number
  /** Frontal area times drag coefficient. */
  drag_m2: number
}
export type AirState = {
  time_s: number
  /** Scene origin on the site chart. Keeps gusts in place while the scene moves. */
  origin_m: Triple
  /** Mean wind, and the strength of its gusts. */
  wind_m_s: Triple
  gust_m_s: number
  density_kg_m3: number
  jets: readonly Jet[]
  movers: readonly Mover[]
}
export const jetLimit = 4
export const wakeLimit = 8
export const airUniforms = ['airWind', 'airPlace', 'airJets', 'airWake', 'airWakeFlow'] as const

type Bindable = {
  setVector4(name: string, v: { x: number; y: number; z: number; w: number }): unknown
  setArray4(name: string, v: number[]): unknown
}

/** `vec4 airAt(vec3 p)`: velocity in m/s, and from 0 to 1 how far exhaust rules there. */
export const airflowGLSL = String.raw`
uniform vec4 airWind;      // mean wind, seconds
uniform vec4 airPlace;     // scene origin on the site, gust strength
uniform vec4 airJets[${jetLimit * 3}];   // exit, root of kinematic thrust | direction, exit speed | ground, distance to it, exit radius, spare
uniform vec4 airWake[${wakeLimit}];    // centre, radius
uniform vec4 airWakeFlow[${wakeLimit}]; // velocity in the core, distance to the next one
vec3 airGust(vec3 p){
  // Eddies travel with the mean wind and lose strength at the ground.
  vec3 q=(p+airPlace.xyz-airWind.xyz*airWind.w)*.021;
  vec3 a=sin(q.zxy*vec3(1.,1.7,1.3)+vec3(0.,2.1,4.2)+1.9*sin(q.yzx*.61));
  vec3 b=sin(q.yzx*vec3(3.1,2.7,3.7)+a*1.3+vec3(1.3,0.,2.6));
  return (a*.8+b*.45)*vec3(1.,.45,1.);
}
// Where a jet meets the ground: distance along its axis, or a far miss.
vec4 airJet(int i,vec3 p){
  vec4 e=airJets[i*3],d=airJets[i*3+1],g=airJets[i*3+2];
  if(e.w<=0.)return vec4(0.);
  vec3 q=p-e.xyz;
  float x=dot(q,d.xyz),h=g.y;
  // Free round jet (Schlichting): speed falls as 1/x, half width .0848 x.
  float u=0.;
  if(x>0.){
    float core=min(d.w,7.41*e.w/max(x,.01));
    float b=max(.0848*x,.62*g.z);
    float xi=dot(q-x*d.xyz,q-x*d.xyz)/(b*b)*.4142;
    u=core/((1.+xi)*(1.+xi));
    u*=1.-smoothstep(.72*h,1.02*h,x);
  }
  vec3 v=d.xyz*u;
  if(h<1e5){
    // Radial wall jet after it strikes (Poreh, Tsuei and Cermak 1967).
    vec3 s=p-(e.xyz+d.xyz*h);
    float r=max(length(s.xz),.001),k=max(r/h,.3),z=max(0.,p.y-g.x);
    float peak=1.32*e.w/h*pow(k,-1.1)*smoothstep(0.,.3,r/h);
    float thick=.098*h*pow(k,.9);
    vec2 out2=s.xz/r;
    peak*=max(.15,1.+1.3*dot(out2,d.xz));
    v.xz+=out2*min(d.w,peak)*exp(-.693*z*z/(thick*thick));
  }
  return vec4(v,length(v));
}
vec4 airAt(vec3 p){
  vec3 v=airWind.xyz+airPlace.w*airGust(p);
  for(int i=0;i<${wakeLimit};i++){
    vec4 w=airWake[i],f=airWakeFlow[i];
    if(w.w<=0.)continue;
    vec3 q=p-w.xyz;
    // Neighbours along the path blend into one tube.
    vec3 n=f.xyz/max(.001,length(f.xyz));
    float along=dot(q,n),wide=max(w.w,f.w);
    float side=dot(q,q)-along*along;
    v+=f.xyz*exp(-side/(w.w*w.w)-along*along/(wide*wide));
  }
  float rule=0.;
  for(int i=0;i<${jetLimit};i++){
    vec4 j=airJet(i,p);
    if(j.w<.01)continue;
    float c=j.w/(j.w+length(v)+.001);
    v=mix(v,j.xyz,c);
    rule=max(rule,j.w/(j.w+14.));
  }
  return vec4(v,rule);
}
// Where a flake or drop ends up that would have been at p without the jets.
// It is pushed aside by as much as the gas takes up, so none stays inside.
vec3 airAside(vec3 p){
  for(int i=0;i<${jetLimit};i++){
    vec4 e=airJets[i*3],d=airJets[i*3+1],g=airJets[i*3+2];
    if(e.w<=0.)continue;
    vec3 q=p-e.xyz;
    float x=dot(q,d.xyz);
    float reach=min(g.y,.5*e.w);
    float R=(1.15*g.z+.19*max(0.,x))*smoothstep(-2.*g.z,0.,x)*(1.-smoothstep(.7*reach,reach*1.05,x));
    vec3 s=q-x*d.xyz;
    float r=max(length(s),.001);
    p+=s/r*(sqrt(r*r+R*R)-r);
    if(g.y<1e5){
      vec3 c=p-(e.xyz+d.xyz*g.y);
      float rr=max(length(c.xz),.001);
      float W=g.y*pow(max(0.,1.32*e.w/(12.*g.y)),.909);
      float z=max(0.,p.y-g.x),t=.25*g.y*pow(max(rr/g.y,.3),.9);
      W*=exp(-z*z/(t*t));
      p.xz+=c.xz/rr*(sqrt(rr*rr+W*W)-rr);
    }
  }
  return p;
}
// Share of a full bend, 0 to 1. stiffness is the wind speed in m/s that bends
// the plant half way: grass 6, reeds 8, young trees 18, old trunks 45.
vec3 airBend(vec3 v,float stiffness){
  float s=dot(v,v);
  return v/max(.001,sqrt(s))*(s/(s+stiffness*stiffness));
}
`

const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x))
const smooth = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a), 0, 1)
  return t * t * (3 - 2 * t)
}
const dot = (a: ArrayLike<number>, b: ArrayLike<number>) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]

type Mark = { time: number; at: Triple; pull: number; press: number; ahead: Triple; radius: number }

export class Airflow {
  readonly wind = { x: 0, y: 0, z: 0, w: 0 }
  readonly place = { x: 0, y: 0, z: 0, w: 0 }
  readonly jets = new Array<number>(jetLimit * 12).fill(0)
  readonly wake = new Array<number>(wakeLimit * 4).fill(0)
  readonly wakeFlow = new Array<number>(wakeLimit * 4).fill(0)
  /** Jets that burn now, strongest first, in scene axes. Read only. */
  burning: readonly Jet[] = []
  density_kg_m3 = 0
  /** Marks a craft left behind, on the site chart, oldest first. */
  private readonly marks = new Map<string, Mark[]>()
  private last = NaN

  update(s: AirState) {
    // A jump in time starts with clean air, so a seek shows the same as before.
    if (!(s.time_s >= this.last && s.time_s - this.last < 1)) this.marks.clear()
    this.last = s.time_s
    Object.assign(this.wind, { x: s.wind_m_s[0], y: s.wind_m_s[1], z: s.wind_m_s[2], w: s.time_s })
    Object.assign(this.place, { x: s.origin_m[0], y: s.origin_m[1], z: s.origin_m[2], w: s.gust_m_s })
    this.jets.fill(0)
    const strong = s.density_kg_m3 > 1e-5 ? [...s.jets].filter((j) => j.thrust_n > 0) : []
    strong.sort((a, b) => b.thrust_n - a.thrust_n)
    this.density_kg_m3 = s.density_kg_m3
    this.burning = strong.slice(0, jetLimit)
    this.burning.forEach((j, i) => {
      const down = -j.along[1]
      const hit = down > 0.17 ? Math.max(0.5, (j.at[1] - j.ground_m) / down) : 1e6
      this.jets.splice(
        i * 12, 12,
        ...j.at, Math.sqrt(j.thrust_n / s.density_kg_m3),
        ...j.along, j.speed_m_s,
        j.ground_m, hit, j.radius_m, 0,
      )
    })
    this.trail(s)
  }

  /** Where a jet strikes the ground, and how far out its wash is faster than
   * `speed_m_s` there. Undefined where it misses or is too weak. */
  scours(j: Jet, speed_m_s: number) {
    const down = -j.along[1]
    if (down <= 0.17 || !(this.density_kg_m3 > 1e-5)) return
    const h = Math.max(0.5, (j.at[1] - j.ground_m) / down)
    const ratio = (1.32 * Math.sqrt(j.thrust_n / this.density_kg_m3)) / (h * speed_m_s)
    if (ratio < 0.266) return // even the fastest wash, at 0.3 h, is slower
    const center: Triple = [j.at[0] + j.along[0] * h, j.ground_m, j.at[2] + j.along[2] * h]
    return { center, radius_m: h * ratio ** (1 / 1.1) }
  }

  /** Air a craft has passed through keeps moving for a while. */
  private trail(s: AirState) {
    this.wake.fill(0)
    this.wakeFlow.fill(0)
    const spots: { near: number; at: number[]; radius: number; flow: number[]; gap: number }[] = []
    for (const m of s.movers) {
      const speed = Math.hypot(...m.velocity_m_s)
      let list = this.marks.get(m.id)
      if (!list) this.marks.set(m.id, (list = []))
      const at: Triple = [m.at[0] + s.origin_m[0], m.at[1] + s.origin_m[1], m.at[2] + s.origin_m[2]]
      const spacing = Math.max(6, speed * 0.35)
      const tail = list[list.length - 1]
      if (speed > 4 && s.density_kg_m3 > 1e-3 && (!tail || Math.hypot(at[0] - tail.at[0], at[1] - tail.at[1], at[2] - tail.at[2]) > spacing)) {
        const v = m.velocity_m_s
        list.push({
          time: s.time_s,
          at,
          ahead: [v[0] / speed, v[1] / speed, v[2] / speed],
          pull: speed * m.drag_m2,
          // Downwash of the vortex pair that carries the weight.
          press: Math.min(0.12 * speed, (2 * m.weight_n) / (Math.PI * s.density_kg_m3 * speed * m.span_m ** 2)),
          radius: m.span_m * 0.5,
        })
        if (list.length > wakeLimit) list.shift()
      }
      list.forEach((k, i) => {
        const age = s.time_s - k.time
        const radius = k.radius * Math.cbrt(1 + 1.6 * age)
        const fade = Math.exp(-age / 3.5)
        const pull = (k.pull / (Math.PI * radius * radius)) * fade
        const press = k.press * (k.radius / radius) * fade
        const x = k.at[0] + s.wind_m_s[0] * age - s.origin_m[0],
          y = k.at[1] - press * age - s.origin_m[1],
          z = k.at[2] + s.wind_m_s[2] * age - s.origin_m[2]
        const next = list![i + 1]?.at ?? at
        spots.push({
          near: Math.hypot(x, y, z),
          at: [x, y, z],
          radius,
          flow: [k.ahead[0] * pull, k.ahead[1] * pull - press, k.ahead[2] * pull],
          gap: Math.hypot(next[0] - k.at[0], next[1] - k.at[1], next[2] - k.at[2]) * 0.7,
        })
      })
    }
    spots.sort((a, b) => a.near - b.near)
    spots.slice(0, wakeLimit).forEach((w, i) => {
      this.wake.splice(i * 4, 4, w.at[0], w.at[1], w.at[2], w.radius)
      this.wakeFlow.splice(i * 4, 4, w.flow[0], w.flow[1], w.flow[2], w.gap)
    })
  }

  bind(m: Bindable) {
    m.setVector4('airWind', this.wind)
    m.setVector4('airPlace', this.place)
    m.setArray4('airJets', this.jets)
    m.setArray4('airWake', this.wake)
    m.setArray4('airWakeFlow', this.wakeFlow)
  }

  /** The same field on the CPU, for sound, tests and choices of what to draw. */
  at(p: Triple): [number, number, number, number] {
    const { wind, place, jets, wake, wakeFlow } = this
    const q = [
      (p[0] + place.x - wind.x * wind.w) * 0.021,
      (p[1] + place.y - wind.y * wind.w) * 0.021,
      (p[2] + place.z - wind.z * wind.w) * 0.021,
    ]
    const { sin } = Math
    const a = [
      sin(q[2] + 1.9 * sin(q[1] * 0.61)),
      sin(q[0] * 1.7 + 2.1 + 1.9 * sin(q[2] * 0.61)),
      sin(q[1] * 1.3 + 4.2 + 1.9 * sin(q[0] * 0.61)),
    ]
    const b = [sin(q[1] * 3.1 + a[0] * 1.3 + 1.3), sin(q[2] * 2.7 + a[1] * 1.3), sin(q[0] * 3.7 + a[2] * 1.3 + 2.6)]
    const v = [
      wind.x + place.w * (a[0] * 0.8 + b[0] * 0.45),
      wind.y + place.w * (a[1] * 0.8 + b[1] * 0.45) * 0.45,
      wind.z + place.w * (a[2] * 0.8 + b[2] * 0.45),
    ]
    for (let i = 0; i < wakeLimit; i++) {
      const w = wake.slice(i * 4, i * 4 + 4),
        f = wakeFlow.slice(i * 4, i * 4 + 4)
      if (w[3] <= 0) continue
      const s = [p[0] - w[0], p[1] - w[1], p[2] - w[2]]
      const n = Math.max(0.001, Math.hypot(f[0], f[1], f[2]))
      const along = dot(s, f) / n,
        wide = Math.max(w[3], f[3])
      const k = Math.exp(-(dot(s, s) - along * along) / (w[3] * w[3]) - (along * along) / (wide * wide))
      for (let j = 0; j < 3; j++) v[j] += f[j] * k
    }
    let rule = 0
    for (let i = 0; i < jetLimit; i++) {
      const j = this.jet(jets.slice(i * 12, i * 12 + 12), p),
        u = Math.hypot(...j)
      if (u < 0.01) continue
      const c = u / (u + Math.hypot(v[0], v[1], v[2]) + 0.001)
      for (let k = 0; k < 3; k++) v[k] += (j[k] - v[k]) * c
      rule = Math.max(rule, u / (u + 14))
    }
    return [v[0], v[1], v[2], rule]
  }

  private jet(j: number[], p: Triple): Triple {
    if (j[3] <= 0) return [0, 0, 0]
    const d = [j[4], j[5], j[6]],
      h = j[9]
    const q = [p[0] - j[0], p[1] - j[1], p[2] - j[2]],
      x = dot(q, d)
    let u = 0
    if (x > 0) {
      const wide = Math.max(0.0848 * x, 0.62 * j[10])
      const xi = (Math.max(0, dot(q, q) - x * x) / (wide * wide)) * 0.4142
      u = (Math.min(j[7], (7.41 * j[3]) / Math.max(x, 0.01)) / (1 + xi) ** 2) * (1 - smooth(0.72 * h, 1.02 * h, x))
    }
    const v: [number, number, number] = [d[0] * u, d[1] * u, d[2] * u]
    if (h < 1e5) {
      const sx = q[0] - d[0] * h,
        sz = q[2] - d[2] * h
      const r = Math.max(Math.hypot(sx, sz), 0.001),
        k = Math.max(r / h, 0.3),
        z = Math.max(0, p[1] - j[8])
      let peak = ((1.32 * j[3]) / h) * k ** -1.1 * smooth(0, 0.3, r / h)
      const thick = 0.098 * h * k ** 0.9
      peak *= Math.max(0.15, 1 + (1.3 * (sx * d[0] + sz * d[2])) / r)
      const f = (Math.min(j[7], peak) * Math.exp((-0.693 * z * z) / (thick * thick))) / r
      v[0] += sx * f
      v[2] += sz * f
    }
    return v
  }
}

const fields = new WeakMap<Scene, Airflow>()
/** The air of a scene. Everyone gets the same one. */
export function airflowOf(scene: Scene) {
  let air = fields.get(scene)
  if (!air) fields.set(scene, (air = new Airflow()))
  return air
}

/** Density and pressure with height, the column the flight model uses. */
const column = [1.22, 0.414, 0.09, 0.0184, 0.004, 0.00103, 0.00031, 8.3e-5, 1.8e-5, 3.4e-6, 6e-7, 1e-7]
const warmth = [288, 224, 218, 227, 248, 268, 247, 216, 198, 190, 196, 209, 230]
export function airColumn(height_m: number) {
  const k = clamp(height_m, 0, 120000) / 10000,
    i = Math.min(11, Math.floor(k)),
    f = k - i
  const low = column[i],
    high = column[i + 1] ?? 1e-9
  const density = height_m >= 120000 ? 0 : Math.exp(Math.log(low) * (1 - f) + Math.log(high) * f)
  return { density_kg_m3: density, pressure_pa: density * 287 * (warmth[i] * (1 - f) + warmth[i + 1] * f) }
}
