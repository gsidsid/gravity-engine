import type {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial'
import sky from '../../../../../worlds/sky.json' with {type:'json'}
import type {Triple} from '../simulation/schema.ts'

// The other planets of the system as bright points among the stars.

const dot=(a:Triple,b:Triple)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
const cross=(a:Triple,b:Triple):Triple=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
const unit=(a:Triple)=>a.map(v=>v/Math.hypot(...a)) as Triple

export type Wanderer={name:string,way:Triple,radius:number,light:Triple}

/** Direction, sine of the half width and light of each planet. `sun` and `north`,
 * the pole of the home planet, are directions in any one frame of length 1. All
 * planets go round in one plane, which holds the sun. */
export function wanderersAt(seconds:number,sun:Triple,north:Triple):Wanderer[]{
 const turn=(o:typeof sky.home.orbit)=>2*Math.PI*(o.phase_deg/360+seconds/o.period_s)
 // Under a sun straight over the pole any plane through it will do.
 const lean=north.map((v,i)=>v-dot(sun,north)*sun[i]) as Triple
 const up=unit(Math.hypot(...lean)>1e-3?lean:cross(sun,[.6,0,.8])),along=cross(up,sun)
 const home=sky.home.orbit.radius_m
 return sky.planets.map(({name,radius_m,orbit,light,colour})=>{
  const angle=turn(orbit)-turn(sky.home.orbit),[s,c]=[Math.sin(angle),Math.cos(angle)]
  const place=[0,1,2].map(i=>-orbit.radius_m*(c*sun[i]+s*along[i])) as Triple
  const from=place.map((v,i)=>v+home*sun[i]) as Triple,far=Math.hypot(...from)
  // Share of the side towards us that has day.
  const lit=.5+.5*dot(from,place)/far/orbit.radius_m
  const flux=light*lit*(radius_m/far)**2
  // The eye tells far fewer steps than there are, as with the stars.
  const seen=Math.min(2.2,1.5*(flux/2e-7)**.25),most=Math.max(...colour)
  return {name,way:from.map(v=>v/far) as Triple,radius:radius_m/far,light:colour.map(v=>seen*Math.sqrt(v/most)) as Triple}
 })
}

const count=sky.planets.length
export const wandererUniforms=['wanderers','wandererLight']
export const wandererView = /* wgsl */ `
uniform wanderers: array<vec4f,${count}>;
uniform wandererLight: array<vec3f,${count}>;
fn wandererGlow(d: vec3f, pixel: f32) -> vec3f {
  var c = vec3f(0.);
  let p = pixel*pixel;
  for (var i=0; i<${count}; i++) {
    let body = uniforms.wanderers[i];
    let off = d-body.xyz;
    let size = body.w*body.w;
    let k = dot(off,off)/(.45*size+.7*p);
    if (k<90.) { c+=uniforms.wandererLight[i]*(1.+3.*p/(p+size))*(exp(-k)+.05*exp(-.09*k)); }
  }
  return c;
}
`

/** Moves them. All directions are those of the picture: east, up and south. */
export function createWanderers(shader:ShaderMaterial){
 const places=new Array<number>(4*count).fill(0),lights=new Array<number>(3*count).fill(0)
 return (sun:Triple,north:Triple,seconds:number)=>{
  wanderersAt(seconds,sun,north).forEach(({way,radius,light},i)=>{
   way.forEach((v,k)=>{places[4*i+k]=v});places[4*i+3]=radius
   light.forEach((v,k)=>{lights[3*i+k]=v})
  })
  shader.setArray4('wanderers',places).setArray3('wandererLight',lights)
 }
}
