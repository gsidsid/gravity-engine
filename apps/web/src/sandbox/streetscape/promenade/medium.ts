import { clipDetail } from './dissolve'
import { localDetail } from './detail'
import { grit, surveyShader } from './finish'
import { castShader } from './shadow'

const shared = `
precision highp float;
uniform vec3 sun,mist,chartEye,wind;
uniform float seconds,density;
varying vec3 at,eye,n,layoutCode;
#ifdef SUMMIT
uniform vec3 host;
#endif
varying vec4 colorPart;
varying vec2 finish,tex;
`

export const pavilionVertex =
  shared +
  `
attribute vec3 position,normal;
attribute vec4 color;
attribute vec2 uv,uv2;
uniform mat4 world,viewProjection,projection;
uniform vec3 cameraPosition;
void main(){
  at=position;
  vec3 normalPart=normal;
  if(uv2.y>19.5){
    bool serving=uv2.y<29.5;
    vec3 head=serving?vec3(-8.441,1.842,-.058):vec3(-7.196,1.427,2.146);
    float upper=smoothstep(head.y-.148,head.y-.1,at.y);
    float a=upper*(serving?.193*sin(seconds*.733)+.14*cos(seconds*1.431):.059*cos(seconds*.997));
    float c=cos(a),s=sin(a);
    mat2 m=mat2(c,-s,s,c);
    at.xz=head.xz+m*(at.xz-head.xz);
    normalPart.xz=m*normalPart.xz;
    float shift=smoothstep(head.y-.731,head.y-.129,at.y);
    at.x+=.0073*shift*sin(seconds*1.3);
    at.y+=.0048*shift*cos(seconds*1.911);
  }
  if(uv2.y>19.5&&uv2.y<29.5){
    // Reach across the grate with the free hand. Fade the motion up
    // through the forearm and leave the cuff and glove a single piece.
    float reach=smoothstep(-8.392,-8.053,at.x)*(1.-smoothstep(1.39,1.53,at.y));
    float hand=smoothstep(.018,.129,at.z);
    float lift=.5+.5*cos(.766*seconds+1.93);
    at.y+=reach*hand*.023*lift;
    at.x-=reach*hand*.018*lift;
  }
  float wave=seconds*1.61+dot(at.xz,vec2(.31,.44));
  if(uv2.y==9.){
    float fringe=sin(31.*uv.x+seconds*4.7)+.42*sin(91.*uv.x-seconds*6.141);
    at.x+=.0081*(fringe+sin(47.*at.y+seconds*14.1+at.z*31.))*uv.y;
    at.z+=.008*uv.y*fringe;
  }
  if(uv2.y==5.||uv2.y==15.) {
    float gust=.341+.264*sin(wave)+.114*sin(wave*3.1+at.y);
    float flutter=.017*sin(wave*4.861+at.y*16.1+at.x*6.2);
    vec3 flow=wind*mat3(world);
    at+=(uv2.y==15.?.51:1.)*uv.y*(gust*flow*.00317+vec3(flutter,flutter*.317,0.));
  }
  if(uv2.y==6.)at.y+=.009*sin(wave)*sin(3.1416*uv.x)*sin(3.1416*uv.y);
  eye=cameraPosition-world[3].xyz-mat3(world)*at;
  gl_Position=viewProjection*vec4(-eye,0.)+projection[3];
  n=mat3(world)*normalPart;
  colorPart=color;
  float room=uv2.x<0.?1.:0.;
#ifdef SUMMIT
  if(distance(host,chartEye+world[3].xyz-cameraPosition)<1.)room=-1.;
#endif
  layoutCode=vec3(world[0].x,room,world[2].x);
  finish=vec2(abs(uv2.x),uv2.y);tex=uv;
}`

export const pavilionFragment =
  shared +
  clipDetail +
  surveyShader +
  grit +
  castShader +
  localDetail +
  `
vec3 lamp(vec3 p,vec3 n,vec3 r,vec3 q,float rough){
  vec3 d=q-p;
  float d2=dot(d,d);
  vec3 l=d*inversesqrt(max(.001,d2));
  float side=sat(dot(l,n));
  float cone=smoothstep(-.33,.68,l.y);
  float shine=pow(sat(dot(l,r)),23./(rough+.19));
  return vec3(1.,.731,.434)*cone*(.039+.539*side+.31*shine)/(.194+d2);
}
vec3 local(vec3 v){return vec3(v.x*layoutCode.x-v.z*layoutCode.z,v.y,v.x*layoutCode.z+v.z*layoutCode.x);}
vec3 chart(vec3 v){return vec3(v.x*layoutCode.x+v.z*layoutCode.z,v.y,v.z*layoutCode.x-v.x*layoutCode.z);}
vec3 mirror(vec3 r,vec3 p,float day){
  float sky=smoothstep(-.213,.093,r.y);
  vec3 zenith=mix(mist,vec3(.311,.475,.692),smoothstep(.09,.832,r.y));
  vec3 light=mix(vec3(.238,.207,.171),zenith,sky);
  vec2 view=p.xz+r.xz*(3.28-p.y)/max(.05,r.y);
  vec2 delta=abs(view-vec2(-6.18,0.))/vec2(3.44,4.127);
  float shade=1.-smoothstep(.87,1.114,max(delta.x,delta.y));
  light=mix(light,vec3(.404,.337,.239),shade*step(.0,r.y)*step(p.y,3.28));
  return light*light*(.23+.77*day);
}
void main(){
  clipStreet();
  vec3 P=chartEye-eye;
  float range=length(eye);
  float day=smoothstep(-.091,.197,sun.y);
  vec3 V=eye/max(.01,range);
  vec3 N=normalize(n);
  vec3 F=normalize(cross(dFdx(eye),dFdy(eye)));
  if(dot(V,N)<0.)N=-N;
  if(dot(V,F)<0.)F=-F;
  int tag=int(finish.y+.5);
  if(tag>19){
    tag-=tag<30?20:30;
    if(tag==5)tag=17;
    else if(tag==3)tag=4;
    else if(tag==2)tag=3;
  }
  vec2 p=at.xz+at.y*vec2(.471,.971);
  float footprint=.56*max(length(dFdx(at)),length(dFdy(at)));
  float close=1.-smoothstep(.002,.028,footprint);
  float pore=stone(165.*p);
  float fleck=stone(27.*p)*.63+pore*.37;
  float grain=stone(1.94*p)*.52+stone(7.14*p)*.48;
  float micro=(fleck-.5)*close;
  vec3 base=colorPart.rgb;
  float rough=clamp(finish.x+.062*micro,.088,.94);
  float metal=tag==1?1.:0.;
  float bump=.036;
  float elevation=0.;
  if(tag==2){
    // Swept unbroken wood grain. The stringer retains the direction of
    // the bent plywood through the corners.
    vec2 seam=vec2(at.y+.168*at.z,at.z-.084*at.y)+at.x*vec2(.021,.496);
    float rate=stone(vec2(seam.x*94.+grain*2.487,seam.y*3.77));
    float stria=stone(vec2(seam.x*417.+rate*2.,seam.y*17.));
    vec2 board=vec2(at.z+at.x*.77,at.y+at.x*.23-at.z*.061);
    float figure=texture2D(timber,board*vec2(.637,1.39)).r;
    float brush=texture2D(timber,board*vec2(.198,2.41)).r-.5;
    base*=.731+.118*grain+.166*rate+.112*(stria-.5)*close+.781*(figure-.461);
    float polished=1.-smoothstep(.009,.327,abs(at.y-1.0));
    rough=clamp(rough+.144*brush-.103*polished,.18,.68);
    elevation=(figure-.5)*.00112+.00019*brush;
    bump=.047;
  }else if(tag==3||tag==6){
    float weave=sin(p.x*2603.)*sin(p.y*1817.)*(1.-smoothstep(.0002,.0017,footprint));
    float welt=tag==6?0.:1.-smoothstep(.001,.048,min(tex.y,1.-tex.y));
    base*=.874+.113*grain+.191*micro+.061*weave-.112*welt;
    bump=.12;
  }else if(tag==11){
    float vein=stone(1.66*p+grain*.22);
    vec3 aggregate=texture2D(mineral,p*.749+vec2(.121,.174)).rgb;
    vec3 chips=texture2D(mineral,mat2(.639,.749,-.749,.639)*p*1.747).rgb;
    float height=.67*aggregate.r+.33*chips.b;
    base*=.672+.234*grain+.328*fleck+.091*vein;
    base*=1.+.826*(aggregate-.551)+.733*(chips-.551);
    elevation=.001491*(height-.5)+.000423*(vein-.5);
    rough=clamp(rough+.42*(height-.5),.193,.947);
    bump=.138;
  }else if(tag==19){
    float grains=texture2D(mineral,p*1.716).r;
    base*=.379+grains*.816+.36*fleck;
    elevation=.0134*(grains-.56);
    bump=.224;
  }else if(tag==16){
    base*=.798+.208*tex.y+.071*sin(19.*tex.x)+.121*grain;
  }else if(tag==10){
    float bark=stone(at.xz*13.17+vec2(at.y*.372,at.y*.42));
    float fibre=stone(at.xz*83.21+vec2(at.y*1.81,at.y*2.17)+grain*2.);
    base*=.579+.83*bark+.346*(fibre-.5);
    bump=.329;
  }else if(tag==15){
    float edge=smoothstep(.421,.499,abs(tex.x-.5));
    float grainVein=.5+.5*sin(tex.x*73.+tex.y*7.17);
    float spent=smoothstep(.817,.998,tex.y+.071*grain);
    float burr=smoothstep(.481,.499,abs(tex.x-.5))*.5*(1.+sin(107.7*tex.y));
    float wash=(.871+.17*grainVein)*(.67+.36*tex.y);
    base*=wash;
    base+=burr*vec3(.281,.199,.136)*close;
    base=base*(.801+.235*grain+.062*grainVein*close)+.187*edge;
    base=mix(base,vec3(.731,.548,.361),.68*spent);
    bump=.093;
  }else if(tag==5){
    float ridge=abs(tex.x-.5);
    float midrib=1.-smoothstep(.003,.027,ridge);
    float vein=1.-smoothstep(.417,.488,abs(fract(7.*tex.y-ridge*1.616)-.5));
    base*=.917+.092*grain+midrib*.219+.094*vein+.094*tex.y;
    bump=.091;
  }else {
    float score=texture2D(timber,vec2(p.x*.42,p.y*3.527)).r;
    base*=.923+.126*grain+.124*micro;
    if(tag==1||tag==0){
      float burnish=smoothstep(.519,.721,score);
      base*=.946+.107*burnish+.311*(score-.5);
      rough=clamp(rough-.086*burnish+.147*micro,.137,.844);
      elevation=.000313*(score-.5);
    }
  }
#ifdef SUMMIT
  if(tag==7){
    base=texture2D(instruments,tex).rgb*(.97+.074*micro);
    rough=tex.y<.5?.124:tex.y>.79?.21:.39;
    bump=.004;
  }
#endif
  if(abs(elevation)>.0000001)N=perturb(N,-eye,elevation);
  float foam=0.;
  if(tag==8||tag==9){
    float w=seconds;
    vec2 drift=vec2(w*.911,-.137*w);
    float slope=.133*(stone(p*7.+drift+grain)-.5)+.064*(stone(p*17.-drift)-.5);
    float other=.097*(stone(p*13.+drift.yx)-.5);
    // Intersect the lip's falling parabola with the 421 mm waterline.
    // The foam and its spreading wake begin at that impact, not upstream.
    vec2 q=at.xz-vec2(6.808,-4.817);
    float wave=length(vec2(q.x,max(0.,abs(q.y)-.399)));
    float wash=exp(-wave*3.247);
    float crests=.58*cos(19.*wave-seconds*5.414+4.23*grain)+
      .42*cos(27.*wave-seconds*7.63+2.16*fleck+.55*q.y);
    float ripple=exp(-wave*.52)*crests*crests;
    N=normalize(N+chart(vec3(slope-.117*ripple,.0,other+.069*ripple*sign(q.y)))+.092*micro);
    if(tag==8){
      float churn=stone(at.xz*18.+vec2(w*1.8,w*.71));
      foam=(.207+.799*churn)*wash*(.612+.657*pore);
      base*=.517+.391*ripple+.541*foam;
    }else {
      vec2 p0=tex*vec2(97.,4.)-vec2(0.,w*6.31);
      float jet=.537*stone(p0)+.463*stone(p0*vec2(2.63,1.33));
      foam=(smoothstep(.567,.856,jet)*.426+.64*pow(tex.y,7.))*(.78+.33*pore);
      N=normalize(N+chart(vec3(0.,.173*(jet-.5),.918*(jet-.5))));
      base=vec3(.216,.303,.301)*(.577+.874*jet);
    }
    rough=.091+.154*foam;
  }else N=normalize(N+vec3(micro,(grain-.5)*close,(pore-.5)*close)*bump);
  vec2 vis=settlementVisibility(P,sun,F)*localShade(terrace(P),F);
  float beam=day*vis.x;
  float halo=sat(dot(V,N));
  vec3 reflected=reflect(-V,N);
  vec3 H=normalize(sun+V);
  float nl=sat(dot(sun,N));
  float fres=pow(1.-halo,5.);
  float nh=sat(dot(N,H));
  float a=rough*rough;
  float a2=a*a;
  float z=1.+(a2-1.)*nh*nh;
  float lobe=a2/(3.1416*z*z+.00001);
  float k=.14+.357*rough;
  float smith=nl/((nl*(1.-k)+k)*(halo*(1.-k)+k));
  vec3 albedo=base*base;
  float occlusion=.349+.651*sqrt(max(.0,colorPart.a));
  vec3 conductor=mix(vec3(.041),albedo,metal);
  vec3 schlick=mix(conductor,vec3(1.),pow(1.-sat(dot(H,V)),5.));
  vec3 sky=occlusion*vec3(.44,.538,.694)*(.62+.38*N.y)*(.101+.899*day)*vis.y;
  vec3 direct=vec3(1.41,1.261,1.037)*beam;
  vec3 color=albedo*(.946-.731*metal)*(sky+nl*direct);
  vec3 light=vec3(0.);
  vec3 r=local(reflected),localN=local(N);
  if(layoutCode.y>.5)light=lamp(at,localN,r,vec3(-3.854,2.226,0.),rough);
  else {
    light=lamp(at,localN,r,vec3(-6.12,2.27,2.208),rough);
    light+=lamp(at,localN,r,vec3(-6.12,2.27,-2.208),rough);
  }
  if(layoutCode.y<-.5){
    light+=lamp(at,localN,r,vec3(-8.279,2.532,0.),rough);
    float spot=exp(-3.1*abs(at.x+7.49)-2.746*abs(at.z+.706)-2.742*abs(at.y-1.741));
    light+=vec3(.092,.191,.141)*spot;
  }
  color+=light*(albedo+.146*metal)*(.58+4.649*(1.-day));
  // Cove light grazing the curved cane and the planted screen.
  bool porch=layoutCode.y>.5;
  float apron=exp(-1.131*abs(at.x+(porch?5.86:9.12))-1.581*abs(at.y-1.16));
#ifdef ICE
  vec3 heater=vec3(porch?-5.451:-8.714,2.269,porch?0.:sign(at.z)*2.208);
  vec3 ledge=vec3(porch?4.749:8.776,0.,porch?-.274:.193);
  float width=porch?1.697:3.278;
  vec3 warmth=heatStrip(at,localN,r,heater,1.,.819);
  warmth+=.21*heatStrip(at,localN,r,ledge+vec3(.305,1.144,0.),-1.,width);
  vec3 under=at-ledge;
  under.z-=clamp(under.z,-width,width);
  warmth+=.51*lamp(under,localN,r,vec3(-.723,2.246,.0),rough);
  color+=warmth*(.114+albedo)*(.77+1.87*(1.-day));
#endif
  float pool=.0;
#if !defined(ICE) && !defined(COPPER)
  if(!porch)pool=exp(-.481*abs(at.x-7.19)-1.307*abs(at.z+4.746)-.72*abs(at.y-.76));
#endif
  color+=(vec3(.117,.081,.051)*apron+vec3(.057,.091,.079)*pool)*(1.-day);
  float cab=exp(-1.271*abs(at.y-2.103)-.42*abs(at.x+(porch?3.854:6.17))-.72*abs(abs(at.z)-(porch?0.:2.199)));
  color+=vec3(.362,.186,.068)*cab*(1.-day)*(.46+.56*sat(dot(-N,vec3(.0,1.,.0))));
  color+=direct*(lobe*.27*smith)*schlick;
  vec3 ambientReflection=mirror(r,at,day);
#if defined(PROBE) && defined(WEBGL2)
  if(rough<.564){
    vec3 ray=reflected*vec3(1.,-1.,-1.);
    vec3 capture=textureLod(probe,ray,probeMip*(.019+.711*rough*rough)).rgb;
    float horizon=1.-smoothstep(.137,.741,r.y);
    ambientReflection=mix(ambientReflection,capture*capture*1.42,horizon*(1.-rough));
  }
#endif
  color+=ambientReflection*mix(conductor,vec3(1.),fres)*(.91-.417*rough)*vis.y;
  if(tag==5||tag==6||tag==15||tag==16){
    vec3 pass=(tag==5||tag==15)?vec3(.712,.86,.447):vec3(1.,.79,.49);
    color+=albedo*pass*(beam+.136)*sat(dot(-sun,N))*.781;
  }else if(tag==4||tag==12){
    color=mix(color,base*(tag==4?1.23:1.312),.959);
  }else if(tag==8||tag==9){
    vec3 reflection=ambientReflection;
    // Reflection of the filter box and the near planted bank. Disturbed
    // water breaks the edge into caustic streaks across the whole trough.
    vec3 reflectedPoint=at+(7.312-at.x)/max(.002,r.x)*r;
    float box=smoothstep(.0,.17,r.x)*(1.-smoothstep(1.21,1.29,reflectedPoint.y))*
      (1.-smoothstep(.521,.603,abs(reflectedPoint.z+4.817)));
    reflection=mix(reflection,vec3(.11,.13,.141)*day,box);
    float wall=sat((at.z+5.478)*9.)*sat((-4.143-at.z)*9.);
    if(tag==8){
      color*=.84;
      color+=reflection*(.173+.438*fres);
      color+=vec3(.032,.104,.133)*(.14+.59*(1.-day))*(.21+.79*wall);
    }else{
      // A short refraction ray reaches the wooden wall of the filter
      // box through the spillway. Disturbance and aeration break up
      // the reflected sky, while the skin remains dark at the mouth.
      vec3 transmitted=refract(-local(V),localN,.752);
      vec3 exitAt=at+transmitted*(7.318-at.x)/max(.018,transmitted.x);
      float cover=smoothstep(.04,.16,transmitted.x)*
        (1.-smoothstep(.529,.644,abs(exitAt.z+4.817)));
      vec2 board=vec2(exitAt.z+.147,exitAt.y-exitAt.z*.06);
      float figure=texture2D(timber,board*vec2(.677,1.24)).r;
      vec3 through=mix(vec3(.091,.167,.211),vec3(.313,.158,.086)*figure,cover);
      through*=.138+.862*day;
      float curtain=.093+.493*tex.y+.307*fres;
      color=.22*color+through*(1.-curtain)+reflection*curtain+
        vec3(.021,.052,.064)*(.21+.811*day);
    }
    color+=vec3(.743,.861,.812)*foam*(.197+.697*day);
    color+=vec3(.007,.013,.017)*(stone(19.*at.xz+seconds*.45)-.5);
  }
  if(tag==19){
#ifdef COPPER
   color=color*vec3(1.72,1.31,.97)+vec3(.032,.017,.007)*(grain+.33)*day;
#else
   color*=.562;
#endif
  }
  if(tag==11)color*=grounded(at,day);
  if(tag==13&&abs(at.y-(porch?.853:.897))<.002) {
    // Mugs and ceramic foot rings leave a narrow contact darkening,
    // and an interrupted stain where the previous cup had rested.
    vec2 q=at.xz+vec2(porch?3.804:6.183,0.);
    float side=sign(q.y);
    if(!porch)q.y-=2.208*side;
    float d=length(q-vec2(-.346,.094));
    vec2 other=(!porch&&side<0.)?vec2(.251,-.231):vec2(.124,.319);
    float r=length(q-other);
    float contact=exp(-127.*max(.0,d-.071))+exp(-136.*max(.0,r-((!porch&&side<0.)?.067:.044)));
    float ring=abs(length(q+vec2(.147,.153))-.039);
    float film=(1.-smoothstep(.001,.004,ring))*(.119+.432*micro);
    color*=1.-.784*contact-vec3(.404,.739,.96)*film;
  }
  if(tag==13){
    float h=at.y-(porch?.114:.158)-.74;
    if(h>-.001&&h<.082){
      vec2 q=at.xz+vec2(porch?3.804:6.183,0.);
      float side=sign(q.y);
      if(!porch)q.y-=2.208*side;
      vec2 uv=q+vec2(.346,-.094);
      if(!porch&&side<0.&&q.x>0.)uv=q-vec2(.251,-.231);
      float d=length(uv);
      if(h<.028&&d<.092){
        float edge=exp(-137.*max(.0,d-.028));
        float zone=1.-smoothstep(.011,.026,h);
        color*=1.-(.713*edge+.113)*zone;
      }
      if(d<.04&&h>.072&&h<.077&&localN.y>.5){
        float bubble=stone(uv*891.);
        float head=stone(uv*148.+bubble*.12);
        float ring=smoothstep(.018,.036,d+.009*(head-.54));
        float foam=(.53+.35*head+.123*bubble)*ring;
        color=mix(color,vec3(.496,.239,.098)*(.44+.56*day),foam);
        color+=ambientReflection*.121;
      }
    }
  }
  if(tag==14){
    float frit=.5+.5*cos(at.y*216.);
    float edge=smoothstep(1.139,1.342,at.y)*(1.-smoothstep(2.441,2.684,at.y));
    color+=ambientReflection*(.35+.49*fres);
    color+=vec3(.081,.101,.113)*(.67+.33*frit*close)*(1.-edge);
  }
  if(tag==17){
    float canopy=1.-smoothstep(.031,.193,r.y);
    color=.89*ambientReflection+vec3(.081,.124,.143)*(.37+fres)+.307*color;
    color*=1.-.441*canopy;
    float arch=1.-smoothstep(.013,.034,abs(r.y-.299-.247*r.z));
    color+=vec3(.163,.416,.574)*arch;
  }
#ifdef SUMMIT
  if(tag==2&&layoutCode.y<-.5&&abs(at.y-1.22)<.002) {
    vec2 q=abs(at.xz-vec2(-7.816,.601))-vec2(.213,.257);
    float shade=.716*exp(-31.*length(max(vec2(.0),q)));
    float feet=length(abs(q+vec2(.213,.257))-vec2(.173,.204));
    shade=max(shade,.927*exp(-83.*max(.0,feet-.023)));
    float menu=length(at.xz-vec2(-7.652,-.707));
    shade=max(shade,.89*exp(-66.*max(.0,menu-.071)));
    float paper=length(at.xz-vec2(-7.814,-.34));
    shade=max(shade,.711*exp(-127.*max(.0,paper-.033)));
    float terminal=length(max(vec2(.0),abs(at.xz-vec2(-7.631,-.299))-vec2(.062,.055)));
    shade=max(shade,.89*exp(-66.*terminal));
    float blemish=abs(length(at.xz+vec2(7.687,.133))-.041);
    float stain=(1.-smoothstep(.001,.006,blemish))*(.143+.391*micro);
    color*=1.-shade-stain;
  }
  if(tag==7){
    if(tex.y<.5){
      vec2 dial=vec2(fract(tex.x*2.),tex.y*2.)*2.-1.;
      float lens=length(dial);
      float lightLine=abs(.629*dot(r,vec3(0.,.927,.474))+.186*dial.y-.079*dial.x-.071);
      float glint=(1.-smoothstep(.015,.06,lightLine))*(1.-smoothstep(.69,.94,lens));
      color*=1.-.491*smoothstep(.794,.96,lens);
      color+=ambientReflection*(.049+.071*lens)+vec3(.181,.213,.219)*glint;
    }else if(tex.y>.79){
      color=base*base*(.834+.317*day)+.142*ambientReflection;
    }else color+=base*.041;
  }
  if(tag==18){
    vec2 uv=(tex*vec2(1.,8.)-vec2(.005,.01))/vec2(.99,.98);
    vec3 print=texture2D(board,uv).rgb;
    color=(.963+.211*day)*print*print+color*.028+fres*.146;
  }
#endif
  gl_FragColor=vec4(display(color,range,mist,density),1.);
}`
