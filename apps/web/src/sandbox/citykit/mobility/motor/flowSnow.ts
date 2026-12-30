// PortMetal still has each vehicle's metre frame. By the wet-surface
// pass only the site position and normal remain, so do the turbulent
// erosion here, before the driver's position and heading can affect it.
export const flowSnow=String.raw`
#ifdef MOTOR_AIR
float roadTrap(vec3 p, vec3 n, float px, float code, float speed){
  if(n.y<.23||p.y<.39)return 0.;
  float loadUp=smoothstep(.23,.87,n.y);
  float rush=smoothstep(1.5,27.,max(speed,0.));
  // Filter out the whole body before it is a handful of pixels wide.
  float sharp=1.-smoothstep(.063,.26,px);
  float average=loadUp*mix(.065,.016,rush);
  if(sharp<=0.)return average;
  int job=int(floor(code/64.));
  float unit=mod(mod(code,64.),21.);
  bool estate=job==4,light=job==0||estate;
  bool rigid=job==2||job==5||job==7;
  float roof=light?smoothstep(1.07,1.44,p.y):smoothstep(1.42,1.92,p.y);
  float bank=light?mix(.68,.603,roof):rigid?1.11:job==6?.88:.947;
  float heel=estate?1.385:job==0?1.19:job==6?1.01:job==1?1.85:rigid?2.78:2.39;
  vec2 seed=vec2(unit*3.154+float(job)*11.53,unit*9.657-9.2);
  vec2 at=p.xz+seed;
  // Fresh snow lodged along the scuttle and the leeward channel of
  // the roof rail. The wind spreads around the nose then separates.
  float coarse=lumenPick(at*vec2(3.53,1.94)+p.y*1.1);
  float x=abs(p.x),jitter=coarse-.5;
  float seal=abs(p.z-heel-.028-.05*jitter);
  float cowl=(1.-roof)*(1.-smoothstep(.017,.158,seal))*(1.-smoothstep(bank,bank+.18,x));
  float hem=1.-smoothstep(.009,.093,abs(x-bank-.037*jitter));
  float back=smoothstep(.42,1.73,-p.z);
  float lee=smoothstep(.14,.64,-n.z);
  float ledge=clamp(.98*cowl+hem*mix(.62,.93,roof)+.38*back+.33*lee,0.,1.);
  float air=smoothstep(.0,.58,n.z)+.22*(1.-roof)*smoothstep(heel+.04,heel+.84,p.z);
  float detail=1.-smoothstep(.014,.092,px);
  float curl=.5,flake=.5;
  if(detail>0.){
    float fan=p.x*(1.+clamp(p.z,-2.,2.)*.083)+.057*jitter;
    curl=mix(.5,lumenPick(vec2(fan*25.,p.z*4.1)+seed),detail);
    float grain=1.-smoothstep(.003,.018,px);
    if(grain>0.)flake=mix(.5,lumenPick(vec2(fan*91.,p.z*38.)-seed),grain);
  }
  // A cleared machine does not accumulate a pristine cap at every red
  // light. Preserve the eroded channels, extend them with rising speed.
  float fetch=.44*coarse+.39*curl+.17*flake;
  float dust=smoothstep(.354,.673,fetch+.176*ledge-.189*rush-.096*air);
  float crust=smoothstep(.29,.715,fetch+.093*ledge-.09*rush);
  float remain=mix(.011,.0018,rush)+mix(.101,.042,rush)*dust;
  remain+=ledge*(.017+crust*mix(.366,.295,rush));
  float windward=1.-.86*clamp(air,0.,1.);
  return mix(average,loadUp*windward*remain,sharp);
}

// All road opaque faces use unit directional exposure. While weather
// is active, reserve bytes 1..80 in this one raw field on that frame.
// A square-root transfer keeps the wispy end of the coating smooth.
// Dealer floors, stations, signal lenses and heated glass keep their codes.
float roadLoad(float coverage){
  return (1.+floor(79.*sqrt(clamp(coverage/.56,0.,1.))+.5))/255.;
}
#endif
`

export const writeRoadLoad=String.raw`
    #if defined(MOTOR_AIR) && defined(PORT_FACE) && defined(DIFFUSE)
      if(motorWeather>.5&&kindOut==1.&&sunlit==1.&&motorLights.y<0.&&motorLights.x<2.5){
        float retained=0.;
        bool groundGear=vDiffuseUV.y< -23.5&&vDiffuseUV.y> -43.;
        if(motorWeather>1.5&&!groundGear&&stock!=70&&stock!=71)
          retained=roadTrap(lumenP,n,.5*(length(dpx)+length(dpy)),
            -floor(motorLights.y*.5+.25)-1.,roadSpeed);
        sunlit=roadLoad(retained);
      }
    #endif
`

// The reserved bytes fit below all other opaque restless exposure values.
// Restore the exact original light channel before any shelter or dry exit.
export const readRoadLoad=(frame:number)=>String.raw`
  float roadLoad=-1.;
  if(code==${frame*8+1}&&meta.g>.001&&meta.g<.316){
    float fraction=(meta.g*255.-1.)/79.;
    roadLoad=.56*fraction*fraction;
    meta.g=1.;
    outMeta.g=1.;
  }
`

// Rain on an active vehicle is a shallow, continuous film. Site-space
// ripples and puddles would otherwise slide across a bonnet as it moved.
export const roadWater=String.raw`
  if(roadLoad>=0.){
    float film=smoothstep(.01,.79,wetness)*reach;
    if(washed)film=max(film,1.-smoothstep(0.,1.4*tide.y,above));
    float varnish=1.-smoothstep(.49,.89,rough);
    albedo*=1.-film*mix(.21,.135,varnish)*(1.-metal);
    rough=mix(rough,min(rough,mix(.43,.132,varnish)),film*(.55+.32*max(0.,n.y)));
  }else
`

export const roadPowder=String.raw`
  if(roadLoad>=0.){
    // Preserve measured shelter. The car itself is absent from the
    // roof chart. Snow under an overhang falls away just as on the apron.
    float sky=clamp(shade*reach,0.,1.);
    float supply=smoothstep(.0006,.022,fall.z*share);
    float hoar=.11*chill.x*(1.-supply);
    o.cover=roadLoad*sky*(supply+hoar);
    o.deep=min(.014,fall.z*share)*(.13+1.84*o.cover);
    o.n=axes*N;
  }else
`
