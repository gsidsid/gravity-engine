import type { Scene } from '@babylonjs/core/scene'
import { pipelineOf } from '../light/pipeline'
import { response, surfaceOutputs } from '../light/glsl'

// The cabin under the light stage. The metals and fabrics report what they
// are made of and are lit like the port outside. Lamps and displays inside
// the cabin are not known to that stage, so their light is added here. The
// canopy is drawn over the finished picture.

export const cabinOutputs = response + surfaceOutputs + 'uniform mat4 world;uniform vec3 sunLight;'
const views = 'uniform mat4 world;uniform vec3 sunLight;'
/** From the cabin's own axes, in metres, to the world. */
const outward = `
vec3 outward(vec3 d){return normalize(normalize(world[0].xyz)*d.x+normalize(world[1].xyz)*d.y+normalize(world[2].xyz)*d.z);}
// How much of the outside a direction sees past the frame, seat and rear wall.
float opening(vec3 d){return smoothstep(-.48,.45,.21*d.y-d.z)*smoothstep(-.6,.05,d.y);}
`
export const cabinFunctions = outward
export const canopyInputs = response + views + outward

/** Daylight that reaches the cabin, 0 to 1. The older look knows only day. */
export function daylight(scene: Scene) {
  const frame = pipelineOf(scene)?.frame
  if (!frame) return 1
  // Over a landing site the horizon takes the sun away.
  const up = frame.site ? Math.min(1, Math.max(0, (frame.sunward.y + 0.03) / 0.06)) : 1
  return Math.max(0.05, up * Math.min(1, frame.sun.g / 3))
}

/** Ends the lit part of the cabin's shell. */
export const cabinSurface = `
  {
    float ao=.12+.88*pow(coat.a,.85);
    vec3 openDir=normalize(openSky);
    float keySide=sat(dot(openDir,sun)),light=dot(sunLight,vec3(.21,.72,.07));
    float outside=mix(.42+.58*opening(openDir),.2+.8*opening(R),sat(metallic*1.2)*(1.-rough));
    vec3 body=pow(coat.rgb,vec3(2.2))*(albedo/max(coat.rgb*coat.rgb,vec3(1e-4)));
    body=mix(body*1.25,body*1.7,sat(metallic));
    if(optic){body=vec3(.02,.03,.034);metallic=0.;rough=.06;}
    if(matte){body*=.5;rough=max(rough,.7);}
    // One bounce between the parts, worked out when the cabin was assembled.
    vec3 glow=(body*(1.-.86*metallic)+.2*body*metallic)*scatter*light*(.07+.22*keySide*exposure());
    vec3 led=workLights(N,R,alpha);
    glow+=led*(matte?.055:1.)*(.12+body)*ao+spill(N,R,metallic,rough);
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
vec3 water(vec2 q,float amount,float px){
  vec3 found=vec3(0.);
  float seen=1.-smoothstep(.002,.008,px);
  if(amount<.01||seen<.01)return found;
  // Beads that hold on, each in its own shape.
  for(int k=0;k<3;k++){
    float pitch=k==0?.034:k==1?.017:.009;
    vec2 g=q/pitch+float(k)*23.7,c=floor(g);
    float r=grain(c+3.),s=grain(c+9.);
    // A bead grows, lets go and comes back at another time.
    float age=fract(drops.z*(.015+.03*s)+r);
    if(grain(c+floor(drops.z*(.015+.03*s)+r)*7.)>amount*(k==0?.16:k==1?.3:.42)*(1.-.5*sat(drops.w*3.)))continue;
    float size=(.14+.3*s*s)*smoothstep(0.,.25,age)*(1.-smoothstep(.96,1.,age));
    vec2 v=fract(g)-.5-(.5-size)*.9*(vec2(r,s)*2.-1.);
    v.y*=v.y>0.?.78:1.1;
    v+=.02*vec2(sin(v.y*31.+r*40.),0.);
    float l=length(v)/size;
    if(l<1.)found=vec3(v/size,smoothstep(1.,.86,l));
  }
  // Runs with a head and a broken trail.
  float lane=q.x/.043,c=floor(lane),r=grain(vec2(c,5.)),s=grain(vec2(c,11.));
  if(r<.1+.45*amount){
    float along=q.y/.42+drops.y*(.6+.8*s)+r*17.,y=fract(along),n=floor(along);
    float bend=.2*sin(q.y*39.+r*60.+n)+.12*sin(q.y*91.+s*50.);
    float x=fract(lane)-.5-bend,wide=.09+.09*s;
    vec2 head=vec2(x/wide,(y-.08)*.42/(wide*.043)/1.5);
    if(length(head)<1.)found=vec3(head,smoothstep(1.,.86,length(head)));
    else if(y>.08&&y<.7){
      float bead=noise2(vec2(n*7.+c,q.y*230.)),keep=(1.-smoothstep(.1,.7,y))*step(.45,bead);
      float w=wide*(.35+.6*bead);
      if(abs(x)<w)found=vec3(x/w,(bead-.7),.7*keep);
    }
  }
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
  vec3 w=water(q,drops.x,px);w.z*=framed();
  if(w.z>.01){
    // A drop is a small strong lens: it shows the world upside down, dark at
    // the rim where the light is bent away from the eye.
    float l=min(1.,length(w.xy));
    vec3 bent=normalize(ray-(A*w.x+B*w.y)*(.55+.75*l));
    // The view outside is captured without most of the ground.
    vec3 seen=max(beyond(bent,1.5),around*.3)*(1.-.6*smoothstep(.6,1.,l));
    vec3 lean=normalize(N+(A*w.x+B*w.y)*.8);
    seen+=sunLight*(.9*pow(sat(dot(reflect(ray,lean),sun)),90.)+.5*pow(sat(dot(bent,sun)),60.));
    shown=mix(shown,pack(seen)*.94,w.z);alpha=mix(alpha,.94,w.z);
  }
  gl_FragColor=vec4(shown,alpha)*reveal;
}
`
