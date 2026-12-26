import { curve } from '../land/curve'
import { streets } from './streets'
// Small details are resolved in metres on the manufactured part. As the eye
// pulls back, windows and panel joints converge to mean reflectance.
const varyings = `
precision highp float;
varying vec4 coat;
varying vec3 normalWS,normalModel,eye,local;
varying vec4 grade;
varying vec3 finish;
varying float altitude;
varying vec3 profile;
varying vec2 plot;
uniform vec3 sun,mist;
`

export const vertex =
  varyings +
  curve +
  `
attribute vec3 position,normal;
attribute vec4 color,stamp;
attribute vec2 uv2;
uniform vec3 cameraPosition;
uniform mat4 viewProjection;
#include<instancesDeclaration>
void main(){
 #include<instancesVertex>
 vec3 vertex=position;
 // Move each setback toward a point inside the prism. A tower's bridge,
 // roof equipment and supports follow the same taper. No wall can project
 // beyond the surveyed slab, even in a tall, narrow parcel.
 if(stamp.w== -1.){
   float rise=smoothstep(-.67,1.,position.y/PROTOTYPE_RADIUS);
   vec2 lean=vec2(sin(stamp.z*53.1),cos(stamp.z*75.19))*.664*PROTOTYPE_RADIUS;
   vertex.xz=mix(vertex.xz,lean,rise*(.037+.287*fract(stamp.z*23.512)));
 }
 vec4 p=finalWorld*vec4(vertex,1.);
 // Far buildings sink with the ground they stand on.
 vec4 sunk=p;
 sunk.y-=fall(p.xyz);
 gl_Position=viewProjection*sunk;
 eye=cameraPosition-sunk.xyz;
 mat3 f=mat3(finalWorld);
 vec3 span=vec3(length(f[0]),length(f[1]),length(f[2]));
 mat3 cofactors=mat3(cross(f[1],f[2]),cross(f[2],f[0]),cross(f[0],f[1]));
 normalWS=normalize(cofactors*normal);
 normalModel=normal;
 local=vertex*span;
 profile=vec3((vertex.y+PROTOTYPE_RADIUS)*span.y,span.y*2.*PROTOTYPE_RADIUS,-stamp.w);
 coat=color;
 finish=vec3(uv2,stamp.z);
 grade=vec4(stamp.xy+position.xz*stamp.w,span.xz*PROTOTYPE_RADIUS);
 altitude=p.y-world[3].y;
 plot=p.xz-world[3].xz;
}
`
export const fragment =
  varyings +
  streets +
  `
uniform sampler2D contact;
uniform float clockSeconds,visibility;
uniform vec3 signalPaint;
uniform vec2 season;
float sat(float q){return clamp(q,0.,1.);}
float randomAt(vec2 p){
 vec3 a=fract(vec3(p.xyx)*vec3(.11369,.1013,.0973));
 a+=dot(a,a.yzx+19.19);
 return fract((a.x+a.y)*a.z);
}
float band(float phase,float halfSize){
 float w=.5*max(.0001,fwidth(phase));
 float line=1.-smoothstep(halfSize-w,halfSize+w,abs(fract(phase+.5)-.5));
 return mix(line,2.*halfSize,smoothstep(.16,.54,w));
}
float stroke(float d,float w){float px=max(.02,.59*fwidth(d));return 1.-smoothstep(w-px,w+px,abs(d));}
void main(){
 float d=max(.01,length(eye));
 vec3 v=eye/d;
 vec3 n=normalize(normalWS);
 float sky=sat(n.y),noV=sat(dot(n,v)),noL=sat(dot(n,sun));
 float variety=finish.z,rough=finish.x;
 float occlusion=.26+.74*coat.a;
 vec3 base=coat.rgb*mix(.805,1.07,variety);
 vec3 glow=vec3(0.);
 float gloss=.08;
 vec3 m=abs(normalModel);
 vec2 uv=m.y>.74?local.xz:vec2(m.x>m.z?local.z:local.x,local.y);
 float shade=1.;
 int type=int(finish.y+.5);
 float frost=season.x,oxide=season.y;
 float detail=1.-smoothstep(550.,4400.,d);
 float scraps=randomAt(floor(uv*.19+variety*59.));
 float sharp=1.-smoothstep(.56,2.8,max(fwidth(uv.x),fwidth(uv.y)));
 float weathered=(scraps-.5)*.105*sharp;
 if(type==8){
   // An inset guideway and its signal strip follow the real parcel size.
   vec2 edge=grade.zw-abs(local.xz);
   float kerb=min(edge.x,edge.y);
   float along=edge.x<edge.y?local.z:local.x;
   float lane=stroke(kerb-5.1,3.91);
   float paint=max(stroke(kerb-8.45,.20),stroke(kerb-1.84,.21));
   paint+=stroke(kerb-5.,.135)*band(along*.089,.25);
   vec2 slab=uv*.086;
   float seam=max(band(slab.x,.007),band(slab.y,.007));
   float dirt=randomAt(floor(slab)+variety);
   base*=.93-.34*lane-.22*seam+.137*(dirt-.5)*sharp;
   base=mix(base,mix(vec3(.68,.71,.706),vec3(.656,.45,.33),oxide),frost*.51*sky*(1.-.91*lane));
   base=mix(base,vec3(.799,.656,.392),sat(paint)*.93*detail);
   shade=mix(1.,texture2D(contact,grade.xy).r,sky);
   float marker=stroke(kerb-.68,.47)*band(along*.037,.058);
   // Service lanes, crane exclusion hatching and moving lights are
   // embedded in the surveyed top slab. The walls carry only cast seams.
   float platform=stroke(kerb-14.49,4.17);
   float hatch=band((along+kerb)*.337,.082)*platform;
   float tram=stroke(kerb-5.1,1.14)*band((along+clockSeconds*(4.1+variety*4.))*.005,.021);
   float grass=step(.51,dirt)*band(uv.x*.058,.203)*band(uv.y*.024,.41);
   base*=1.-.125*platform*sky+.083*grass*sky;
   base=mix(base,signalPaint,sat(hatch*.803)*sky*sharp);
   glow+=vec3(.41,.648,.92)*tram*sky;

   glow+=vec3(1.28,.731,.275)*marker*sky;
   float drop=profile.y-profile.x;
   if(n.y<.5){
      float bay=band(uv.x/9.71,.038);
      float lamp=band(uv.x/19.42,.013)*stroke(drop-.425,.119);
      float grill=band(uv.x*.491,.414)*band(uv.y*2.811,.14);
      base*=.81-.39*bay-.18*grill;
      base=mix(base,vec3(.79,.655,.369),stroke(drop-.21,.063)*.75);
      float lift=stroke(drop-.81,.631);
      base*=.81+.21*lift+.117*band(uv.y*.716,.23);
      glow+=vec3(1.271,.881,.413)*lamp;

      base=mix(base,vec3(.114,.132,.141),.729*band(uv.x/39.,.108));
      base*=1.-.271*band(uv.y*.587,.051);
   }

#if defined(STREETS) && defined(WEBGL2)
   // The approach lanes descend to a recessed gate in the foundation.
   // Its shoulders and warning chevrons meet the same exact road edges.
   vec4 road=roadAt(plot);
   float span=road.x;
   if(n.y<.5){
     float door=(1.-smoothstep(-.126,.126,span+1.32))*smoothstep(.17,.31,drop);
     float line=stroke(span+1.351,.36);
     base=mix(base,vec3(.029,.047,.059)*(.81+.86*band(uv.x*.37,.294)),door);
     base=mix(base,signalPaint,line*band((uv.x+uv.y)*.79,.23));
     glow=mix(glow,vec3(.863,.487,.129)*stroke(drop-.614,.113),door);
   }else{
     float join=(1.-smoothstep(-.9,.67,span))*(1.-smoothstep(8.94,16.26,kerb));
     base=mix(base,vec3(.241,.239,.217),join);
     base+=join*stroke(span+.794,.157)*vec3(.516,.34,.119);
   }
#endif
 }else if(type==6){
   float t=fract(clockSeconds*.76+variety*2.3);
   float flash=exp(-48.*t)+exp(-117.*abs(t-.156));
   glow=base*(1.09+flash*3.24);
 }else if(type==7){
   glow=base*1.52;
 }else{
   vec3 pigment=mix(vec3(.713,.775,.749),vec3(.904,.811,.642),fract(variety*22.71));
   pigment=mix(pigment,vec3(.58,.713,.811),frost);
   pigment=mix(pigment,vec3(.731,.388,.249),oxide);
   float identity=fract(variety*191.313);
   if(type==5){
     vec3 accent=mix(signalPaint,pigment,smoothstep(.43,.72,identity));
     if(identity<.162)accent=vec3(.26,.334,.386);
     base=accent*mix(.88,1.08,variety);
   }else if(type==0||type==2)base=mix(base,pigment,.327*identity);

   if(sky<.72){
     vec2 bay=vec2(uv.x,profile.x)/vec2(2.34+2.77*fract(variety*31.513),3.14+1.167*identity);

     float lintel=band(bay.y,.164);
     float pier=band(bay.x,.059);
     if(type==9){
        // Multi-storey podium or a small loading dock, according to
        // surveyed height. A projecting lintel shades recessed bays.
        vec2 entrance=vec2(uv.x/(6.31+variety*3.56),(profile.x-.77)/4.31);
        float opening=(1.-band(entrance.x,.073))*(1.-band(entrance.y,.112));
        float door=1.-smoothstep(4.68,5.11,profile.x);
        float shadeBay=randomAt(floor(entrance)+variety);
        vec3 shutter=mix(vec3(.117,.143,.154),pigment*.63,shadeBay);
        shutter*=1.-.274*band(profile.x*1.37,.159);
        base=mix(base,shutter,opening);
        base*=.62+.19*door+.16*step(.391,shadeBay);
        gloss=.41;
        glow=vec3(1.,.774,.43)*(.287+.36*variety)*opening*band(entrance.y-.74,.076);
        base=mix(base,signalPaint,band(entrance.x,.013)*door*band((uv.x+uv.y)*1.2,.239)*detail);
     }else if(type==1||type==2){
       float occupied=smoothstep(.83,.951,randomAt(floor(bay+.5)+variety*37.));
       float window=(1.-lintel)*(1.-pier);
       if(type==2)window*=.76*band(bay.y+.49,.127);
       float stack=randomAt(floor(vec2(bay.x*.273,bay.y*.23)));
       vec3 tint=mix(vec3(.109,.169,.199),vec3(.268,.311,.313),.117+.696*identity)*(.758+.289*stack);
       float blind=band(bay.x,.219)*band(bay.y,.332)*step(.548,stack);
       tint=mix(tint,vec3(.343,.379,.384),.232*blind);
       if(type==1)base=mix(base,pigment,.366*smoothstep(.681,.825,stack));

       if(type==1)base*=.665;
       base=mix(base,tint,window);
       float ribbon=band(bay.y*.143,.068);
       base=mix(base,vec3(.392,.436,.452),.369*ribbon);
       gloss+=.65*window;
       rough=mix(rough,.178,window);
       glow+=mix(vec3(.923,.543,.246),vec3(.558,.838,1.),frost*.67)*window*
          mix(.037,occupied,sharp)*(.34+.451*variety);
     }else if(type==3){
       base*=.77+.236*band(uv.y*1.71,.194)-.287*band(uv.x*.14,.058);
     }
   }else if(type==4){
     vec2 cell=uv*vec2(.43,.23);
     float bars=max(band(cell.x,.023),band(cell.y,.013));
     base=mix(base,vec3(.67,.7,.734),bars*.85);
     gloss=.61;
   }else{
     vec2 sheet=uv/vec2(3.84,9.67);
     float channels=max(band(sheet.y,.008),band(sheet.x,.014));
     float plenum=band(sheet.y*.194,.144)*band(sheet.x*.47,.294);
     base*=.97-.243*channels+.071*band(sheet.x+.027,.013);
     float intake=band(uv.x*1.611,.094);
     base*=1.-plenum*(.13+.32*intake);
     base=mix(base,pigment,channels*.44);

     base=mix(base,vec3(.84,.87,.909),frost*.48*sky);
   }
   base*=1.-oxide*(.147+.167*sky)*vec3(.21,.68,1.);
 }
 base*=1.+weathered;
 vec3 reflection=reflect(-v,n);
 vec3 reflected=mix(mist*vec3(.197,.221,.245),mist,smoothstep(-.036,.057,reflection.y));
 reflected*=1.-.53*smoothstep(.08,.82,reflection.y);
 vec3 key=mix(vec3(1.35,.789,.427),vec3(1.02,.968,.892),smoothstep(.14,.64,sun.y));
 vec3 ambient=vec3(.429,.494,.597)*(.79+.28*n.y)+vec3(.097,.071,.043)*(1.-sky);
 vec3 halfDir=normalize(sun+v);
 float fresnel=.11+.72*pow(1.-noV,4.);
 float spec=pow(sat(dot(n,halfDir)),mix(212.,10.,rough*rough))*noL;
 vec3 lit=base*(ambient+key*(.765*noL*shade))*occlusion;
 lit+=(fresnel+.21)*gloss*reflected*occlusion+key*spec*(1.18-rough)*shade*.93;
 lit+=glow;
 // Shared units with the heightfield's aerial perspective. Retain a dark
 // near silhouette against a sunward slope, then recede into the same mist.
 float km=d*.001;
 float air=exp(-max(.0,altitude+.5*eye.y)*.00074);
 float path=km*(.039+.077*air+visibility)*(.67+.41*smoothstep(.6,7.85,km));
 float depth=1.-exp(-path)*(1.-smoothstep(11000.,20000.,d));
 float forward=pow(sat(dot(-v,sun)),7.);
 vec3 scatter=mix(mist*vec3(.624,.751,.889),mist,smoothstep(.21,.86,depth));
 scatter+=vec3(.21,.128,.051)*forward*(1.-smoothstep(.59,1.,depth));
 gl_FragColor=vec4(mix(lit,scatter,depth),1.);
}
`
