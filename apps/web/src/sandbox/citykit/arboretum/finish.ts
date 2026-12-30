import { sprayFinish } from '../landscape/filaments'

// These two UV ranges are written only by the street arborist, on
// pigmented matte stock 74. The ordinary mineral, traction, display
// and glazing paths retain their existing material interpretation.
const tagged = `vDiffuseUV.x>.049&&vDiffuseUV.x<.951&&
    ((vDiffuseUV.y< -61.&&vDiffuseUV.y> -62.)||(vDiffuseUV.y< -65.&&vDiffuseUV.y> -70.))`
// Projected planter surfaces only. v stores a metre-scale coordinate
// about one of three well-separated centres. No screen-space hash.
const earthTag = 'vDiffuseUV.x>.1&&vDiffuseUV.x<.9&&vDiffuseUV.y< -102.5&&vDiffuseUV.y> -105.5'
const fittings = 'defined(THIN_INSTANCES) && defined(DIFFUSE) && !defined(CITY_SHAPES) && !defined(MOTOR_TRACTION) && !defined(INTERCITY_TRACK)'

// The leaf is a folded solid. Both of its faces have the same chart,
// including roll and the angled shoulder. No screen-space noise or
// alpha discard. Retain a matte integrated pigment beyond a leaf width.
const botany = String.raw`
    vec3 pigment=vec3(1.);
    float glossShift=0.,crossSlope=0.;
    if(vDiffuseUV.y> -63.&&vDiffuseUV.x<.102){
      ${sprayFinish}
    }else if(vDiffuseUV.y> -63.){
      float branch=-vDiffuseUV.y-61.02;
      float biome=clamp(floor((branch+.004)/.306),0.,2.);
      float face=branch-.306*biome;
      float low=step(.148,face);
      float t=clamp((face-.151*low)/.14,0.,1.);
      float x=(vDiffuseUV.x-.5)/.395;
      float side=abs(x);
      float width=max(foot.x/.395,foot.y/.14);
      float detail=1.-smoothstep(.036,.231,width);
      // Older tissue is shaded at the petiole. Light is scattered
      // through the underside of the leaf, especially at its margin.
      pigment*=mix(vec3(.843,.864,.809),vec3(1.125,1.118,1.034),t);
      pigment*=mix(vec3(1.),vec3(1.249,1.334,1.188),low);
      glossShift=mix(-.078,.044,low);
      if(detail>.001){
        float needle=1.-step(.499,abs(biome-1.));
        float root=1.-smoothstep(.01,.051+width,side);
        float fork=biome<.5?6.:biome>1.5?8.:11.;
        float q=fork*(t-side*(.153+.064*needle)+.017*sin(21.*t+3.*x));
        float rib=abs(fract(q+.5)-.5);
        float fade=1.-smoothstep(.23,.71,width*fork);
        float secondary=(1.-smoothstep(.024,.107+width*fork*.31,rib))*fade;
        float vein=max(.72*secondary,root);
        float speckle=siteNoise(vec2(x*18.,t*32.))-.5;
        float age=smoothstep(.46,.82,t+.16*side);
        float bloom=smoothstep(.116,.356,speckle)*(1.-smoothstep(.016,.047,width))*age;
        pigment*=1.+detail*(.093*speckle+.18*vein);
        pigment+=detail*(vein*vec3(.171,.105,.041)+bloom*vec3(.133,.073,-.034));
        glossShift+=detail*(vein*.054+bloom*.099);
        crossSlope=detail*(.053*root*sign(x)+.024*fade*sin(q*6.2831853));
      }
    }else{
      // One measured turn of the cambium from seam to seam. Warp
      // longitudinal fibres with a periodic grain so both sides agree.
      float x=(vDiffuseUV.x-.05)/.9,t=-vDiffuseUV.y-65.02;
      float extent=max(foot.x*19.,foot.y*10.);
      float detail=1.-smoothstep(.23,.912,extent);
      glossShift=.046;
      if(detail>.001){
        float angle=x*6.2831853;
        float drift=.243*sin(angle*4.+t*5.)+.117*cos(t*16.+angle*7.);
        float ridge=x*17.+drift;
        vec2 cell=vec2(cos(angle),sin(angle));
        float wet=siteNoise(cell*4.1+vec2(.93,1.32)*t);
        float channel=abs(fract(ridge+.5)-.5);
        float cut=(1.-smoothstep(.026,.148+extent*.18,channel))*(.36+.71*wet);
        float fine=1.-smoothstep(.071,.34,extent);
        float fibre=sin(ridge*18.849556+1.97*wet+.76*sin(t*41.));
        float scale=siteNoise(cell*23.+vec2(5.,-13.)*t);
        float cork=smoothstep(.622,.891,scale*.64+wet*.58)*fine;
        pigment*=1.+detail*(.137*(wet-.5)-.429*cut+fine*.132*fibre);
        pigment+=detail*cork*vec3(.19,.233,.107);
        glossShift+=detail*(.074*cut-.063*wet);
        crossSlope=detail*(sin(ridge*6.2831853)*.135+fine*.031*fibre);
      }
    }
`

// Keep the mineral sample out of the leaf. The normal relief below
// follows the tangent of the folded blade or the grown annulus.
export const botanicalSubstrate = String.raw`
#if defined(CITY_COVER) && ${fittings}
      if(${tagged})finishMix=.018;
      else if(${earthTag})finishMix=.247;
#endif
`
// Break up bare fill with mineral lenses, sheltered lichen and small
// irregular clumps of vegetation. Filter each octave by the projected
// pixel size, including the long axis when looking down the street.
const alluvium = String.raw`
    float kind=floor(.5-vDiffuseUV.y);
    bool cold=kind==104.,dune=kind==105.;
    vec2 st=vec2(vDiffuseUV.x-.5,vDiffuseUV.y+kind)*vec2(128.,-64.);
    vec2 dx=duv*vec2(128.,-64.),dy=duw*vec2(128.,-64.);
    float px=max(.0001,max(length(dx),length(dy)));
    float lens=siteBand(st*vec2(.267,.548),.548*px);
    float drift=siteBand(st*vec2(.128,1.21)+lens*.72,px*1.21);
    float mat=siteBand(st*vec2(1.62,2.95)+lens*2.9,2.95*px);
    float soak=smoothstep(.28,.77,.44*mat+.36*lens+.2*drift);
    float pebble=0.,clod=0.;
    vec2 tip=vec2(0.);
    if(px<.16){
      vec2 pebblePoint=st*vec2(7.65,9.21)+2.13*drift;
      float stone=siteNoise(pebblePoint);
      float fade=1.-smoothstep(.021,.132,px);
      clod=(stone-.5)*fade;
      pebble=smoothstep(.29,.44,clod);
      vec2 roughPair=vec2(siteNoise(pebblePoint+vec2(.336,0.)),siteNoise(pebblePoint+vec2(0.,.336)));
      tip=(stone-roughPair)*fade;
    }
    float grit=siteBand(st*vec2(33.,42.),px*42.)-.5;
    vec3 mineral=cold?vec3(.875,.945,1.152):dune?vec3(1.245,.929,.752):vec3(.871,1.064,.716);
    albedo*=mix(vec3(1.194,1.067,.852),mineral*.751,soak)
      *clamp(.98+.62*grit+.643*clod+.318*pebble+.52*(drift-.5)+.479*(mat-.5),.315,1.97);
    albedo+=vec3(.017,.015,.011)*pebble;
    rough=clamp(.902-.214*soak+.08*clod,.57,.972);
    ao*=.982-.126*soak;
    metal=0.;
    float det=dx.x*dy.y-dx.y*dy.x;
    vec3 u=(dpx*dy.y-dpy*dx.y),v=(dpy*dx.x-dpx*dy.x);
    bump+=sign(det)*.29*(u*tip.x/max(1e-10,length(u))+v*tip.y/max(1e-10,length(v)));
`

export const botanicalFinish = String.raw`
#if defined(CITY_COVER) && ${fittings}
  if(stock==74&&${tagged}){
    vec2 foot=abs(duv)+abs(duw);
    ${botany}
    vec3 tangent=dpx*duw.y-dpy*duv.y;
    float jacobian=duv.x*duw.y-duv.y*duw.x;
    bump+=tangent*(sign(jacobian)*crossSlope/max(1e-10,length(tangent)));
    metal=0.;
    albedo*=pigment;
    rough=clamp(stockRough+glossShift,.42,.971);
  }else if(stock==74&&${earthTag}){
    ${alluvium}
  }
#endif
`

// The ordinary forward plugin does not define CITY_COVER. Restrict
// this branch to tagged 74 stock on the actual thin-instanced fittings.
// The surrounding condition falls through to the original grit finish.
export const botanicalStandard = String.raw`
#if ${fittings}
  if(${tagged}){
    vec2 foot=fwidth(vDiffuseUV);
    ${botany}
    color.rgb*=sqrt(pigment)*max(.71,1.-glossShift*.22+crossSlope*.389);
  }else
#endif
`
