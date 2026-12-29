import { response, surfaceOutputs } from '../light/glsl'

// The cabin under the light stage. The metals and fabrics report what they
// are made of and are lit like the port outside. Lamps and displays inside
// the cabin are not known to that stage, so their light is added here. The
// canopy is drawn over the finished picture.

export const cabinOutputs = response + surfaceOutputs + 'uniform vec3 sunLight;'
const views = 'uniform mat4 world;uniform vec3 sunLight;'
/** From the cabin's own axes, in metres, to the world. */
const outward = `
vec3 outward(vec3 d){return normalize(normalize(world[0].xyz)*d.x+normalize(world[1].xyz)*d.y+normalize(world[2].xyz)*d.z);}
// How much of the outside a direction sees past the frame, seat and rear wall.
float opening(vec3 d){return smoothstep(-.48,.45,.21*d.y-d.z)*smoothstep(-.6,.05,d.y);}
`
export const cabinFunctions = outward
export const canopyInputs = response + views + outward

/** Ends the lit part of the cabin's shell. */
export const cabinSurface = `
  {
    float ao=.12+.88*pow(coat.a,.85);
    vec3 openDir=normalize(openSky);
    float keySide=sat(dot(openDir,sun)),light=dot(sunLight,vec3(.21,.72,.07));
    float openingLight=mix(.42+.58*opening(openDir),.2+.8*opening(R),sat(metallic*1.2)*(1.-rough));
    vec3 body=pow(coat.rgb,vec3(2.2))*(albedo/max(coat.rgb*coat.rgb,vec3(1e-4)));
    body=mix(body*1.25,body*1.7,sat(metallic));
    // Pillars and the upper frame stand in the open window. The glass around
    // them and the pale lining behind the pilot light them from all sides.
    float frame=smoothstep(-.3,-.2,p.y);
    body*=1.+.9*frame*(1.-body);
    ao=mix(ao,.35+.65*ao,frame);
    openingLight=mix(openingLight,.62+.38*openingLight,frame);
    rough=mix(rough,clamp(rough,.35,.73),frame);
    if(optic){body=vec3(.02,.03,.034);metallic=0.;rough=.06;}
    if(composite)rough=max(rough,rubber?.59:.51);
    if(matte){body*=.5;rough=max(rough,.76);}
    // One bounce between the parts, worked out when the cabin was assembled.
    vec3 glow=(body*(1.-.86*metallic)+.2*body*metallic)*scatter*light*(.07+.22*keySide*exposure());
    vec3 led=workLights(N,R,alpha);
    glow+=led*(matte?.055:1.)*(.12+body)*ao+spill(N,R,metallic,rough);
    // Sky through the panes beside each pillar, plus a soft sheen on its edges.
    float side=.35+.65*sat(.5-.5*N.z+.25*N.y),sheen=pow(1.-sat(abs(dot(N,V))),3.);
    glow+=frame*ao*light*vec3(.86,.95,1.08)*side*(.055*(body+.05)+.03*sheen*(1.-.6*rough));
    // Keep the heated shield's amber return even in a shadowed cabin.
    glow+=entry*entry*vec3(1.,.215,.051)*(.29+1.85*frame*side)*(.2+.8*ao)*
      (body+.072+.16*sheen+mix(vec3(.036),body,metallic)*pow(sat(-R.z),3.));
    // Eyes in the dark still find the deck: the instruments light the cabin.
    glow+=body*vec3(.0032,.0042,.005)*ao;
    gl_FragColor=vec4(pack(glow),0.);
    lumenSurface(outward(N),clamp(body,0.,1.),rough,sat(metallic),exposure(),ao*openingLight,optic?2.:1.,1.);
    return;
  }
`
export const cabinLamp = `
    {
      gl_FragColor=vec4(pack(unpack(adopt(coat.rgb*lamp(kind)))*1.4),0.);
      lumenSurface(outward(N),vec3(.02),.4,0.,0.,.2,1.,1.);
      return;
    }
`

/** The canopy. The result replaces a share `alpha` of the picture behind it. */
export const canopySurface = `
uniform samplerCube outside;
uniform highp sampler2D surfaceGuide;
uniform sampler2D canopyFilm,thickness,rime;
uniform vec4 surfaceState; // water, frost, fog and dust
uniform vec2 flux;         // rain that lands now, and how wet the ice is
// The panes also lie in front of their own frame. Water is outside of it.
float framed(){
  float z=texelFetch(surfaceGuide,ivec2(min(gl_FragCoord.xy*.5,vec2(textureSize(surfaceGuide,0))-1.)),0).z;
  return z<0.&&z>-4.?0.:1.;
}
vec3 beyond(vec3 d,float level){
  vec3 c=textureLod(outside,outward(d)*vec3(1.,-1.,-1.),level).rgb;
  // Undo the film on the strongest channel only, or bright sky turns yellow.
  float m=max(c.r,max(c.g,c.b));
  return min(unpack(adopt(vec3(m))).r,12.)*unpack(c/max(m,.001));
}
void main(){
  vec3 ray=normalize(p-eye),N=normalize(n);
  if(dot(N,ray)>0.)N=-N;
  vec3 A=normalize(cross(vec3(0.,1.,.001),N)),B=cross(N,A);
  vec2 q=vec2(dot(p,A),dot(p,B));
  vec3 R=reflect(ray,N);
  float cosine=max(.04,-dot(ray,N)),f=.034+.84*fifth(1.-cosine);
  vec2 d=min(coords,1.-coords);
  float rim=min(d.x,d.y),px=max(length(dFdx(p)),length(dFdy(p)));
  // Both faces of the 13 mm sheet mirror the lit displays, a little apart.
  vec3 T=refract(ray,N,1./1.514);
  vec3 offset=(T+reflect(T,N))*(.013/max(.1,-dot(T,N)));
  vec3 mirrored=reflectedDeck(p/stretch,R/stretch);
  mirrored+=vec3(.49,.57,.55)*reflectedDeck((p+offset)/stretch,R/stretch);
  // The rest of the mirror image is the dark cabin behind the pilot.
  vec3 around=beyond(vec3(0.,.8,-.6),5.);
  vec3 light=(mirrored*.8+around*.018)*(f+.02);
  // Fine scratches and wipe marks only show against the sun or a bright sky.
  float veil=noise2(q*31.)*noise2(q*8.),wipe=noise2(vec2(2.3*q.x,150.*length(q-vec2(.16,-.52))));
  float dust=smoothstep(.985,1.,grain(floor(q*900.)))*(1.-smoothstep(.0006,.002,px));
  float dirt=.008+.03*veil*wipe+.12*exp(-rim*26.)*(.4+veil)+.12*dust;
  // An angular map fixed to the ply follows its curvature as the eye
  // moves, independently of screen coordinates and display expansion.
  vec3 stock=p/stretch;
  vec2 uv=.5+stock.xy*vec2(.468987,-.834066)/max(.12,-stock.z);
  vec3 marks=texture2D(canopyFilm,uv).rgb;
  dirt+=.12*marks.g+.06*marks.b;
  float toward=sat(dot(ray,sun));
  float phase=.03+.5*pow(toward,24.)+5.*pow(toward,400.);
  light+=dirt*(sunLight*phase+around*.12);
  // A long way through the sheet, and its cut edge, take more light and leave
  // it slightly green.
  float path=1./sqrt(1.-(1.-cosine*cosine)/2.29);
  float hold=1.-pow(.955,path)*(1.-f*.9)*(1.-.5*exp(-rim*60.));
  light+=vec3(.25,.42,.36)*around*.10*exp(-rim*60.);
  float alpha=clamp(hold+dirt*.5,0.,1.);
  // The picture behind holds a power of its light. Add what this veil would
  // add to a scene about as bright as the outside.
  vec3 scene=around*.3+.004,shown=pack(light+scene)-pack(scene);
  // Water on the outer face. xy leans like the surface of a drop, z says how
  // much of one is here.
  vec3 w=vec3(0.);
  float amount=framed();
  vec2 ice=texture2D(rime,uv).rg;
  float frost=surfaceState.y,reached=ice.r*1.6;
  if(surfaceState.x>.003){
    // Pinheads, too small to run. Rain falls everywhere, meltwater stays near
    // the ice that it came from.
    float held=surfaceState.x*mix(1.,1.-smoothstep(0.,.3,reached-frost),flux.y*(1.-sat(flux.x*3.)));
    vec2 g=q/.0046,c=floor(g);
    if(grain(c)>1.-held*.49){
      float r=.085+.18*pow(grain(c-13.),2.75);
      vec2 v=(fract(g)-.24-.5*vec2(grain(c+3.),grain(c+12.)))/r;
      w=vec3(v,(1.-smoothstep(.8,1.,length(v)))*(1.-smoothstep(.0015,.0035,px)));
    }
    float h=texture2D(thickness,uv).r;
    if(h>.004){
      vec2 pixel=1./vec2(textureSize(thickness,0));
      vec2 slope=vec2(texture2D(thickness,uv+vec2(pixel.x,0.)).r-texture2D(thickness,uv-vec2(pixel.x,0.)).r,
                      texture2D(thickness,uv+vec2(0.,pixel.y)).r-texture2D(thickness,uv-vec2(0.,pixel.y)).r);
      vec3 cap=normalize(vec3(slope*vec2(-4.2,4.2),1.));
      w=vec3(cap.xy,smoothstep(.014,.34,h));
    }
  }
  w.z*=amount;
  if(w.z>.01){
    // A drop is a small strong lens: it shows the world upside down, dark at
    // the rim where the light is bent away from the eye.
    float l=min(1.,length(w.xy));
    vec3 bent=normalize(ray-(A*w.x+B*w.y)*(.3+.8*l*l));
    // The view outside is captured without most of the ground. Its lower half
    // shows the sky, its upper half the darker ground.
    float up=smoothstep(-.12,.3,bent.y);
    vec3 seen=mix(around*.34,max(beyond(bent,1.5),around*.5),up)*(1.-.4*smoothstep(.75,1.,l));
    vec3 lean=normalize(N+(A*w.x+B*w.y)*.8);
    seen+=sunLight*(.9*pow(sat(dot(reflect(ray,lean),sun)),90.)+.5*pow(sat(dot(bent,sun)),60.));
    shown=mix(shown,pack(seen)*.84,w.z);alpha=mix(alpha,.84,w.z);
  }
  // Neither ice nor dirt can cover the cabin frame.
  if(amount>.01&&dot(surfaceState.yzw,vec3(1.))>.003){
    float field=.64*noise2(q*23.)+.36*noise2(q*58.);
    float clump=noise2(q*210.),speck=noise2(q*900.),wet=flux.y;
    // The map tells when ice reaches a spot. Coarse grains roughen the front.
    float age=step(.003,frost)*(frost+.09*(ice.g-.5)+.05*(clump-.5)-reached+1.)-1.;
    float thick=smoothstep(-.03,.15,age)*(.16+.84*(1.-exp(-3.4*max(age,0.))));
    thick*=(.6+.42*ice.g)*(.6+.44*clump+.36*speck)*(1.-.45*wet);
    float cover=amount*(1.-exp(-2.6*thick));
    float mist=amount*.29*surfaceState.z*(.38+.92*field)*exp(-10.*rim);
    // Ice scatters the light from outside into an even, milky veil.
    vec3 scatter=vec3(.005,.007,.009)+(.34*around+.05*sunLight)*vec3(.88,.96,1.);
    vec2 lean=normalize(vec2(dot(sun,A),-dot(sun,B))+1e-3)*vec2(.0013,.0023);
    float relief=(.8+.3*ice.g)*(1.+(.7*(ice.g-texture2D(rime,uv+lean).g)+.34*(speck-.5)+.2*(clump-.5))*(1.-.7*wet));
    // Melting ice turns glassy and dark at its rim.
    relief*=1.-.22*wet*(1.-smoothstep(0.,.09,age));
    shown=mix(shown,pack(scatter),sat(mist));alpha=mix(alpha,.94,sat(mist));
    shown=mix(shown,pack(scatter*relief),cover);alpha=mix(alpha,.9,cover);
    float stain=amount*surfaceState.w*exp(-11.*rim)*(.15+.45*field);
    shown=mix(shown,pack(.25*scatter*vec3(.8,.43,.211)),stain);
    alpha=mix(alpha,.88,stain);
  }
  gl_FragColor=vec4(shown,alpha)*reveal;
}
`
