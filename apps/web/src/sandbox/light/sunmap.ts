import type { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { traversal } from './trace'

// Cache the height along one ray per texel. Nine neighbouring rays
// must agree before the cache can replace a visibility test. Nearby
// details and ambiguous edges still get the full geometry test.
export const sunMapSize = [4096, 2048] as const
/** The map is filled in this many pieces, one per frame. */
export const sunMapTiles = [8, 4] as const

export type SunPlane = {
  across: [number, number, number]
  up: [number, number, number]
  toward: [number, number, number]
  /** Low corner and size of the map in metres, on the plane facing the sun. */
  box: [number, number, number, number]
}
/** Fit a plane that faces the sun around an area with buildings on it. */
export function sunPlane(sun: Vector3, plan: readonly [number, number, number, number], height = 420): SunPlane {
  const flat = Math.hypot(sun.x, sun.z) || 1
  const across: SunPlane['across'] = sun.x || sun.z ? [sun.z / flat, 0, -sun.x / flat] : [1, 0, 0]
  const up: SunPlane['up'] = [
    sun.y * across[2] - sun.z * across[1],
    sun.z * across[0] - sun.x * across[2],
    sun.x * across[1] - sun.y * across[0],
  ]
  const low = [Infinity, Infinity],
    high = [-Infinity, -Infinity]
  for (const x of [plan[0], plan[0] + plan[2]])
    for (const z of [plan[1], plan[1] + plan[3]])
      for (const y of [-20, height])
        [across, up].forEach((a, i) => {
          const d = a[0] * x + a[1] * y + a[2] * z
          low[i] = Math.min(low[i], d)
          high[i] = Math.max(high[i], d)
        })
  return { across, up, toward: [sun.x, sun.y, sun.z], box: [low[0], low[1], high[0] - low[0], high[1] - low[1]] }
}

const plane = `
uniform vec3 sunAcross,sunUp,sunToward;
uniform vec4 sunBox;
`
export const sunMapShader =
  `
precision highp float;
precision highp int;
in vec2 vUV;
layout(location=0) out vec4 outColor;` +
  traversal +
  plane +
  String.raw`
void main(){
  vec2 a=sunBox.xy+vUV*sunBox.zw;
  float ground=-a.y*sunUp.y/sunToward.y,start=ground+2600.;
  vec3 o=sunAcross*a.x+sunUp*a.y+sunToward*start;
  Hit h=castRay(o,-sunToward,2700.);
  outColor=vec4(h.solid<0?-4000.:2600.-h.t,0.,0.,1.);
}`

/** 1 in sunlight, 0 in shadow, and below 0 where a ray has to decide. */
export const sunLookup =
  plane +
  String.raw`
uniform sampler2D sunMap;
uniform float sunMapped;
float sunFromMap(vec3 p,vec3 n,bool guess){
  if(sunMapped<.5)return -1.;
  vec3 a=abs(n);
  // Relief in the normal is too fine for this map.
  if(a.y>.92)n=vec3(0.,sign(n.y),0.);
  float facing=dot(n,sunToward);
  if(facing<.06)return guess?0.:-1.;
  vec2 size=vec2(textureSize(sunMap,0)),texel=sunBox.zw/size;
  vec2 at=(vec2(dot(p,sunAcross),dot(p,sunUp))-sunBox.xy)/texel;
  if(any(lessThan(at,vec2(2.)))||any(greaterThan(at,size-2.)))return guess?1.:-1.;
  float s=dot(p,sunToward)+dot(p,sunUp)*sunUp.y/sunToward.y;
  vec2 slope=clamp(-vec2(dot(n,sunAcross),dot(n,sunUp))/facing+vec2(0.,sunUp.y/sunToward.y),-12.,12.)*texel;
  float slack=.14+.5*(abs(slope.x)+abs(slope.y));
  ivec2 c=ivec2(at);
  if(guess){
    float h=texelFetch(sunMap,c,0).r;
    return h<=s+slack+.5?1.:0.;
  }
  bool lit=true,dark=true;
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
    ivec2 t=c+ivec2(x,y);
    float here=s+dot(slope,vec2(t)+.5-at);
    float h=texelFetch(sunMap,t,0).r;
    lit=lit&&h<=here+slack;
    dark=dark&&h>here+slack+.3;
    if(!lit&&!dark)return -1.;
  }
  return lit?1.:0.;
}
`
