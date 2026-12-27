import { detailMask } from '../view/detail'
import { curve } from '../land/curve'
import { railFinish } from './railworks/finish'
import { freightFinish } from './materials/freight.ts'
import { streets } from './streets'
import { envelope, equipment, ground, riserFinish, weather } from './finishes'
import { returnsFinish, socketFinish } from './materials/returns.ts'
import { fittings } from './materials/fittings.ts'
import { light } from './materials/light.ts'
import { concourse } from './materials/concourse.ts'
import { glass } from './materials/glass.ts'
import { interiors } from './materials/interiors.ts'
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
varying vec2 plot,panelUV;
varying vec3 cameraLocal;
varying float piece,allocation;
varying vec2 detailRange;
uniform vec3 sun,mist;
`

export const vertex =
  varyings +
  curve +
  `
attribute vec3 position,normal;
attribute vec4 color,stamp;
attribute vec2 uv,uv2;
uniform vec3 cameraPosition;
uniform mat4 viewProjection,projection;
#include<instancesDeclaration>
void main(){
 #include<instancesVertex>
 vec3 vertex=position;
 float remote=step(1.5,stamp.z);
 float seed=stamp.z-2.*remote;
 mat3 f=mat3(finalWorld);
 // Preserve the millimetres between a pressure rail and its etched plate
 // even eight kilometres from the chart origin. Subtract translations
 // before adding the small part, then rotate the camera-relative vector.
 vec3 offset=f*vertex;
 eye=(cameraPosition-finalWorld[3].xyz)-offset;
 // Far buildings sink with the ground they stand on.
 eye.y+=fall(finalWorld[3].xyz+offset);
 gl_Position=viewProjection*vec4(-eye,0.)+projection[3];
 vec3 span=vec3(length(f[0]),length(f[1]),length(f[2]));
 mat3 cofactors=mat3(cross(f[1],f[2]),cross(f[2],f[0]),cross(f[0],f[1]));
 normalWS=normalize(cofactors*normal);
 normalModel=normalize(normal/max(span,vec3(.00001)));
 cameraLocal=(eye*f)/max(span,vec3(.00001));
 panelUV=uv;
 piece=-stamp.w;
 allocation=fract(dot(floor(finalWorld[3].xz-world[3].xz),vec2(.10717,.038871)));
 local=vertex*span;
 profile=vec3((vertex.y+PROTOTYPE_RADIUS)*span.y,span.y*2.*PROTOTYPE_RADIUS,remote);
 coat=color;
 finish=vec3(uv2,seed);
 vec2 bits=floor(stamp.xy);
 detailRange=vec2(bits.x/256.,1.-bits.y/256.);
 grade=vec4(stamp.xy-bits+position.xz*stamp.w,span.xz*PROTOTYPE_RADIUS);
 vec3 site=(finalWorld[3].xyz-world[3].xyz)+offset;
 altitude=site.y;
 plot=site.xz;
}
`
export const fragment =
  varyings +
  detailMask +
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
${weather}

${light}
${interiors}
${concourse}
${glass}
void main(){
 if(detailRange.x>0.||detailRange.y<1.){
   float threshold=detailThreshold(gl_FragCoord.xy);
   if(threshold<detailRange.x||threshold>=detailRange.y)discard;
 }
 float d=max(.01,length(eye));
 vec3 v=eye/d;
 vec3 n=normalize(normalWS);
 float sky=sat(n.y);
 float variety=finish.z,rough=finish.x;
 float occlusion=.39+.61*coat.a;
 vec3 base=coat.rgb*mix(.88,1.06,variety);
 vec3 glow=vec3(0.);
 float gloss=.102;
 vec3 m=abs(normalModel);
 vec2 uv=m.y>.74?local.xz:vec2(m.x>m.z?local.z:local.x,local.y);
 bool transfer=abs(piece-18.)<.1,publicEntry=transfer||abs(piece-17.)<.1;
 bool inverter=abs(piece-15.)<.1,transformer=abs(piece-16.)<.1;
 bool freight=abs(piece-14.)<.1;
 bool panel=abs(piece-4.)<.1,gate=abs(piece-5.)<.1||abs(piece-9.)<.1||freight;
 bool riser=abs(piece-10.)<.1,suspended=abs(piece-13.)<.1;
 bool vehicle=abs(piece-6.)<.1,stand=abs(piece-7.)<.1||abs(piece-8.)<.1;
 int type=int(finish.y+.5);
 vec2 dx=dFdx(uv),dy=dFdy(uv);
 float aa=max(.00024,.56*max(length(dx),length(dy)));
 float closeDetail=1.-smoothstep(.035,.174,aa);
 vec2 texturePoint=uv+vec2(2.91,5.77)*variety;
 // A roll of coating material should not repeat across a whole tower.
 // At survey scale use a nonperiodic exposure field under the roof. The
 // measured relief and coarse breakup dissolve at their own pixel sizes.
 vec2 drainage=uv*vec2(.56,.031)+variety*37.;
 float cascade=grain(drainage);
 float stain=grain(texturePoint*vec2(.078,.137)+cascade*.39);
 vec4 weatherField=vec4(.5,.5,.307+.386*cascade,.378+.244*stain);
 vec2 deviation=vec2(stain-.5,cascade-.5);
 float resolved=1.-smoothstep(.004,.047,aa);
 vec4 wearMap=mix(weatherField,texture2D(alloy,(texturePoint+.34*deviation)/4.33),resolved);
 vec4 fineMap=mix(vec4(.5),texture2D(alloy,(texturePoint+.067*deviation)/.573),
                  1.-smoothstep(.002,.016,aa));
 float mineral=wearMap.a-.5;
 float stream=wearMap.b-.5;
 float grit=fineMap.a-.5;
 float rise=type==11||type==14?.22:type==22?.047:.072;
 vec2 relief=rise*(fineMap.rg-.5+.69*(wearMap.rg-.5));
 // Cotangent frame in world space. The UV derivatives follow each face,
 // including the reversals across curved conduits and mirrored doors.
 vec3 side=cross(-dFdy(eye),n),up=cross(n,-dFdx(eye));
 vec3 T=side*dx.x+up*dy.x,B=side*dx.y+up*dy.y;
 float invLength=inversesqrt(max(.00000000001,max(dot(T,T),dot(B,B))));
 T*=invLength;B*=invLength;
 vec2 settlement=vec2(1.);
#if defined(STREETS) && defined(WEBGL2)
 settlement=settlementVisibility(vec3(plot.x,altitude,plot.y),sun,normalWS);
#endif
 float shade=1.;
 float frost=season.x,oxide=season.y,remote=profile.z;
 float detail=1.-smoothstep(550.,4400.,d);
 float sharp=1.-smoothstep(.56,2.8,max(fwidth(uv.x),fwidth(uv.y)));
 float glassArea=0.;
 vec3 optics=vec3(0.);
 bool built=type==20;
 bool facade=type==1||type==13||type==2;
 if((built||facade)&&abs(n.y)<.74&&!vehicle){
   // The near bay's positive X follows the horizontal tangent, including
   // on the far and return walls where the planar projection reverses.
   float across=dot(local,normalize(cross(normalModel,vec3(0.,1.,0.))));
   vec2 floorGrid=vec2(across,profile.x-.42)/vec2(3.2,3.6);
   bool lobby=(gate||publicEntry)&&normalModel.z<-.75;
   vec2 p=(fract(floorGrid)-.5)*vec2(3.2,3.6)-vec2(0.,.11);
   vec2 ext=vec2(1.269,1.15);
   float seed=fract((floor(floorGrid.x)+151.)*.071521+(floor(floorGrid.y)+151.)*.6131+variety);
   if(built||lobby){
     p=built?local.xy-vec2(0.,.11):vec2(local.x-3.98,profile.x-1.59);
     if(lobby)ext=vec2(1.404,1.384);
     if(publicEntry){
       bool doorway=abs(local.x)<1.961;
       p=vec2(local.x,profile.x)-(doorway?vec2(0.,1.604):vec2(sign(local.x)*4.621,1.911));
       ext=doorway?vec2(1.581,1.36):vec2(2.436,1.671);
     }
     seed=variety;
     glassArea=1.;
   }else{
     float mullion=thin(p.x,.036,aa);
     float frame=rect(p,ext,aa)*(1.-mullion);
     float face=rect(p,ext+vec2(.073,.091),aa);
     float line=thin(p.y-.651,.026,aa);
     glassArea=frame*(1.-line);
     glassArea=mix(glassArea,.492,smoothstep(.55,1.51,aa));
     base=mix(base,vec3(.364,.416,.453),type==2?.26:.78);
     base*=.88-.361*face+.34*line+.31*mullion;
     base*=1.-.246*seam(profile.x-.42,3.6,.083,aa);
     rough=.321;gloss=.365;
   }
   if(glassArea>.001)
     optics=pressureGlass(p,ext,v,n,fineMap,wearMap,seed,d,aa,settlement.x,settlement.y,lobby,built,publicEntry,transfer);
 }else if(vehicle&&facade){
   base=vec3(.042,.069,.083);
   rough=.121;gloss=.669;
 ${freightFinish}
 ${railFinish}
 }else if(type==18){
   // The terrain shader shares this paint with standalone inspections.
   float pixel=length(fwidth(local));
   if(apronDistance(local.xz,grade.z)>0.)discard;
   vec2 gravel=vec2(dust(local.xz,pixel),.5);
   base=districtPad(base,local.xz,grade.z,signalPaint,gravel,max(.00051,pixel),glow);
   rough=.63;
 ${equipment}
 }else if(type==8){
   ${ground}
 }else if(type==6){
   float t=fract(clockSeconds*.76+variety*2.3);
   float flash=exp(-48.*t)+exp(-117.*abs(t-.156));
   glow=base*(1.09+flash*3.24);
 }else if(type==7){
   glow=base*(1.18-.37*smoothstep(.04,.47,sun.y));
 }else{
   if(type==5)base=signalPaint*mix(.88,1.08,variety);
   ${envelope}
 }

 // Stencil the whole closure, including its exposed roller lips.
 if(gate&&abs(local.x+1.67)<2.287&&normalModel.z<-.61&&local.z>-.98){
   vec2 q=vec2(local.x+1.67,profile.x);
   float stencil=ink(floor(allocation*3.99),(q-vec2(-1.11,2.498))/vec2(1.921,.877),aa);
   base=mix(base,vec3(.889,.894,.836),stencil*(.878-.155*grit));
 }
 if(riser){
   ${riserFinish}
 }
 ${returnsFinish}
 ${socketFinish}

 vec3 lightFill=vec3(0.);
 vec3 localN=normalize(normalModel);
 vec3 localV=cameraLocal/d;
 ${fittings}
 if(abs(piece-19.)<.1){
   vec2 xy=vec2(local.x,profile.x);
   if(localN.z>.94&&type>=26&&type<=28){
     vec2 size=type==26?vec2(.732,.231):type==27?vec2(.345,.162):vec2(.404,.281);
     vec2 at=type==26?vec2(-.274,1.222):type==27?vec2(-1.079,.601):vec2(-1.083,1.072);
     float text=ink(type==26?28.:type==27?5.:29.,(xy-at)*vec2(-1.,1.)/size,aa/size.y);
     if(type==28){
       base=vec3(.014,.028,.031);
       glow=vec3(.354,1.21,1.016)*(.063+.97*text);
       gloss=.37;
     }else{
       base=mix(base,vec3(.023,.028,.027),text);
       rough=.473;
     }
   }
   vec3 dv=vec3(local.x+.641,profile.x-1.477,local.z-.641);
   dv.x-=clamp(dv.x,-.423,.423);
   float lamp=.213/(.432+dot(dv,dv)*4.102);
   base+=vec3(1.,.757,.513)*lamp*max(.0,localN.z)*smoothstep(.46,.612,local.z);
   occlusion*=.64+.36*smoothstep(.15,.42,profile.x);
 }
 // Rain trickles down vertical joints. Settling mineral and snow favour
 // upward-facing surfaces, sheltered corners, and the road splash zone.
 float upright=smoothstep(.24,.96,1.-abs(n.y));
 float run=smoothstep(.112,.481,stream+.22*grit)*upright;
 float roughLamina=smoothstep(.37,.82,.47+.67*mineral+.38*grit);
 float lower=panel||(piece>=9.5&&!freight)?0.:1.-smoothstep(.058,.72+wearMap.a*.871,profile.x);
 float bank=sky*smoothstep(.31,.831,.44+mineral+.34*grit);
 float crust=sat((bank+.39*lower+.116*run)*(.92*frost+.62*oxide+.097));
 if(type==16||type==18||vehicle||stand||type==8)crust*=.26;
 if(publicEntry&&profile.x<4.1){
   // Snow and dust blow under a canopy at the open edge. Frequent
   // footsteps keep the centre of the rubber threshold mostly clear.
   float reach=1.-smoothstep(-3.21,-.44,local.z-.713*stream);
   float path=thin(local.x,1.43,.52);
   crust*=(.14+.86*reach)*(1.-.77*path);
 }
 float age=(type==11?.307:.238)*mineral+.183*grit-.139*run;
 if(type==25||type==24)age*=.42;
 base*=1.+age;
 vec3 powder=mix(vec3(.61,.372,.211),vec3(.816,.903,.956),frost);
 base=mix(base,powder*(.88+.18*roughLamina),crust);
 rough=clamp(rough+.11*mineral+.14*grit+.12*run+.32*crust,.102,.954);
 gloss*=1.-.74*crust;
 if(vehicle&&facade)relief*=.08;
 if(aa<.0048&&glassArea<.001&&(type==0||type==12||type==19||type==21||type==22||type==24)){
   // Resolves the brushed stock and compressed seals at arm's length.
   // Mild anisotropy follows the stock axis. Both noise and scratch
   // depth vanish at the same pixel footprint to keep distant edges calm.
   vec2 cut=vec2(.901*uv.x+.433*uv.y,.901*uv.y-.433*uv.x);
   vec2 brush=type==21?uv*vec2(3.43,14.57):cut*vec2(8.7,10.29);
   vec4 polish=texture2D(alloy,brush+deviation*.272+vec2(.093,.031)*fineMap.ab+variety);
   float fade=1.-smoothstep(.00066,.0048,aa);
   float reliefGain=type==22?.14:type==24?.031:.081;
   float nick=smoothstep(.27,.462,.61*(.5-polish.a)+.52*abs(polish.g-.5));
   float burnish=.147*(polish.a-.5)+.131*(polish.b-.5);
   base*=1.+fade*(burnish-.196*nick);
   rough=clamp(rough+fade*(burnish+.133*nick),.104,.95);
   relief+=(polish.rg-.5)*reliefGain*fade;
 }
 vec3 N=normalize(n+rolledEdge+(T*relief.x+B*relief.y)*closeDetail);
 float nv=sat(dot(N,v)),nl=sat(dot(N,sun));
 shade*=settlement.x;
 occlusion*=settlement.y;
 vec3 key=sunlight();
 float day=smoothstep(-.216,.28,sun.y);
 vec3 ambient=vec3(.208,.276,.368)*(.82+.39*N.y)+groundColor()*(.241-.19*N.y);
 ambient*=.14+.86*day;
 vec3 irradiance=ambient*occlusion+key*nl*shade+lightFill;
 vec3 albedo=sq(max(base,vec3(0.)));
 vec3 lit=albedo*irradiance;
 if(glassArea<.999){
   vec3 R=reflect(-v,N);
   float smoothness=1.-rough;
   vec3 environment=reflectionField(R,rough,d);
   vec3 f0=mix(vec3(.031),mix(vec3(.168),albedo,.47),gloss);
   if(type==25){
     bool cab=vehicle&&abs(local.x)<1.10;
     f0=cab?vec3(.176,.235,.301):vec3(.66,.691,.717);
     environment+=vec3(.068,.119,.184)*smoothstep(-.2,.81,R.y)*day;
     if(cab&&d<65.){
       float clarity=1.-smoothstep(29.,65.,d);
       lit+=truckCab(local,-localV,v,aa,d)*clarity;
     }
   }
   if(riser&&local.z<-.169){
     vec3 localRay=reflect(-localV,localN);
     float rail=abs(abs(localRay.x)-.887);
     // The facing rail returns long, narrow skylight highlights instead
     // of a uniform silver fill on the insulated and bare pipe sections.
     float streak=1.-smoothstep(.019,.083,rail);
     float edge=1.-smoothstep(.063,.533,rail);
     environment+=vec3(.31,.386,.413)*(.74*streak+.18*edge)*day;
   }
   vec3 F=f0+(max(vec3(smoothness),f0)-f0)*fifth(1.-nv);
   vec3 bounce=environment*occlusion*(1.-.68*rough);
   float peak=highlight(N,v,nl,nv,rough);
   vec3 specular=key*shade*min(12.,.69*peak);
   lit=lit*(1.-F)+F*(bounce+specular+lightFill*.48);
 }
 lit=mix(lit,optics,glassArea);
 // Soft shoulder keeps bright snow, glass glints and weathered aluminium
 // apart in daylight. The standalone lamp geometry remains bloom eligible.
 lit=sqrt(max(lit,vec3(0.)));
 vec3 high=max(lit-vec3(.73),vec3(0.));
 lit+=high/(1.+high*3.23)-high;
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
