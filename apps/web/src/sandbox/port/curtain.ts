// All lengths are metres. Sills, pressure clips and transoms in fenestration.ts
// are fitted to the same clear openings. A room spans several panes, including
// any short run at the end of a façade. Its contents stay put as the eye moves.
import { legendGLSL } from './legends'

export const lensLibrary = String.raw`
#if defined(PORT_FACE) && defined(DIFFUSE)
  varying vec4 fitted;
  varying vec3 installedUp;
  uniform highp samplerCube portScene;
  ${legendGLSL}
  float reveal(float x,float w,float pixel) {
    return 1.-smoothstep(w-.45*pixel,w+.62*pixel,abs(x));
  }
  float fixture(vec2 q,vec2 r,float pixel) {
    vec2 d=abs(q)-r;
    return 1.-smoothstep(-.42*pixel,.58*pixel,max(d.x,d.y));
  }
  // A rectangular light well in an occupied gallery. Trace to side, floor,
  // ceiling or rear wall in a single intersection. The desk, instrument
  // screens and shade get their own depths in front of that intersection.
  vec3 stationRoom(vec2 face,vec3 ray,vec2 span,float variant,float pixel,float detail) {
    float depth=mix(4.7,7.35,variant);
    float ceiling=span.y;
    vec2 end=mix(vec2(0.),span,step(vec2(0.),ray.xy));
    vec2 hits=abs(end-face)/max(vec2(.0001),abs(ray.xy));
    float back=depth/ray.z;
    float t=min(back,min(hits.x,hits.y));
    vec3 p=vec3(face,0.)+ray*t;
    float side=step(hits.x,t);
    float wall=step(back,t)+side;
    vec2 rr=vec2(mix(p.x,p.z,side),p.y);
    float width=mix(span.x,depth,side);
    float occupied=smoothstep(.17,.39,variant);
    float dayShift=step(.61,variant);
    vec3 practical=mix(vec3(.65,.86,1.),vec3(1.,.786,.546),dayShift);
    vec3 fill=mix(vec3(.047,.073,.088),practical*.287,occupied);
    float nearEdge=min(min(rr.x,width-rr.x),min(rr.y,ceiling-rr.y));
    float halo=smoothstep(.0,.73,nearEdge);
    vec3 col;
    if(wall>.5){
      float scotia=reveal(rr.y-.134,.077,pixel)+reveal(rr.y-ceiling+.17,.115,pixel);
      float splash=1.-smoothstep(.74,.77,rr.y);
      col=fill*(.59+.53*halo)*(.97-.47*scotia-.41*splash);
      vec2 hatch=rr-vec2(width*.78,1.11);
      float stepIn=fixture(hatch,vec2(.62,1.11),pixel);
      float hatchTrim=fixture(hatch,vec2(.67,1.17),pixel)-stepIn;
      col=mix(col,fill*.42,stepIn);
      col*=1.-.67*hatchTrim;
      col+=practical*fixture(hatch-vec2(0.,1.25),vec2(.28,.027),pixel)*occupied;
      vec2 display=rr-vec2(width*.353,ceiling*.51);
      float board=fixture(display,vec2(width*.21,ceiling*.183),pixel);
      col=mix(col,vec3(.019,.051,.068),board);
      float stripY=fract(11.47*display.y);
      float bars=reveal(stripY-.48,.19,pixel*11.47)*step(.16,siteHash(vec2(floor(display.y*11.47),floor(display.x*3.4))));
      col+=board*vec3(.054,.266,.363)*bars*detail*occupied;
      col+=vec3(.51,.215,.062)*board*reveal(display.y+.26,.016,pixel);
      // Raked wash from luminaires concealed above the door transom.
      col+=practical*occupied*.213*exp(-1.26*(ceiling-p.y))*halo;
    }else if(ray.y>0.){
      float strip=abs(mod(p.z+.54,2.43)-1.215);
      float lengthwise=abs(p.x-.5*span.x);
      float under=1.-smoothstep(.36*span.x,.43*span.x,lengthwise);
      float lamps=reveal(strip,.092,pixel)*under;
      float race=reveal(strip,.18,pixel);
      col=fill*(.39-.26*race)+practical*occupied*under*(lamps*1.53+.311*exp(-5.1*strip));
    }else{
      float aisle=reveal(p.z-1.74,.38,pixel);
      col=fill*(.171+.129*aisle+.081*exp(-.63*p.z));
    }
    // Front desk with return, label channel, stems and enclosed monitors.
    float station=1.13/ray.z;
    if(station<t&&detail>.04){
      vec2 q=face+station*ray.xy;
      float repeats=max(1.,floor(span.x/1.57));
      float stand=span.x/repeats;
      q.x=mod(q.x,stand)-stand*.5;
      float counter=fixture(q-vec2(0.,.793),vec2(stand*.484,.052),pixel);
      float pedestal=fixture(q-vec2(.09,.394),vec2(stand*.319,.384),pixel);
      float upright=fixture(q-vec2(0.,.986),vec2(.057,.192),pixel);
      float screen=fixture(q-vec2(0.,1.263),vec2(.392,.211),pixel);
      float shadow=max(max(counter,pedestal),max(screen,upright));
      col=mix(col,fill*(.079+.466*counter),shadow*detail);
      col+=vec3(.31,.659,.73)*reveal(q.x,.041,pixel)*reveal(q.y-1.16,.006,pixel)*occupied*detail;
    }
    float shade=mix(.04,.68,smoothstep(.74,.92,variant))*span.y;
    float drop=face.y+.103*ray.y/ray.z-ceiling+shade;
    float cloth=smoothstep(-.022-pixel,.007+pixel,drop);
    float lath=.88+.12*cos(186.*drop)*detail;
    return mix(col,fill*.439*lath,cloth);
  }
#endif
`

export const fittedGlass=String.raw`
#if defined(PORT_FACE) && defined(DIFFUSE)
  {
    float id=floor(fitted.z+.5);
    if(id>.5&&id<32.){
      vec2 uv=(fract(vDiffuseUV*vec2(4.,8.))-vec2(.02,.025))/vec2(.96,.95);
      uv=vec2(fitted.w<0.?1.-uv.x:uv.x,1.-uv.y);
      vec2 local=uv*fitted.xy;
      float pixel=max(.00055,max(length(dFdx(siteP)),length(dFdy(siteP))));
      float sharp=1.-smoothstep(.024,.148,pixel);
      float detail=1.-smoothstep(.076,.283,pixel);
      float rimDist=min(min(local.x,fitted.x-local.x),min(local.y,fitted.y-local.y));
      vec3 N=normalize(vNormalW);
      vec3 right=normalize(cross(installedUp,N));
      vec3 up=cross(N,right);
      vec3 eye=viewDirectionW;
      vec3 ray=vec3(-dot(eye,right),-dot(eye,up),max(.012,dot(N,eye)));
      float wick=siteNoise(local*vec2(6.41,.429)+siteNoise(local*1.1)*.5);
      float pitchDust=.51*wick+.28*siteNoise(local*6.31)+.21*siteNoise(local*19.65);
      float fillet=exp(-6.41*max(0.,rimDist));
      float edgeDirt=fillet*smoothstep(.21,.677,pitchDust);
      float grit=sharp*(siteHash(floor(local*377.))-.5);
      vec3 reflection=reflect(-eye,normalize(N+right*(wick-.5)*.014+up*(pitchDust-.5)*.023));
      float sunAngle=max(.0,dot(portStar.xyz,reflection));
      float spec=pow(sunAngle,430.)+.183*pow(sunAngle,57.);
      float grazing=pow(clamp(1.-ray.z,0.,1.),4.4);
      float sunlight=clamp(.14+.91*dot(diffuseBase,vec3(.25,.59,.16)),.0,1.);
      vec3 sky=mix(vec3(.089,.098,.112),vec3(.436,.535,.632),smoothstep(-.29,.48,dot(reflection,up)));
      float sampleWeight=portFocus.w*(1.-smoothstep(27.,206.,distance(vPositionW,portFocus.xyz)));
      vec3 surroundings=sky*(.562+.438*sunlight);
      bool glass=id==3.||id==11.||id==18.||id==19.;
      if(sampleWeight>.001){
        vec3 probe=textureLod(portScene,reflection*vec3(1.,-1.,-1.),glass?.63+1.46*edgeDirt:3.38).rgb;
        surroundings=mix(surroundings,probe,sampleWeight);
      }
      if(glass){
        vec2 count=max(vec2(1.),floor(fitted.xy/vec2(id==3.?2.34:1.86,3.94)+.5));
        vec2 stepM=fitted.xy/count;
        vec2 bay=uv*count;
        vec2 rows=min(floor(bay),count-1.);
        vec2 atPane=fract(bay)*stepM;
        vec2 edges=min(atPane,stepM-atPane);
        // Align the outer pressure strips with the ends of the parent frame.
        float gasket=min(edges.x-.049,min(edges.y-.112,rimDist-.097));
        float frame=1.-smoothstep(-pixel*.61,.021+pixel*.72,gasket);
        float penumbra=exp(-8.*max(.0,gasket));
        float first=floor(rows.x/4.)*4.;
        float width=min(4.,count.x-first)*stepM.x;
        vec2 origin=vec2(first*stepM.x,rows.y*stepM.y);
        vec2 center=siteP.xz-(local.x-.5*fitted.x)*normalize(vec2(siteN.z,-siteN.x));
        vec2 key=vec2(first,rows.y)+abs(fitted.w)*vec2(.392,.874)+floor(center*.017+.328);
        float room=siteHash(key);
        vec3 internal=stationRoom(local-origin,ray,vec2(width,stepM.y),room,pixel,detail);
        vec3 tint=vec3(.675,.918,1.);
        float film=.198+.595*grazing;
        float salt=smoothstep(.587,.811,pitchDust+min(1.,penumbra)*.209);
        float frost=smoothstep(.15,.91,.59*edgeDirt+.31*salt+.217*penumbra+.37*exp(-2.13*atPane.y));
        vec3 reflected=surroundings*tint;
        vec3 laminate=internal*(.864-.45*film)*mix(vec3(1.),tint,.493);
        laminate+=vec3(.018,.043,.056)+reflected*(film+.088)+.095*color.rgb;
        laminate+=vec3(1.,.849,.672)*spec*(.1+.9*sunlight)*(1.-salt*.78);
        laminate*=1.-(.32*penumbra+.054*wick+.16*salt);
        laminate=mix(laminate,portDust.rgb*(.47+.41*sunlight),frost*portDust.w);
        laminate+=.018*grit;
        float bevel=exp(-62.*abs(gasket-.032));
        vec3 trim=vec3(.026,.033,.039)+.113*surroundings+.125*bevel;
        color.rgb=mix(color.rgb,mix(laminate,trim,frame),1.-smoothstep(.41,1.61,pixel));
      }else{
        // A rolled sheet with longitudinal draw marks, oxide at the hem and
        // a grazing reflection. Only the fixed edges of the part get a reveal.
        float sheen=siteNoise(vec2(local.x*59.,local.y*.67)+.63*wick);
        float edging=reveal(rimDist-.028,.009,pixel);
        float catchEdge=reveal(rimDist-.043,.008,pixel);
        color.rgb*=1.+sharp*(.14*(sheen-.5)+.139*grit-.53*edging+.31*catchEdge);
        color.rgb*=1.-.32*edgeDirt-.064*wick;
        color.rgb+=portDust.rgb*.123*edgeDirt;
        color.rgb+=surroundings*(.054+.177*grazing)*(.84-.47*pitchDust);
        color.rgb+=vec3(1.,.908,.717)*sunlight*spec*(.214-.163*wick);
      }
    }
  }
#endif
`
