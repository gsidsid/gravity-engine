import { airflowGLSL, type Airflow, type Triple } from '../particles/airflow.ts'

// How a plant with branches moves in the air. Three parts, each at its own
// pace: the stem leans and swings slowly, the boughs bounce on it and stream to
// lee, and the leaves flutter. All follow the airflow that also carries snow,
// dust and rain, so a gust reaches a tree together with what it carries.
//
// The first two depend only on the place in the tree. Wood, leaves and every
// distant form of the same tree call the same lines and stay together.

/** Lean of the top as a share of the height when a crown is blown flat, and the
 * push of the air, kg/m3 (m/s)^2, that gives half of it. */
export const stem = { most: 0.19, half: 700 } as const
/** The same for a bough, as a share of its distance from the stem. */
export const bough = { most: 0.24, half: 300 } as const
/** Push that gives half of the flutter of a leaf. */
export const leafHalf = 35

/** Share of the full effect at a speed in air of a density. */
export const pushed = (speed_m_s: number, density_kg_m3: number, half: number) => {
  const push = density_kg_m3 * speed_m_s * speed_m_s
  return push / (push + half)
}
/** How far snow presses a full bough down, in heights of the plant, by its
 * distance from the stem. Fronds that reach further than the plant is high do
 * not go flat on the ground. */
export const sag = { most: 0.12, reach: 5.8 } as const
export const sags = (off: number) => sag.most * (1 - Math.exp(-sag.reach * off * off))
// A landing jet spreads in a low sheet. A quarter of a mature tree can
// already be above it. A push so low has less leverage on a tall trunk.
export const wall = 1.35
export const washHeight = (tall: number) => Math.min(wall, 0.25 * tall)
const lever = (tall: number) => Math.sqrt(Math.min(1, (4 * wall) / Math.max(0.01, tall)))
/** The furthest that a tree of full give leaves its place at rest, in heights:
 * its top, and its boughs for each height of distance from the stem. */
export function leeway(air: Airflow, foot: Triple, tall: number) {
  // Gust RMS is specified for one axis. Both horizontal axes can be at
  // their peak together: sqrt(2) * (.8 + .45) / sqrt((.8² + .45²) / 2).
  const { x, y, z } = air.wind,
    gust = 2.73 * air.place.w,
    fastest = Math.hypot(x, z) + gust,
    still = !(air.jets[3] > 0 || air.wake[3] > 0)
  let top = 1.48 * stem.most * pushed(fastest, air.density_kg_m3, stem.half)
  if (!still) {
    const v = air.at([foot[0], foot[1] + washHeight(tall), foot[2]]),
      // airBend includes vertical flow. Bound that gust component too.
      s = (Math.hypot(v[0] - x, v[1] - y, v[2] - z) + 2.87 * air.place.w) ** 2
    top += lever(tall) * (0.24 * 1.44 * s) / (s + (10 + 0.5 * tall) ** 2)
  }
  return { top, side: 0.51 * pushed(fastest, air.density_kg_m3, bough.half) }
}
/** Radians per second at which a stem of this height swings. Tall ones are slow. */
export const pace = (height_m: number) => 7.6 / Math.sqrt(Math.max(0.4, height_m))

const f = (v: number) => v.toFixed(4)
/** `vec2 stemLean(foot, tall, seed)`: east and south at the top, in heights.
 * `void sway(q, foot, tall, seed, give)`: moves a point of the tree, given in
 * heights from its foot. `leafShake(key)`: -1 to 1. */
export const swayGLSL =
  airflowGLSL +
  String.raw`
uniform vec4 laden;
uniform float treeDensity;
float airPress(vec2 v,float half_){float s=treeDensity*dot(v,v);return s/(s+half_);}
vec2 airWay(vec2 v){return v/max(.01,length(v));}
vec2 gustAt(vec3 foot,float tall){return airWind.xz+airPlace.w*airGust(foot+vec3(0.,.6*tall,0.)).xz;}
// Exhaust and wakes, on top of the wind. One value for the whole tree.
vec2 airPush(vec3 foot,float tall,float seed){
  if(airJets[0].w<=0.&&airWake[0].w<=0.)return vec2(0.);
  // The wash of a landing runs along the ground, below the middle.
  vec3 p=foot+vec3(0.,min(${f(wall)},.25*tall),0.);
  vec3 lean=airBend(airAt(p).xyz-airWind.xyz-airPlace.w*airGust(p),10.+.5*tall);
  // It whips at its own pace, faster when it is small.
  float beat=airWind.w*(26./sqrt(max(.01,tall)))+seed*40.;
  return lean.xz*.24*sqrt(min(1.,${f(4 * wall)}/max(.01,tall)))*(1.+.3*sin(beat)+.14*sin(beat*2.3+1.));
}
vec2 stemLean(vec2 v,vec3 foot,float tall,float seed){
  vec2 lean=airWay(v)*${f(stem.most)}*airPress(v,${f(stem.half)});
  // It swings past where the wind holds it and back, and a little sideways.
  float beat=airWind.w*7.6/sqrt(max(.4,tall))*(.85+.3*fract(seed*7.13))+seed*40.;
  return lean*(1.+.34*sin(beat)+.12*sin(2.7*beat+1.3))+vec2(-lean.y,lean.x)*.24*sin(.91*beat+2.)+airPush(foot,tall,seed);
}
vec2 stemLean(vec3 foot,float tall,float seed){return stemLean(gustAt(foot,tall),foot,tall,seed);}
void sway(inout vec3 q,vec3 foot,float tall,float seed,float give){
  float h=q.y,off=length(q.xz),r=max(0.,off-.015)*smoothstep(.02,.16,h);
  if(give>0.){
    vec2 v=gustAt(foot,tall),way=airWay(v);
    // Snow weighs a bough down, the long ones most.
    float sag=laden.x>0.?min(.4*max(0.,h),give*${f(sag.most)}*(1.-exp(-${f(sag.reach)}*r*r))*laden.x):0.,high=h*h*give;
    float hold=give*r*airPress(v,${f(bough.half)});
    // Boughs on another side or at another height are out of step.
    float beat=airWind.w*22./sqrt(max(.4,tall)),own=seed*61.+dot(q.xz/max(off,.001),vec2(2.1,-1.7))+13.*h;
    float swing=sin(beat+own)+.5*sin(1.73*beat+2.1*own+1.);
    q.xz+=way*hold*(${f(bough.most)}+.15*swing);
    q.y+=hold*.13*sin(.87*beat+1.3*own)+.04*hold*swing;
    q.y-=sag;
    q.xz+=high*stemLean(v,foot,tall,seed);
  }
}
float leafShake(float key){
  float a=fract(key*.6180339);
  return airPress(airWind.xz,${f(leafHalf)})*sin(airWind.w*(8.+9.*a)+key)*(.7+.3*sin(airWind.w*(1.3+a)+2.*key));
}
`
