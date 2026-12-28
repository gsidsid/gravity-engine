/** Where clouds stand and how high they reach, for the sky and for their shadows. */
export const cloudGround = `
uniform sampler2D cloudMap;
uniform vec4 cloudBody;    // base and top in km, share of the sky covered, how even the heights are
uniform vec4 cloudStyle;   // tall, span, bite, water
uniform vec4 cloudKind;    // rolls, anvil, veil, standing waves
// Small clouds stand scattered, large ones gather around clearings.
float fieldOf(vec4 a,vec4 b){return .5*a.r+.3*b.r+.16*b.a+mix(.16,.62,smoothstep(.2,.7,cloudStyle.y))*(a.g-.5);}
// How much stands here, how high it reaches, and how near the middle of a storm
// it is: from 0 at the rim of its ice to 1 in the tower.
vec3 ground(vec2 q){
  // Groups grow and shrink with the weather. Stretching one pattern would send
  // the far sky sliding, so one of twice the size fades in instead.
  float octave=log2(cloudStyle.y/.85),whole=floor(octave+.001),part=smoothstep(.15,.85,octave-whole);
  vec2 place=q;
  q/=.85*exp2(whole);
  vec4 a=textureLod(cloudMap,q*.0141,2.);
  vec4 b=textureLod(cloudMap,mat2(.8,.6,-.6,.8)*q*.0337+.31,2.5);
  float field=fieldOf(a,b);
  if(part>.004){
    vec2 w=q*.5;
    vec4 c=textureLod(cloudMap,w*.0141,2.),e=textureLod(cloudMap,mat2(.8,.6,-.6,.8)*w*.0337+.31,2.5);
    // Two patterns together are more even than one, which would shift the cover.
    field=.4+(mix(field,fieldOf(c,e),part)-.4)*inversesqrt(part*part+(1.-part)*(1.-part));
    a=mix(a,c,part);b=mix(b,e,part);
  }
  if(cloudKind.x>0.){
    // Finite cloud streets stretch along the wind. Use the advected place,
    // so that a change of weather cannot drag distant streets sideways.
    // The two scales of the surrounding air bend and break their outlines.
    vec2 wind=vec2(.83,.5578);
    vec2 street=vec2(dot(place,wind),dot(place,vec2(-wind.y,wind.x)));
    vec2 bend=.24*(vec2(a.g,b.g)-.5)+.11*(vec2(b.r,a.r)-.47);
    // Run obliquely across the map so adjacent streets sample different cells.
    vec2 along=mat2(.8,.6,-.6,.8)*(street*vec2(.023,.069));
    vec2 head=textureLod(cloudMap,along+bend,2.).rg;
    float roll=.78*(head.r-.47)+.22*(head.g-.5);
    field=mix(field,.4+roll+.45*(field-.4),cloudKind.x*.85);
  }
  float cover=cloudBody.z;
  // The map is close to a bell curve, so this height leaves the asked share.
  float gap=clamp(1.-cover,.004,.996),above=.4+.37*(pow(gap,.14)-pow(1.-gap,.14));
  // Small ones rise gently from their rim, which leaves the air room to tear them.
  float small=1.-smoothstep(.3,.85,cloudStyle.y);
  float c=clamp((field-above+.012*small)*mix(4.6,3.4,cover)*(1.-.2*small),0.,1.);
  float tall=clamp((.3+.75*smoothstep(.3,.8,a.b)+.3*(b.b-.4))*smoothstep(0.,.62,c),.1,1.);
  float spread=0.;
  if(cloudKind.y>.01){
    // Storms stand some 25 km apart, one tower each, and keep the rest low.
    float storm=textureLod(cloudMap,place*.0066+.11,1.).b+.35*(a.r-.5);
    float core=smoothstep(.62,.82,storm)*cloudKind.y;
    c=max(c*(1.-.5*cloudKind.y*(1.-core)),core);
    tall=mix(tall*(1.-.55*cloudKind.y),.55,core);
    spread=clamp((storm-.36)/.55,0.,1.)*cloudKind.y;
  }
  // The layer ends softly, however tall they would like to be.
  float even=cloudBody.w*(1.-cloudKind.y),high=1.-exp(-1.15*mix(tall,1.,even)*cloudStyle.x);
  // A flat sheet fills its layer, so whoever climbs through leaves it at its top.
  return vec3(c,mix(high,.9,smoothstep(.4,1.,even)),spread);
}
// Share of the sun that a place in this chart keeps, y in km above the sea.
float cloudShade(vec3 p,vec3 toSun){
  if(cloudBody.z<=.01||toSun.y<=.02||p.y>=cloudBody.y)return 1.;
  // Keep the shadow on the ground. Inside the bank, look the same
  // fraction into the remaining depth instead of behind the receiver.
  float depth=cloudBody.y-cloudBody.x,into=max(0.,p.y-cloudBody.x);
  float rise=into>0.?.12*(cloudBody.y-p.y):cloudBody.x+.12*depth-p.y;
  vec3 g=ground(p.xz+toSun.xz*rise/max(.1,toSun.y));
  // The same local crown height as the volume. Storm ice reaches the lid.
  float crown=mix(g.y,1.,smoothstep(.2,.65,g.z));
  float left=1.-smoothstep(0.,max(.001,depth*crown),into);
  return 1.-.78*smoothstep(.12,.62,g.x)*smoothstep(.02,.1,toSun.y)*left;
}
`
