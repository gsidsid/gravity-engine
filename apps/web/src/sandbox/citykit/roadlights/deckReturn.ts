// The traffic pass shares a single reflection ray with the city. Resolve
// highway hardware outside the camera frustum in chart metres. Sections
// are collected on the host in railSurvey. Everything visible on screen
// still uses the actual rendered surface, including cars in adjacent lanes.
export const deckMirror = String.raw`
uniform float railCount;
uniform vec4 railRow[24];

// Coverage of a long, narrow painted strip over a finite footprint.
float railStrip(float at,float halfWidth,float radiusM){
  float left=max(-halfWidth,at-radiusM);
  float right=min(halfWidth,at+radiusM);
  return clamp((right-left)/max(2.*radiusM,.0001),0.,1.);
}

// Keep the nearest physical surface. A deck under a flyover must not
// catch a reflection from a vehicle on the lower road or project its
// rail through a nearer wall. Allow the true sky through the gaps.
vec4 deckImage(vec3 point,vec3 ray,float rough,float limit){
  if(railCount<.5||limit<.085)return vec4(0.);
  float nearest=min(limit,49.);
  int part=0;
  vec3 axis=vec3(0.,1.,0.);
  float x=0.,y=0.,z=0.,cover=1.;
  vec2 roadSlope=vec2(0.);
  bool receiver=false;
  for(int j=0;j<8;j++){
    if(float(j)>=railCount)break;
    vec4 a=railRow[3*j],b=railRow[3*j+1],gear=railRow[3*j+2];
    vec3 relative=point-a.xyz;
    if(relative.y<.012||relative.y>4.65||a.w<.1)continue;
    vec2 stepM=b.xz-a.xz;
    float span=length(stepM);
    if(span<.01)continue;
    vec2 T=stepM/span,W=vec2(-T.y,T.x);
    float scale=12.38/a.w;
    float s=dot(T,relative.xz),lateral=dot(W,relative.xz)*scale;
    if(s< -nearest-2.||s>span+nearest+2.)continue;
    if(s>=-.6&&s<=span+.6&&abs(lateral)<12.97)receiver=true;
    float along=dot(ray.xz,T),side=dot(ray.xz,W)*scale;

    if(ray.y<-.006){
      float d=-relative.y/ray.y;
      float u=s+d*along,v=abs(lateral+d*side);
      if(d>.085&&d<nearest&&u>=0.&&u<=span&&v<12.39){
        part=1;nearest=d;x=u+b.w;z=v;cover=1.;axis=vec3(0.,1.,0.);
        roadSlope=vec2(along,side)/max(.064,-ray.y);
      }
    }

    // The median and the outboard guard are indefinite only within
    // this particular chord. An access lane deletes its own guard.
    float hand=side<0.?-1.:1.;
    if(abs(side)>.001){
      bool median=lateral*hand<-.22;
      float post=median?-.277:12.5;
      float d=(hand*post-lateral)/side;
      float u=s+d*along;
      if(d>.085&&d<nearest&&u>=-.018&&u<=span+.018&&(median||gear.x!=hand)){
        float h=relative.y+ray.y*d;
        float pitch=.008+.39*d*rough*rough;
        float w=railStrip(h-.525,.525,pitch);
        float m=u+b.w;
        if(!median){
          float shoe=railStrip(h-.162,.162,pitch);
          float beam=blockField.z>.8
            ?railStrip(h-.5475,.1125,pitch)+railStrip(h-.8795,.1125,pitch)
            :railStrip(h-.658,.225,pitch);
          float tab=railStrip(h-1.252,.088,pitch);
          float strut=railStrip(mod(m+2.,4.)-2.,.11,pitch);
          w=max(min(1.,shoe+beam+tab),strut*railStrip(h-.712,.544,pitch));
        }
        if(w>.025){
          part=median?2:3;nearest=d;x=m;y=h;cover=w;
          axis=vec3(-hand*W.x,0.,-hand*W.y);
        }
      }
    }
    if(gear.y<0.)continue;
    // A single mast grows out of the centre barrier. Keep the six
    // actual downlights separate, even when the post is behind the eye.
    float head=gear.w<0.?6.702:16.371;
    if(abs(side)>.001){
      float d=(-hand*.219-lateral)/side;
      float h=relative.y+d*ray.y,offset=s+along*d-gear.y;
      float halfSpan=h<1.53?1.217:h<2.84?.98:.458;
      if(d>.085&&d<nearest&&h>=1.039&&h<head+.61&&abs(offset)<halfSpan){
        part=4;nearest=d;x=offset;y=h;cover=1.;
        axis=vec3(-hand*W.x,0.,-hand*W.y);
      }
    }
    if(ray.y>.048){
      float d=(head-relative.y)/ray.y;
      float u=s+along*d-gear.y;
      float v=(lateral+side*d)/max(abs(gear.w)*scale,.05);
      if(d>.085&&d<nearest&&abs(u)<2.08&&abs(v)<11.74){
        int lamp=abs(v)<4.3?0:abs(v)<8.06?1:2;
        float bank=lamp==0?2.48:lamp==1?6.135:9.987;
        bool dry=blockField.z>.8,frozen=blockField.z<.2;
        float centre=(dry?.235:frozen?.133:.181)*sign(v)*(lamp==1?-1.:1.);
        float halfSpan=.381*((dry?2.568:frozen?2.322:2.484)+(lamp==2?.619:0.));
        float width=.362*(lamp==0?1.393:lamp==1?1.69:2.02);
        float footprint=.013+.42*d*rough*rough;
        float glass=railStrip(u-centre,halfSpan,footprint)*railStrip(abs(v)-bank,width,footprint);
        float spine=railStrip(u,.221,footprint);
        if(glass>.01||spine>.01){
          part=5;nearest=d;z=glass;cover=max(glass,spine);axis=vec3(0.,-1.,0.);
        }
      }
    }
  }
  if(!receiver||part==0)return vec4(0.);
  float blur=.009+.44*rough*rough*nearest;
  vec3 N=axis*mat3(blockFrame);
  vec3 enamel=mix(vec3(.19,.237,.257),vec3(.281,.134,.062),blockField.z);
  vec3 alloy=vec3(.277,.321,.347);
  vec3 base=vec3(.036,.045,.052);
  vec3 emit=vec3(0.);
  float glint=.032;
  if(part==1){
    // Project the angular width of the coat onto the road plane.
    // Even a polished clearcoat has a wide lobe below the sill: the
    // grazing projection of the base scatters light from either side
    // of the line. Use the area at both scales, not a binary road ray.
    vec2 stretch=sqrt(1.+roadSlope*roadSlope);
    vec2 radius=min(vec2(3.87,1.78),(.034+blur)*stretch);
    vec2 skirt=min(vec2(4.94,2.88),(.095+1.88*blur)*stretch);
    float offset=min(abs(z-4.30),abs(z-8.06));
    float phase=mod(x,12.)-6.;
    float sharp=railStrip(offset,.074,radius.y)*railStrip(phase,1.82,radius.x);
    float soft=railStrip(offset,.074,skirt.y)*railStrip(phase,1.82,skirt.x);
    float dash=.27*sharp+.73*soft;
    float stripe=dash+mix(railStrip(z-11.84,.091,skirt.y),railStrip(z-11.84,.091,radius.y),.33);
    float ochre=railStrip(z-.68,.083,skirt.y);
    base=mix(base,vec3(.572,.587,.539),stripe);
    base=mix(base,vec3(.68,.36,.065),ochre);
  }else if(part==2||part==3){
    float cap=part==2?railStrip(y-.998,.052,blur):railStrip(y-1.25,.086,blur);
    float silver=part==2?railStrip(y-.421,.077,blur):railStrip(y-.63,.143,blur);
    float detail=railStrip(mod(x,4.)-2.,.088,blur);
    base=mix(base,enamel,railStrip(y-.33,.31,blur)*.72);
    base=mix(base,alloy,clamp(silver*.7+cap,0.,1.))*(1.-.38*detail);
    glint=.046+.21*cap+.088*silver;
  }else if(part==4){
    float hatch=railStrip(y-2.17,.578,blur)*railStrip(x,.79,blur);
    base=mix(enamel*.48,alloy,hatch);
    glint=.094;
  }else{
    base=mix(base,vec3(.62,.648,.621),z);
    vec3 lamp=mix(vec3(.69,.86,1.),vec3(1.,.65,.371),blockField.z);
    emit=lamp*urbanNight.x*z*7.8;
  }
  vec3 skyFill=skyGain*skyward(normalize(N+vec3(0.,.41,0.)),skyMips-1.);
  vec3 light=base*(max(0.,dot(N,sunward))*sunLight*.3183+skyFill*(part==1?.71:.44));
  light+=glint*skyward(reflect(ray*mat3(blockFrame),N),skyMips*.67)+emit;
  return vec4(light,cover*(1.-smoothstep(29.,49.,nearest)));
}
`
