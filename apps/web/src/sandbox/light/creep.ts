// Snow, sand and fine dust that strong wind drives low over the ground, in
// streamers that wind and part and merge again. A small map around the lens
// holds the lie of the land and what lies loose on it. The rest is worked out
// where it is drawn, so this has no memory of the wind.

/** Cells on a side of the map, and their size in metres. */
export const cells = 96,
  cell_m = 12
/** Metres after which every pattern repeats, so distances stay short. */
export const repeat_m = 720
/** Cells laid in one frame. A whole map takes about a quarter of a second. */
const pace = 640
/** Nothing is seen of it from higher above the ground. */
export const highest_m = 400

const clamp = (x: number) => Math.min(1, Math.max(0, x))
const ease = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a))
  return t * t * (3 - 2 * t)
}
export const wrap = (x: number, by = repeat_m) => x - by * Math.floor(x / by)

/** Wind ten metres up that lifts dry snow, m/s. It clings most just below
 * freezing and once it is wet (Li and Pomeroy 1997). */
export function liftsSnow(kelvin: number) {
  const c = Math.min(0, Math.max(-28, kelvin - 273.15))
  return 9.43 + 0.18 * c + 0.0033 * c * c - 1.4 + 6 * ease(272.6, 274.5, kelvin)
}
/** The same for loose dry sand, as `STARTS_M_S` in crates/environment/src/planet/dust.rs. */
export const liftsSand = 6.5

/** What lies on the ground at a place, 0 to 1 each. */
export type Loose = { snow: number; sand: number }
export type Land = {
  /** Height of the ground in the picture. */
  height(east: number, south: number): number
  loose(east: number, south: number, into: Loose): void
}

export class Creep {
  /** Height over `base`, snow and sand, and one to spare, for each cell. */
  readonly map = new Float32Array(cells * cells * 4)
  private next = new Float32Array(cells * cells * 4)
  /** The corner of the finished map, in cells of the chart, and its height. */
  corner: [number, number] = [0, 0]
  base = 0
  ready = false
  version = 0
  private begun: [number, number] | undefined
  private rise = 0
  private done = 0
  private land: object | undefined
  private readonly found: Loose = { snow: 0, sand: 0 }

  clear() {
    this.ready = false
    this.begun = undefined
  }
  /** `key` names the land. Another one starts the map afresh. `lift` is the
   * height of the chart's zero in the picture, which changes with the craft. */
  update(east: number, south: number, land: Land, key: object, lift: number) {
    if (key !== this.land) {
      this.clear()
      this.land = key
    }
    const half = cells / 2,
      i = Math.round(east / cell_m) - half,
      j = Math.round(south / cell_m) - half
    if (!this.begun) {
      if (this.ready && Math.max(Math.abs(i - this.corner[0]), Math.abs(j - this.corner[1])) < 6) return
      const middle = land.height(east, south) - lift
      if (!Number.isFinite(middle)) return
      this.begun = [i, j]
      this.rise = middle
      this.done = 0
    }
    const [a, b] = this.begun,
      { next, found } = this
    // The first map is laid at once, or the ground would lie still at the start.
    const until = this.ready ? Math.min(cells * cells, this.done + pace) : cells * cells
    for (; this.done < until; this.done++) {
      const x = (a + (this.done % cells)) * cell_m,
        z = (b + Math.floor(this.done / cells)) * cell_m,
        y = land.height(x, z) - lift
      const on = Number.isFinite(y)
      land.loose(x, z, found)
      next[4 * this.done] = on ? y - this.rise : 0
      next[4 * this.done + 1] = on ? found.snow : 0
      next[4 * this.done + 2] = on ? found.sand : 0
    }
    if (this.done < cells * cells) return
    this.map.set(next)
    this.corner = this.begun
    this.base = this.rise
    this.begun = undefined
    this.ready = true
    this.version++
  }
}

/** What the shader needs besides the map. */
export type Creeping = {
  creep: Creep
  /** Of the craft on the chart, and the height of the chart's zero, in the picture. */
  at: [number, number]
  lift: number
  /** How far the wind has blown, metres east and south. */
  run: [number, number]
  /** Wind ten metres up, and what it takes to lift snow and sand. */
  wind: [number, number]
  snow_m_s: number
  sand_m_s: number
  /** Share of the ground's stock that is dry enough to go, 0 while it is off. */
  dry: number
}
export const stillGround = (): Creeping => ({
  creep: new Creep(), at: [0, 0], lift: 0, run: [0, 0], wind: [0, 0], snow_m_s: 8, sand_m_s: liftsSand, dry: 0,
})

/** Directions that the threads can lie along. The wind turns between two of
 * them, because a pattern far from its zero would sweep over the ground. */
const ways = 64
export function lay({ at, run, wind }: Creeping) {
  const turn = wrap((Math.atan2(wind[1], wind[0]) / (2 * Math.PI)) * ways, ways),
    first = Math.floor(turn),
    way: number[] = [],
    shift: number[] = []
  for (const k of [0, 1]) {
    const angle = (((first + k) % ways) / ways) * 2 * Math.PI,
      [c, s] = [Math.cos(angle), Math.sin(angle)]
    const along = (share: number) => wrap((at[0] - share * run[0]) * c + (at[1] - share * run[1]) * s, 2880)
    way.push(c, s, ease(0, 1, k ? turn - first : 1 - turn + first), 0)
    // Near the ground the air is slower than the gusts that pass overhead.
    shift.push(along(0.6), wrap((at[1] - 0.6 * run[1]) * c - (at[0] - 0.6 * run[0]) * s, 720), along(0.75), along(0.48))
  }
  return { way, shift }
}

/** Whether anything moves at all, with the strongest gusts. */
export function stirs(c: Creeping) {
  return c.dry > 0.01 && c.creep.ready && Math.hypot(...c.wind) * gusty[1] > Math.min(c.snow_m_s, c.sand_m_s)
}
/** Wind between and within gusts, as shares of the mean. */
export const gusty = [0.7, 1.35] as const

/** A tile of smooth noise for the streamers: two independent fields. */
export const grainSize = 256
export function grainTile() {
  const n = grainSize,
    side = 32,
    out = new Uint8Array(n * n * 4)
  let state = 48271
  const dice = () => (state = (state * 48271) % 2147483647) / 2147483647
  for (const channel of [0, 1]) {
    const knots = Float32Array.from({ length: side * side }, dice)
    const at = (i: number, j: number) => knots[((j + side) % side) * side + ((i + side) % side)]
    const weights = (t: number) => [(1 - t) ** 3 / 6, (3 * t ** 3 - 6 * t * t + 4) / 6, (-3 * t ** 3 + 3 * t * t + 3 * t + 1) / 6, t ** 3 / 6]
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) {
        const u = (x * side) / n, v = (y * side) / n, i = Math.floor(u), j = Math.floor(v)
        const a = weights(u - i), b = weights(v - j)
        let sum = 0
        for (let q = 0; q < 4; q++) for (let p = 0; p < 4; p++) sum += a[p] * b[q] * at(i + p - 1, j + q - 1)
        // A smooth sum of dice stays near the middle, so spread it out.
        out[4 * (y * n + x) + channel] = Math.round(255 * clamp(0.5 + 1.75 * (sum - 0.5)))
      }
  }
  for (let i = 3; i < out.length; i += 4) out[i] = 255
  return out
}

/** Needs `dustGlow`, `dustTone` and `sunLight` of the shading stage. */
export const creepGLSL = String.raw`
uniform highp sampler2D creepMap;
uniform sampler2D creepGrain;
uniform vec4 creepAt;    // corner of the map in the picture, its base height, how dry
uniform vec4 creepWind;  // direction, speed, spare
uniform vec2 creepRun;   // place of the picture in the gusts
uniform vec4 creepWay[2];   // two directions around that of the wind, and their shares
uniform vec4 creepShift[2]; // place in the threads: along, across, along the fastest, along the slowest
uniform vec2 creepLifts; // wind that lifts snow and sand
uniform vec4 creepJet;   // where exhaust strikes, its height over that, speed of its wash there
uniform vec2 creepBlown; // how far the wash has blown, and out to where it strips the ground
uniform vec4 creepBare;  // middle and radius of the ground that exhaust has swept, and the share gone
float creepNoise(vec2 q,float px,vec2 size,int channel){
  return textureLod(creepGrain,q/size,log2(max(1.,px*float(${grainSize})/size.y)))[channel];
}
// Long threads side by side, that swing a little and swell in groups.
float creepThreads(vec2 P,vec4 way,vec4 run,float px){
  float a=dot(P,way.xy),c=dot(P,vec2(-way.y,way.x))+run.y,slow=a+run.w;
  c+=(creepNoise(vec2(slow,c),px,vec2(720.),0)-.5)*7.+(creepNoise(vec2(slow,c),px,vec2(240.),1)-.5)*3.
    +(creepNoise(vec2(slow,c),px,vec2(90.),0)-.5)*.9;
  return .36*creepNoise(vec2(a+run.x,c),px,vec2(180.,10.),0)+.38*creepNoise(vec2(a+run.x,c),px,vec2(360.,40.),1)
    +.26*creepNoise(vec2(a+run.z,c),px,vec2(60.,3.),1);
}
float creepWeave(vec2 q,float px){
  float thread=0.;
  for(int i=0;i<2;i++)if(creepWay[i].z>.01)thread+=creepWay[i].z*creepThreads(q,creepWay[i],creepShift[i],px);
  return thread;
}
// Speed of the wash of the exhaust over the ground, as in particles/airflow.ts.
vec2 creepWash(vec2 q){
  if(creepJet.w<=0.)return vec2(0.);
  vec2 s=q-creepJet.xy;float r=max(.01,length(s)),k=r/creepJet.z;
  return s/r*creepJet.w*pow(max(k,.3),-1.1)*smoothstep(0.,.3,k);
}
// From near by each thread is itself a run of fine wisps, 0 to 1 with a mean of
// about a half. Their size follows the pixel, so that they show at any distance.
float creepWisps(vec2 q,float px){
  float n=clamp(log2(max(px,1e-4)*85.),0.,3.),low=exp2(floor(n)),next=fract(n);
  return mix(creepNoise(q,px,vec2(24.,1.5)*low,0),next>0.?creepNoise(q,px,vec2(24.,1.5)*2.*low,0):0.,next);
}
// There the threads run outwards from the foot of the jet. Each parts in two
// whenever the way around has doubled, so far out they are as fine as close by.
float creepFan(vec2 s,float r,float px,float parts,bool fine){
  float a=r-creepBlown.x,c=atan(s.y,s.x)*${(120 / (2 * Math.PI)).toFixed(5)}*parts;
  px*=19.*parts/r;
  c+=(creepNoise(vec2(a,c),px,vec2(360.,60.),0)-.5)*4.;
  if(fine)return creepWisps(vec2(a,c),px);
  return .36*creepNoise(vec2(a,c),px,vec2(180.,10.),0)+.38*creepNoise(vec2(a,c),px,vec2(360.,40.),1)
    +.26*creepNoise(vec2(a,c),px,vec2(72.,3.),1);
}
float creepRays(vec2 q,float px,bool fine){
  vec2 s=q-creepJet.xy;
  float r=max(length(s),4.),far=max(0.,log2(r/19.)),parts=exp2(floor(far)),next=smoothstep(.3,.7,fract(far));
  return (next<1.?creepFan(s,r,px,parts,fine)*(1.-next):0.)+(next>0.?creepFan(s,r,px,2.*parts,fine)*next:0.);
}
// How much of the air at a place is wash.
float creepRule(vec2 wash){float j=dot(wash,wash);return smoothstep(.2,.8,j/(j+creepWind.z*creepWind.z+.01));}
float creepWeave(vec2 q,float px,float rule){
  return (rule<1.?creepWeave(q,px)*(1.-rule):0.)+(rule>0.?creepRays(q,px,false)*rule:0.);
}
// Returns light behind the sheet in alpha and that of the sheet itself. Lamps
// light it as they light the ground, or it would lie on bright snow as a stain.
vec4 creepOver(vec3 P,vec3 N,vec3 eye,bool solid,float sunny,vec3 lamplit){
  if(creepAt.w<=0.)return vec4(0.,0.,0.,1.);
  vec2 g=(P.xz-creepAt.xy)*${(1 / cell_m).toFixed(6)},i=floor(g),f=g-i;
  float rim=min(min(g.x,g.y),float(${cells - 1})-max(g.x,g.y));
  if(rim<=0.)return vec4(0.,0.,0.,1.);
  ivec2 t=ivec2(i);
  vec4 a=texelFetch(creepMap,t,0),b=texelFetch(creepMap,t+ivec2(1,0),0),c=texelFetch(creepMap,t+ivec2(0,1),0),e=texelFetch(creepMap,t+ivec2(1,1),0);
  vec4 here=mix(mix(a,b,f.x),mix(c,e,f.x),f.y);
  vec2 stock=here.yz*creepAt.w*smoothstep(0.,8.,rim);
  if(stock.x+stock.y<.01)return vec4(0.,0.,0.,1.);
  vec2 slope=vec2(mix(b.x-a.x,e.x-c.x,f.y),mix(c.x-a.x,e.x-b.x,f.x))*${(1 / cell_m).toFixed(6)};
  // What was hit is the ground itself, or stands over it by so much. The map is
  // coarse, so level ground a little off it still counts as ground.
  float over=P.y-creepAt.z-here.x;
  over=solid&&N.y>.35&&over<1.8+5.*length(slope)?0.:max(0.,over-.15);
  if(over>3.)return vec4(0.,0.,0.,1.);
  vec3 V=eye-P;float d=length(V);V/=d;
  float rise=max(.012,V.y-dot(slope,V.xz));
  vec2 w=creepWind.xy,q=P.xz;
  float px=d*.0018*inversesqrt(clamp(rise,.03,1.));
  // Gusts sweep across, and only they pass the limit in moderate wind. Air
  // speeds up over what rises against it and slackens behind.
  vec2 gq=q+creepRun;
  float gust=.6*creepNoise(gq,px,vec2(720.),0)+.4*creepNoise(gq,px,vec2(240.),1);
  float blows=creepWind.z*mix(${gusty[0].toFixed(2)},${gusty[1].toFixed(2)},smoothstep(.2,.8,gust))*clamp(1.+.9*dot(slope,w),.6,1.4);
  vec2 k=clamp((blows-creepLifts)/7.,0.,1.5)*step(.001,stock);
  // Exhaust and wind add up, so where they meet the air stands and nothing flies.
  vec2 wash=creepWash(q);float rule=creepRule(wash),left=1.;
  if(creepJet.w>0.){
    blows=length(w*blows+wash);
    k=clamp((blows-creepLifts)/7.,0.,1.5)*step(.001,stock);
    // Close to its foot the ground is soon bare.
    left=smoothstep(.2*creepBlown.y,.7*creepBlown.y,distance(q,creepJet.xy));
  }
  // Swept ground (see wash.ts) has nothing left to give. The wind still brings
  // some across from the snow around it.
  if(creepBare.w>0.)left*=1.-creepBare.w*mix(.65,1.,rule)*(1.-smoothstep(.7,1.1,distance(q,creepBare.xy)/creepBare.z));
  if(left<=0.)return vec4(0.,0.,0.,1.);
  float drive=dot(k,stock)/(stock.x+stock.y),much=k.x*stock.x+k.y*stock.y;
  if(much<.004)return vec4(0.,0.,0.,1.);
  // Snow leaps higher than sand, and both higher in stronger wind.
  float tall=mix(.05,.16,stock.x/(stock.x+stock.y))+.22*drive;
  float path=tall/rise*exp(-over/tall)*(1.-exp(-rise*d/tall));
  float sum=0.,low=.62-.15*min(1.,drive),veil=.003+.1*max(0.,drive-.9),gain=(.7+.8*much)*left;
  // Higher up only the thick ones are left, and gales close the sheet.
  for(int j=0;j<3;j++){
    float h=j==0?.2:j==1?.8:1.7,part=j==0?.4:j==1?.36:.24;
    float dense=smoothstep(low,low+.3,creepWeave(q+V.xz*min(h*tall/rise,.8*d),px,rule)-.03*float(j));
    sum+=part*(dense*dense+veil);
  }
  if(px<.24){
    float wisps=rule>0.?rule*creepRays(q,px,true):0.;
    for(int i=0;i<2;i++)if(creepWay[i].z>.01){
      float a=dot(q,creepWay[i].xy),c=dot(q,vec2(-creepWay[i].y,creepWay[i].x))+creepShift[i].y;
      c+=.8*creepNoise(vec2(a+creepShift[i].z,c),px,vec2(36.,18.),1);
      wisps+=(1.-rule)*creepWay[i].z*creepWisps(vec2(a+creepShift[i].z,c),px);
    }
    sum*=mix(1.,.1+3.2*wisps*wisps,1.-smoothstep(.09,.24,px));
  }
  float lost=1.-exp(-path*sum*gain);
  vec3 ray=-V;float toward=max(0.,dot(ray,sunward));
  // So low the dust is thick enough to throw light back at the sun as well.
  vec3 glow=dustGlow(ray)+dustTone.rgb*(sunLight*sunny*.11+lamplit);
  // Snow is white and throws much of the light ahead.
  vec3 around=min(unpack(adopt(textureLod(sky,vec3(ray.x,.35,-ray.z),max(0.,skyMips-1.)).rgb)),vec3(6.));
  vec3 snow=vec3(.84,.88,.93)*((skyMips>0.?around:unpack(adopt(fogTint)))*1.1+sunLight*sunny*(.17+.1*toward*toward+.4*pow(toward,9.))+lamplit);
  // Only the light of the sun itself is cast into shade, so none under cloud.
  // Grains of snow hand nearly all of it on to the ground, sand less.
  float shade=0.;
  if(sunward.y>.02){
    float dense=smoothstep(low,low+.3,creepWeave(q+sunward.xz/max(.12,sunward.y)*.6*tall,px,rule));
    vec3 sun=sunLight*sunny*sunward.y*.3183,rest=lamplit+(skyMips>0.?around:unpack(adopt(fogTint)));
    shade=mix(.2,.07,stock.x/(stock.x+stock.y))*sun.g/(sun.g+rest.g+1e-4)*smoothstep(.02,.2,sunward.y)
      *(1.-exp(-(tall/max(.12,sunward.y))*(dense*dense+veil)*gain))*exp(-over/tall);
  }
  return vec4(mix(glow,snow,k.x*stock.x/max(1e-4,much))*lost,(1.-lost)*(1.-shade));
}
`
