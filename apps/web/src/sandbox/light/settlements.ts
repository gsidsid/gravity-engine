import { response, surfaceOutputs } from './glsl'
import { facades } from './facades'
import { fixings } from './fixings'
import { before, splice, surfaceShader } from './splice'
import { wear } from './wear'

const varyings = before(
  'uniform vec3 sun,mist;',
  String.raw`
varying vec4 wall;   // half its width or radius, foot, head, 1 flat or -1 round
varying vec2 spot;   // along the wall, or from the middle of a ring
varying vec3 bodyN;
varying vec2 yaw;    // the building's own x axis, as east and south
`,
)

const placed = before(
  ' normalWS=normalize(cofactors*normal);',
  String.raw`
 bodyN=normal/span;yaw=f[0].xz/span.x;
 vec2 rise=(wallSpan.yz+PROTOTYPE_RADIUS)*span.y;
 if(wallSpan.x>0.){
   float k=length(normalize(vec2(normal.z,-normal.x))*span.xz);
   wall=vec4(wallSpan.x*k,rise,1.);spot=vec2(wallAt.x*k,0.);
 }else if(wallSpan.x<0.){
   float k=.5*(span.x+span.z);
   wall=vec4(-wallSpan.x*k,rise,-1.);spot=(position.xz-wallAt)*k;
 }else{wall=vec4(wallAt.x*min(span.x,span.z),rise,0.);spot=vec2(0.);}
`,
)

const helpers = String.raw`
// Paint, concrete and sheet metal, from the display colour they were mixed in.
vec3 pigmentOf(vec3 c){
  vec3 a=pow(max(c,vec3(0.)),vec3(2.2));
  return max(mix(vec3(dot(a,vec3(.2126,.7152,.0722))),a,.9)*.78,vec3(.02));
}
vec3 toBody(vec3 v){return vec3(dot(v.xz,yaw),v.y,dot(v.xz,vec2(-yaw.y,yaw.x)));}
vec3 toSite(vec3 b){vec2 q=yaw*b.x+vec2(-yaw.y,yaw.x)*b.z;return vec3(q.x,b.y,q.y);}
`

// Halls and towers. Units, vehicles, slabs and lamps keep their own shader.
const building = String.raw`
 if((type<6||type==9)&&piece<3.5){
   vec3 bn=normalize(bodyN),flat_=normalize(vec3(bn.z,0.,-bn.x)+vec3(1e-5,0.,0.));
   vec3 up_=cross(bn,flat_);
   vec3 ddx=dFdx(local),ddy=dFdy(local);
   vec2 px=vec2(length(vec2(dot(ddx,flat_),dot(ddy,flat_))),length(vec2(dot(ddx,up_),dot(ddy,up_))))+1e-4;
   float wide=max(px.x,px.y),kindOf=floor(piece+.5);
   vec3 e=toBody(v),l=toBody(sun);
   e=vec3(dot(e,flat_),dot(e,up_),dot(e,bn));l=vec3(dot(l,flat_),dot(l,up_),dot(l,bn));
   float seed=floor(variety*977.);
   vec4 look=vec4(wearHash(vec2(seed,1.)),wearHash(vec2(seed,2.)),wearHash(vec2(seed,3.)),wearHash(vec2(seed,4.)));
   float side=floor(atan(bn.z,bn.x)*1.273+.5);

   vec3 tone=mix(vec3(.713,.745,.739),vec3(.844,.781,.682),fract(variety*22.71));
   tone=mix(tone,vec3(.62,.7,.76),frost*.7);tone=mix(tone,vec3(.68,.45,.33),oxide*.8);
   float identity=fract(variety*191.313);
   vec3 paint=pigmentOf(mix(base,tone,type==1?.8:type==0||type==2?.4*identity:0.));
   if(type==5){
     vec3 accent=mix(signalPaint*.86,tone,smoothstep(.43,.72,identity));
     if(identity<.162)accent=vec3(.26,.334,.386);
     paint=pigmentOf(accent)*.85;
   }
   Face s=Face(paint,clamp(rough,.3,.95),type==0&&rough<.5?.5:.08,1.,vec2(0.),0.);
   float pane=0.,sunlit=1.;
   vec3 day=(.066*vec3(.82,.92,1.)+pow(max(mist,vec3(0.)),vec3(2.2))*.114)*smoothstep(-.135,.33,sun.y);
   bool ring=wall.w<-.5;
   vec2 size=vec2(ring?6.2831853*wall.x:2.*wall.x,max(wall.z-wall.y,.01));
   vec2 p=vec2(ring?(atan(-spot.y,spot.x)+3.14159265)*wall.x:spot.x+wall.x,profile.x-wall.y);
   if(type==4){
     // Solar modules in thin frames, strings of cells with silver between.
     vec2 q=uv/vec2(1.05,1.72),j=facSpan(q+.5,vec2(.5-.018,.5-.011),vec2(.5+.018,.5+.011),px/vec2(1.05,1.72));
     vec2 cell=facSpan(q*vec2(6.,10.)+.5,vec2(.485),vec2(.515),px*vec2(5.7,5.8));
     s.albedo=mix(vec3(.012,.016,.03),vec3(.06),max(cell.x,cell.y)*.6);
     s.albedo=mix(s.albedo,vec3(.42),max(j.x,j.y));s.metal=.2;s.rough=.16+.3*max(j.x,j.y);
     s.slope=(vec2(wearHash(floor(q)+seed),wearHash(floor(q)+seed+5.))-.5)*.012*(1.-smoothstep(.3,1.,wide));
     s.albedo+=.03*wearCloud(vec3(uv*.6,seed),wide*.6);
   }else if(abs(bn.y)>.74){
     if(wall.w>-.5&&wall.x>5.)facRoof(s,local.xz,seed,wide,paint);
     else{
       float age_=wearCloud(vec3(local.xz*.4,seed),wide*.4);
       s.albedo*=.75+.4*age_;s.rough+=.2*(age_-.5);
     }
   }else if(type==9){
     facGround(s,glow,pane,sunlit,p,size,e,l,px,seed+side,look,kindOf,paint,day);
   }else if((type==1&&(ring||min(size.x,size.y)>1.9))||
            (!ring&&type==2&&kindOf<1.5&&size.x>5.&&size.y>7.)){
     // One call site keeps the compiler from inlining the room tracer
     // separately for cylindrical, flat and lift-shaft windows.
     float baySeed=ring?seed:seed+side*3.;
     if(type==2){baySeed+=1.;look.x=.3;}
     facWindows(s,glow,pane,sunlit,p,size,e,l,px,baySeed,look,paint,day);
   }else if(ring){
     if(size.y>2.4&&wall.x>2.)facTank(s,p,size,px,seed+floor(wall.x*7.),look.w);
     else s.albedo*=1.-.3*facRuns(p,size.y-p.y,seed,wide);
   }else if(type==1){
     s.albedo=vec3(.11,.12,.125);s.metal=.9;s.rough=.08;pane=1.;
     glow+=day*.06;
   }else if(type==3&&size.x>4.&&size.y>3.){
     float pitch=.32,k=1.-smoothstep(.06,.2,px.x),wave=fract(p.x/pitch);
     s.slope.x+=(step(.1,wave)*step(wave,.25)-step(.55,wave)*step(wave,.7))*.8*k;
     s.ao*=1.-.2*step(.7,wave)*k;s.metal=.25;s.rough=.55;
     fixFace(s,vec2(p.x,size.y-p.y),size,pitch,.22,look.w,wide);
     vec2 bay=vec2(max(1.,floor(size.x/7.5+.5)),1.);
     float post=facSpan(p.x/size.x*bay.x+.5,.5-.2/7.5,.5+.2/7.5,px.x*bay.x/size.x);
     s.albedo=mix(s.albedo,paint*1.5+.02,post*.7);
   }else if(type==0&&rough>.7){
     fixBare(s,p,true,look.w,wide);
     s.albedo*=1.-.35*facRuns(p,size.y-p.y,seed,wide);
   }else if(min(size.x,size.y)>1.1){
     facPanels(s,p,size,type==2?vec2(5.6,1.05):vec2(2.6,1.5),px,seed+side,.5+.5*look.w);
   }else s.albedo*=1.-.4*facRuns(p,size.y-p.y,seed,wide);
   // Two scales of fading that no single panel explains.
   s.albedo*=1.+.22*facAge(p+seed*3.,seed,wide);
   s.albedo=mix(s.albedo,vec3(.2,.085,.045),oxide*(.12+.25*sky+.2*exp(-p.y*.12))*(1.-pane));
   s.albedo=mix(s.albedo,vec3(.62,.66,.7),frost*.35*smoothstep(.5,.9,sky)*(1.-.86*pane));
   vec3 N=normalize(bn+(flat_*s.slope.x+up_*s.slope.y));
   lumenSurface(toSite(N),clamp(s.albedo,0.,.9),clamp(s.rough,.04,1.),clamp(s.metal,0.,1.),sunlit,occlusion*s.ao,pane>.5?2.:1.,0.);
   gl_FragColor=vec4(pack(glow),0.);
   return;
 }
`

/** Hands district buildings to the light stage. Walls, windows and roofs are
 * worked out here. Units, vehicles, ground slabs, streets and lamps keep their
 * own shader. Sun, sky, reflections, haze and whatever the weather lays on
 * them come from the shared stages. */
export const settlements = surfaceShader('district', ({ vertexSource, fragmentSource }) => {
  return {
    vertexSource: splice(vertexSource, [
      varyings,
      before('attribute vec3 position,normal;', 'attribute vec3 wallSpan;\nattribute vec2 wallAt;\n'),
      placed,
    ]),
    fragmentSource: splice(fragmentSource, [
      varyings,
      before('uniform sampler2D contact;', surfaceOutputs + response + '\n#define DISTRICT_SURFACE_PASS\n'),
      ['void main(){', wear + fixings + facades + helpers + `
uniform float portShare;
void main(){
 if(portShare<1.&&fract(52.982*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))))>=portShare)discard;
`],
      before(' if((built||facade)&&abs(n.y)<.74&&!vehicle){', building),
      before(
        ' vec3 key=sunlight();',
        String.raw` {
   float pane=clamp(glassArea,0.,1.),solid=1.-pane;
   vec3 paint=mix(pigmentOf(base),vec3(.02,.025,.028),pane);
   if(type==8){
     float px=.5*(length(dFdx(plot))+length(dFdy(plot)));
     float worn=wearCloud(vec3(plot*.045,variety),px*.045),fine=wearCloud(vec3(plot*.7,variety+9.),px*.7);
     paint*=(.72+.56*worn)*(.88+.24*fine);rough=clamp(rough+.25*(worn-.5),.3,1.);
   }
   lumenSurface(N,paint,mix(clamp(rough,.12,.95),.07,pane),.55*gloss*solid*step(.3,gloss),shade,occlusion,pane>.5?2.:1.,0.);
   // pressureGlass returned linear transmission for glazed entrances
   // and individual bays. Other optics include reflected sunlight and
   // must stay out of the lamp buffer.
   if(pane>0.&&!vehicle&&(built||facade)&&abs(n.y)<.74)glow=pack(unpack(glow)+optics*pane);
   gl_FragColor=vec4(glow,0.);
   return;
 }
`,
      ),
    ]),
  }
})
