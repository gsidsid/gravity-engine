// How a thin leaf takes the light, for trees, shrubs, ferns and grass alike.

/**
 * leafSun: what a leaf sends to the eye for one unit of sunlight. N is the side
 * that faces the eye, V points to the eye, L to the sun.
 *
 * A green leaf reflects and lets through about as much light. What comes
 * through has passed the pigments twice as far, so it is yellower and purer,
 * and it leaves mostly the way it came: leaves glow when the sun is behind them.
 * The upper wax adds a broad white shine, stronger at a glancing angle.
 *
 * leafThin: colour of the light that comes through, as a share of the body. A
 * dead leaf has no green left, and what passes it is brown and weaker. Needles
 * and other bluish leaves are thick and waxy, so less gets through.
 *
 * leafDeep: what a leaf in the shade of others sends to the eye for one unit of
 * the light that those have caught. They pass part of it on, yellower than it
 * came, and wood and soil add some without that colour, so the inside of a wood is warm and not blue like the shade of a wall.
 */
export const leafGLSL = String.raw`
vec3 leafThin(vec3 body){return mix(vec3(.58,.52,.36),vec3(.89,1.04,.36)*(1.-.6*smoothstep(.48,.62,body.b/max(body.g,1e-4))),smoothstep(.85,1.15,body.g/max(body.r,1e-4)));}
vec3 leafDeep(vec3 body){vec3 both=body*(1.+leafThin(body));return both*mix(vec3(dot(both,vec3(.3,.5,.2))),both,.5)*.5*.3183;}
vec3 leafSun(vec3 N,vec3 V,vec3 L,vec3 body,float rough){
  float l=dot(N,L),front=max(0.,l),toward=max(0.,-dot(V,L));
  vec3 H=normalize(V+L+1e-4*N);
  float nh=max(0.,dot(N,H)),vh=max(0.,dot(V,H)),a=max(.2,rough*rough),a2=a*a;
  float dd=nh*nh*(a2-1.)+1.,f=1.-vh,F=.04+.3*f*f*f*f*f;
  // No blade is flat enough to flash like glass.
  float shine=min(a2/(3.14159*dd*dd)*.25,.9)*F*.15*min(1.,front*4.);
  toward*=toward;
  return body*.3183*front*(1.-F)+vec3(shine*front)
    +body*leafThin(body)*.3183*max(0.,-l)*(1.+1.1*toward*toward);
}
`
