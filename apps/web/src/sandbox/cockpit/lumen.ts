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
    float outside=mix(.42+.58*opening(openDir),.2+.8*opening(R),sat(metallic*1.2)*(1.-rough));
    vec3 body=pow(coat.rgb,vec3(2.2))*(albedo/max(coat.rgb*coat.rgb,vec3(1e-4)));
    body=mix(body*1.25,body*1.7,sat(metallic));
    // Pillars and the upper frame stand in the open window. The glass around
    // them and the pale lining behind the pilot light them from all sides.
    float frame=smoothstep(-.3,-.2,p.y);
    body*=1.+.9*frame*(1.-body);
    ao=mix(ao,.35+.65*ao,frame);
    outside=mix(outside,.62+.38*outside,frame);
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
    lumenSurface(outward(N),clamp(body,0.,1.),rough,sat(metallic),exposure(),ao*outside,optic?2.:1.,1.);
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
uniform sampler2D canopyFilm,thickness;
uniform vec4 surfaceState; // water, frost, fog and dust
uniform vec4 drops;      // amount, travel in metres, seconds, sheet speed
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
// Water on the outer face. xy leans like the surface of a drop, z says how
// much of one is here.
vec3 bead(vec2 g,float r,float s,float size,vec2 pull){
  vec2 v=g-.5-(.5-size)*.9*(vec2(r,s)*2.-1.);
  // Pinned edges: no two outlines are alike, and air stretches them.
  float turn=atan(v.y,v.x);
  float outline=1.+.2*sin(2.*turn+r*37.)+.11*sin(3.*turn+s*53.)+.06*sin(5.*turn+r*91.);
  v-=pull*dot(v,pull)*.35;
  if(size<=1e-6)return vec3(0.);
  float l=length(v)/(size*outline);
  return l<1.?vec3(v/(size*outline),1.-smoothstep(.8,1.,l)):vec3(0.);
}
// Runs with a head and a broken trail. y points where the water goes.
vec3 runs(vec2 q,float amount,float thin,float travel){
  float pitch=mix(.047,.019,thin),lane=q.x/pitch,c=floor(lane);
  float r=grain(vec2(c,5.)),s=grain(vec2(c,11.));
  if(r>amount)return vec3(0.);
  float reach=mix(.42,.3+.5*s,thin);
  float along=-q.y/reach+travel*(.5+s)+s*17.,y=fract(along),n=floor(along);
  float x=fract(lane)-.5-mix(.2,.07,thin)*sin(q.y*39.+s*60.+n)-mix(.12,.05,thin)*sin(q.y*91.+s*50.);
  float wide=mix(.07+.1*s,.05+.09*s,thin);
  vec2 head=vec2(x/wide,(y-.08)*reach/(wide*pitch)/mix(1.5,3.5,thin));
  float l=length(head);
  if(l<1.)return vec3(head,1.-smoothstep(.8,1.,l));
  if(y<.08||y>.85)return vec3(0.);
  // The trail thins out, then breaks up.
  float knots=noise2(vec2(n*7.+c,q.y*mix(230.,90.,thin))),w=wide*(.25+.6*knots)*(1.-.6*y);
  if(abs(x)>w)return vec3(0.);
  return vec3(x/w,(knots-.6)*.6,.75*smoothstep(.2+.5*y,.35+.5*y,knots));
}
vec3 water(vec2 q,vec2 wind,float amount,float px){
  vec3 found=vec3(0.);
  float seen=1.-smoothstep(.002,.008,px),rush=sat(drops.w*4.);
  if(amount<.01||seen<.01)return found;
  // Patches that were just wiped by a run hold less than others.
  float patchy=.35+1.3*noise2(q*7.+3.)*noise2(q*19.+9.)*2.;
  for(int k=0;k<4;k++){
    float pitch=k==0?.0052:k==1?.0105:k==2?.023:.052;
    float share=k==0?.62:k==1?.4:k==2?.16*(1.-.6*rush):.07*(1.-.9*rush);
    if(pitch<px*2.2)continue;
    vec2 g=q/pitch+float(k)*23.7,c=floor(g);
    float r=grain(c+3.),s=grain(c+9.);
    // A bead grows, lets go and comes back at another time.
    float life=drops.z*(.015+.03*s)+r,age=fract(life);
    if(grain(c+floor(life)*7.)>amount*share*patchy)continue;
    float size=(.1+.3*s*s*s+.05*r)*smoothstep(0.,.25,age)*(1.-smoothstep(.96,1.,age));
    vec3 b=bead(fract(g),r,s,size,wind*rush);
    if(b.z>0.)found=b;
  }
  // Slow water runs down, fast air drives thin streaks along the glass.
  vec3 fall=runs(vec2(q.x,-q.y),(.08+.35*amount)*(1.-rush),0.,drops.y);
  vec2 side=vec2(wind.y,-wind.x);
  vec3 blown=runs(vec2(dot(q,side),dot(q,wind)),(.12+.5*amount)*rush,1.,drops.y);
  if(fall.z>.01)found=fall;
  if(blown.z>.01)found=vec3(side*blown.x+wind*blown.y,blown.z);
  return found*vec3(1.,1.,seen);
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
  vec3 w=water(q,normalize(vec2(dot(vec3(0.,.45,1.),A),dot(vec3(0.,.45,1.),B))+vec2(0.,1e-4)),drops.x,px);
  float amount=framed();
  if(surfaceState.x>.003){
    float h=texture2D(thickness,uv).r;
    if(h>.004){
      vec2 pixel=1./vec2(textureSize(thickness,0));
      vec2 slope=vec2(texture2D(thickness,uv+vec2(pixel.x,0.)).r-texture2D(thickness,uv-vec2(pixel.x,0.)).r,
                      texture2D(thickness,uv+vec2(0.,pixel.y)).r-texture2D(thickness,uv-vec2(0.,pixel.y)).r);
      vec3 cap=normalize(vec3(slope*vec2(-2.6,2.6),1.));
      w=vec3(cap.xy,smoothstep(.014,.34,h));
    }
  }
  w.z*=amount;
  if(w.z>.01){
    // A drop is a small strong lens: it shows the world upside down, dark at
    // the rim where the light is bent away from the eye.
    float l=min(1.,length(w.xy));
    vec3 bent=normalize(ray-(A*w.x+B*w.y)*(.3+.8*l*l));
    // The view outside is captured without most of the ground.
    vec3 seen=max(beyond(bent,1.5),around*mix(.3,.62,.5+.5*w.y*l))*(1.-.4*smoothstep(.75,1.,l));
    vec3 lean=normalize(N+(A*w.x+B*w.y)*.8);
    seen+=sunLight*(.9*pow(sat(dot(reflect(ray,lean),sun)),90.)+.5*pow(sat(dot(bent,sun)),60.));
    shown=mix(shown,pack(seen)*.94,w.z);alpha=mix(alpha,.94,w.z);
  }
  // Rime nucleates along the seal and advances unevenly toward the
  // centre. Dirt dries at the rim. Neither can cover the cabin frame.
  if(amount>.01&&dot(surfaceState.yzw,vec3(1.))>.003){
    float field=.64*noise2(q*23.)+.36*noise2(q*58.);
    float frost=surfaceState.y,fog=surfaceState.z,dust=surfaceState.w;
    float edge=rim+.093*(.5-field)+.036*(.5-noise2(q*122.+field));
    float ice=sat(2.3*frost)*(1.-smoothstep(.108*frost-.026,.16*frost+.013,edge));
    float mist=fog*(.38+.92*field)*exp(-10.*rim);
    float rime=amount*sat(ice*(.47*field+.86*marks.r+.13*grain(floor(q*1140.))+.09)+.29*mist);
    vec3 scatter=vec3(.005,.007,.009)+(.39*around+.09*sunLight)*vec3(.65,.88,1.);
    shown=mix(shown,pack(scatter*(1.+.4*marks.r)),rime);
    alpha=mix(alpha,.94,rime);
    float stain=amount*dust*exp(-11.*rim)*(.15+.45*field);
    shown=mix(shown,pack(.25*scatter*vec3(.8,.43,.211)),stain);
    alpha=mix(alpha,.88,stain);
  }
  gl_FragColor=vec4(shown,alpha)*reveal;
}
`
