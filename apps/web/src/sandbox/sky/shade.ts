/** Where clouds stand and how high they reach, for the sky and for their shadows. */
export const cloudGround = `
uniform sampler2D cloudMap;
uniform vec4 cloudBody;    // base and top in km, share of the sky covered, storm
uniform vec4 cloudStyle;   // tall, span, bite, water
// Small clouds stand scattered, large ones gather around clearings.
float fieldOf(vec4 a,vec4 b){return .5*a.r+.3*b.r+.16*b.a+mix(.16,.62,smoothstep(.2,.7,cloudStyle.y))*(a.g-.5);}
// How much stands here, how high it reaches.
vec2 ground(vec2 q){
  q/=cloudStyle.y;
  vec4 a=textureLod(cloudMap,q*.0141,2.);
  vec4 b=textureLod(cloudMap,mat2(.8,.6,-.6,.8)*q*.0337+.31,2.5);
  float field=fieldOf(a,b);
  float cover=cloudBody.z;
  // The map is close to a bell curve, so this height leaves the asked share.
  float gap=clamp(1.-cover,.004,.996),above=.4+.37*(pow(gap,.14)-pow(1.-gap,.14));
  float c=clamp((field-above)*mix(4.6,3.4,cover),0.,1.);
  float tall=clamp((.3+.75*smoothstep(.3,.8,a.b)+.3*(b.b-.4))*smoothstep(0.,.62,c),.1,1.);
  // The layer ends softly, however tall they would like to be.
  return vec2(c,1.-exp(-1.15*mix(tall,1.,cloudBody.w*.6)*cloudStyle.x));
}
// Share of the sun that a place in this chart keeps, y in km above the sea.
float cloudShade(vec3 p,vec3 toSun){
  if(cloudBody.z<=.01||toSun.y<=.02||p.y>=cloudBody.x)return 1.;
  float rise=cloudBody.x+.12*(cloudBody.y-cloudBody.x)-p.y;
  vec2 g=ground(p.xz+toSun.xz*rise/max(.1,toSun.y));
  return 1.-.78*smoothstep(.12,.62,g.x)*smoothstep(.02,.1,toSun.y);
}
`
