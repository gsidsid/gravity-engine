// The local deck casts one ray for each 3×3 square. A screen-wide
// phase gradient is visible as diagonal rows of holes along a thin rim.
// Scramble the start independently per ray, keeping the nine temporal
// strata from paced(). From above, a stride may span most of a cloud
// edge. Keep those samples closer to the middle of the interval.
export const bankShift = `
float cloudShift(){
  vec3 p=fract(gl_FragCoord.xyx*vec3(.1031,.1030,.0973));
  p+=dot(p,p.yzx+33.33);
  float phase=fract((p.x+p.y)*p.z+tick*.61803399);
  float width=mix(.85,.12,smoothstep(.35,3.5,height*.001));
  return .5+width*(phase-.5);
}
`
