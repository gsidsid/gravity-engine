import { passageLight } from '../citykit/fabric/passage'
import { frames, steerLock } from './chassis'
import { belts } from './traction'
import { intercityPane, intercityView } from '../citykit/fabric/railGlass'
import { apronPane, apronView } from '../citykit/mobility/motor/apronGlass'
import { roadGlass } from '../citykit/mobility/motor/roadGlass'
import { expressPane, expressView } from '../citykit/rail/expressGlassShader'
import { plugLift, plugStroke } from '../citykit/rail/expressDoors'
// Vehicle-specific optical finishes share the port's existing metal draw.
// Negative V bands clamp base diffuse/specular to unmarked cell zero. Their
// fractional coordinates are the panel's own UVs, so wear, layers and
// illuminated seams stay attached during turns. Positive V is the site atlas.
export const finish = String.raw`
#ifdef DIFFUSE
  // Linear transmitted light and coverage for the deferred plate. The
  // regular pass keeps the same projection beneath its reflected sky.
  vec4 roadWindow=vec4(0.,0.,0.,-1.);
  if(vDiffuseUV.y< -3.5 && vDiffuseUV.y> -23.08){
    float band= -vDiffuseUV.y-4.;
    float coatId=floor(.5*band+.025);
    vec2 q=vec2((abs(vDiffuseUV.x)-.018)/.192,band-2.*coatId);
    float cabKey=(abs(vDiffuseUV.x)-.25)*32.;
    bool roadPane=coatId==3.&&cabKey>0.&&cabKey<8.;
    if(roadPane)q.x=(fract(cabKey)-.0625)/.875;
    // A fitted cab occupies the upper half of the same laminate slot.
    // Restore a full pane before edge seals, heater lines and derivatives.
    if(roadPane&&q.y>1.03125)q.y=(q.y-1.0625)/.875;
    ${expressPane}
    ${apronPane}
    ${intercityPane}
    vec2 edgeDist=min(q,1.-q);
    float seam=max(.0,min(edgeDist.x,edgeDist.y));
    float pixel=max(.00001,length(fwidth(q)));
    float closeSkin=1.-smoothstep(.006,.051,pixel);
    float fine=1.-smoothstep(.0006,.014,pixel);
    vec3 ray=reflect(-viewDirectionW,normalW);
    float graze=pow(1.-clamp(abs(dot(normalW,viewDirectionW)),.0,1.),4.);
    float skyMask=smoothstep(-.04,.28,ray.y);
    vec3 ambient=mix(vec3(.094,.077,.064),vec3(.511,.643,.715),skyMask);
    float bandLight=exp(-81.*(ray.y-.168)*(ray.y-.168));
    // StandardMaterial's light loop supplies the solar lobe including
    // directional occlusion and colour at the current weather/time.
    float reflection=clamp(dot(finalSpecular,vec3(.25,.63,.12))*2.4,0.,1.);
    float wash=siteNoise(q*vec2(17.,3.3)+coatId*.51)-.5;
    float line=siteNoise(q*vec2(11.,223.)+coatId*.41)-.5;
    float grit=siteHash(floor(q*vec2(573.,341.)))-.5;
    float buff=smoothstep(.003,.011+pixel,seam);
    float edge=(1.-buff)*closeSkin;
    float chip=edge*smoothstep(.083,.439,.56*grit+.79*line+wash);
    if(coatId<2.5){
      // Baked composite, exposed alloy and dark flexible covers.
      float steel=1.-step(.49,abs(coatId-1.));
      float woven=step(1.5,coatId);
      float wear=.11*wash+.119*line*closeSkin+.148*grit*fine;
      float tooth=sin((q.x+q.y)*633.)*sin((q.x-q.y)*429.);
      color.rgb*=1.+wear*closeSkin+tooth*.13*woven*fine;
      color.rgb+=ambient*((.021+.07*graze)+steel*(.053+.17*graze));
      color.rgb+=vec3(.973,.926,.798)*(reflection*(.067+.142*steel)+edge*(.04+.073*steel));
      color.rgb=mix(color.rgb,vec3(.47,.464,.427)+ambient*.22,chip*.57);
    }else if(coatId<3.5){
      // Coated drop glazing, a thin buried metal film and a laminated rim.
      float polar=.5+.5*sin(8.1*ray.y+ray.x*.88);
      vec3 mirror=mix(vec3(.54,.729,.827),vec3(.51,.786,.739),polar);
      vec3 glazing=vec3(.016,.042,.058)+color.rgb*.23+mirror*ambient*(.22+.47*graze);
      glazing+=mirror*(.13*bandLight+.09*skyMask+.35*reflection);
      // A distant horizon is reflected around the curved roof. Oblique
      // rays catch the inboard panel and traces of the edge-heating film.
      float cloud=siteNoise(ray.xz*8.+ray.yy*vec2(3.,22.));
      float horizon=smoothstep(-.03,.021,ray.y-.047*cloud);
      float rail=smoothstep(.285,.31,q.y)*(1.-smoothstep(.74,.759,q.y));
      float defrost=step(.907,fract(q.x*127.))*fine;
      glazing=mix(glazing*vec3(.54,.61,.63),glazing*(.81+.25*cloud),horizon);
      glazing+=.029*defrost*rail+vec3(.32,.29,.221)*.021*(1.-skyMask);
      glazing+=min(vec3(.738),finalSpecular*1.112)*mirror;
      glazing*=1.+(.117*wash+.044*grit*fine)*closeSkin;
      float seal=1.-smoothstep(.007,.015+pixel,seam);
      if(roadPane){
        ${roadGlass}
        #ifdef MOTOR_TRACTION
          // A locked cab returns the sky and seats with the instrument
          // panel and ceiling switched off. Retain the glass coverage.
          if(motorLights.x>2.5&&motorLights.y<0.){
            float stopped=mix(.23,.91,clamp(bandLight+.64*skyMask,0.,1.));
            glazing*=stopped;
            roadWindow.rgb*=stopped;
          }
        #endif
      }else if(railCoach||railCab){
        ${expressView}
      }else if(apronLens){
        ${apronView}
      }else if(intercity){
        ${intercityView}
      }else if(vDiffuseUV.x<0.){
        // Project two cabin depths through each real saloon window. Use
        // car-space metres across the mullions, so the seat backs and
        // continuous ceiling rails move coherently as the viewer walks by.
        vec3 alongCar=cross(normalW,vec3(0.,1.,0.))*sign(componentP.x);
        vec2 delta=vec2(dot(-viewDirectionW,alongCar),-viewDirectionW.y)/
          max(.24,abs(dot(viewDirectionW,normalW)));
        vec2 wall=componentP.zy+3.82*delta;
        vec2 chair=componentP.zy+.66*delta;
        vec2 overhead=componentP.zy+1.49*delta;
        float door=1.-smoothstep(5.4,5.65,abs(wall.x));
        float upright=1.-smoothstep(.041,.126,abs(fract(wall.x/1.649)-.5));
        float wash=1.-smoothstep(.29,.82,abs(wall.y-2.89));
        float backlit=mix(.54,.89,siteHash(vec2(floor(wall.x/1.649),2.)));
        vec3 inside=mix(vec3(.079,.099,.108),vec3(.52,.459,.311),door*wash*upright*backlit);
        float valance=1.-smoothstep(.058,.137,abs(overhead.y-3.791));
        float strip=1.-smoothstep(.014,.045,abs(overhead.y-3.764));
        inside+=vec3(.901,.742,.492)*(.28*valance+.88*strip)*
          (1.-smoothstep(5.33,5.91,abs(overhead.x)));
        float head=abs(fract(chair.x/1.343)-.5);
        float seat=1.-smoothstep(.231,.273,length(vec2(head,max(chair.y-2.314,0.))));
        float rail=1.-smoothstep(.011,.032,abs(fract(chair.x/3.298)-.5));
        inside=mix(inside,vec3(.039,.044,.059),seat*.93);
        inside=mix(inside,vec3(.398,.316,.194),rail);
        glazing+=mix(vec3(.126,.111,.075),inside,closeSkin)*.8*(1.-graze);
      }
      color.rgb=mix(glazing,vec3(.037,.062,.068),seal*.64*closeSkin);
    }else if(coatId>7.5 && coatId<8.5){
      float tint=siteNoise(ray.xz*4.+ray.yy*vec2(7.,29.));
      vec3 smoked=vec3(.028,.026,.023)+color.rgb*.117;
      smoked+=ambient*vec3(.224,.181,.143)*(.37+.71*graze+.43*tint);
      smoked+=vec3(.87,.814,.696)*(.12*bandLight+.264*reflection);
      color.rgb=smoked*(1.+.131*wash+.064*grit*fine);
    }else{
      // Sealed marker arrays and the side-firing survey lidar. Keep the
      // diffuser and bezel visible at close range without aliasing afar.
      float blue=step(4.5,coatId)*(1.-step(5.5,coatId));
      float rear=step(5.5,coatId)*(1.-step(6.5,coatId));
      float pilot=step(6.5,coatId)*(1.-step(7.5,coatId));
      float indicator=step(8.5,coatId);
      vec2 response=vec2(0.);
      #ifdef MOTOR_TRACTION
        response=vec2(motorLights.x,motorLights.y-2.*floor(motorLights.y*.5+.25));
      #endif
      vec3 lamp=mix(vec3(1.116,.512,.143),vec3(.486,.814,.927),blue);
      lamp=mix(lamp,vec3(1.079,.141,.051),rear);
      // The amber lens is an independent circuit on each flank.
      // Stop lamps respond to deceleration, including the braking ramp.
      float turnOn=max(0.,sign(componentP.x)*response.x);
      lamp*=mix(1.,.34+1.19*response.y,rear);
      lamp*=mix(1.,.11+1.34*turnOn,indicator);
      float sector=1.-smoothstep(.36,.49+pixel*7.,abs(fract(q.x*12.)-.5));
      float pulse=.25+.75*exp(-91.*pow(abs(fract(portTime*.941+q.x*.534)-.5),2.));
      float strip=.74+.24*(.5-.5*cos(6.283*q.y));
      color.rgb=mix(color.rgb*.31+.018,lamp*strip*mix(1.,pulse,pilot),
        (.827+.16*sector)*(.76+.24*buff));
      #ifdef MOTOR_TRACTION
        if(motorLights.x>2.5&&motorLights.y<0.){
          vec3 housing=mix(vec3(.162,.105,.036),vec3(.12,.146,.16),blue);
          housing=mix(housing,vec3(.244,.035,.019),rear);
          color.rgb=housing*(.27+.72*bandLight+.28*sector)+vec3(.127*reflection);
        }
      #endif
    }
  }
#endif
` + '\n#ifndef LUMEN\n' + passageLight + '\n#endif\n'

// A camera-independent displacement in ground metres drives both sides.
const roller = belts
  .map((role, j) => {
    const { wheel, axles } = frames[role]
    return `if(railIndex==${j + 1}) bogie=vec3(${wheel.toFixed(6)},${axles[0].toFixed(6)},${axles.at(-1)!.toFixed(6)});`
  })
  .join('\n')
export const rotateDrive = String.raw`
  #ifdef MOTOR_TRACTION
    motorLights=motorDemand.zw;
  #endif
  #if defined(THIN_INSTANCES) && defined(UV1) && defined(NORMAL) && defined(MOTOR_TRACTION)
    #ifdef PORT_FACE
      // Signed leaf travel is charted separately from the paint and
      // glazing bands. A cab facing the other way gets the opposite
      // phase. Its stored transverse coordinate is minus shop Z.
      if(motorDemand.x<-.5&&abs(portFace.y)==.375&&positionUpdated.x*motorPhase.x<0.){
        float stroke=abs(motorPhase.x);
        positionUpdated.x+=sign(positionUpdated.x)*${plugLift}*smoothstep(0.,.16,stroke);
        positionUpdated.z+=sign(portFace.y)*${plugStroke}*smoothstep(.16,1.,stroke);
      }
    #endif
    if (uv.y < -84.) {
      vec2 centre=vec2(uv.x*4.,-90.-uv.y);
      float a=positionUpdated.x<0.?-motorDemand.x:motorDemand.y;
      mat2 spin=mat2(cos(a),sin(a),-sin(a),cos(a));
      positionUpdated.yz=centre+spin*(positionUpdated.yz-centre);
      normalUpdated.yz=spin*normalUpdated.yz;
    } else if (uv.y < -43.) {
      // Rigid shoe at a station on the closed belt. Transport both the
      // position and normal from the rest tangent to the rolling tangent.
      int railIndex=int(uv.x*20.+.5);
      vec3 bogie=vec3(.5,-1.,1.);
      ${roller}
      float r=bogie.x, back=bogie.y, front=bogie.z;
      float run=front-back, bend=3.14159265*r;
      float d=-uv.y-52.;
      float advance=positionUpdated.x<0.?motorPhase.z:motorPhase.w;
      for(int j=0;j<2;j++){
        float m=mod(d+(j==0?0.:advance),2.*(run+bend));
        vec2 center=vec2(0.);
        float a=0.;
        if(m<bend) {
          a=3.14159265+m/r;
          center=vec2(r,back)+r*vec2(cos(a),sin(a));
        }else if(m<bend+run){
          center=vec2(2.*r,back+m-bend);
        }else if(m<2.*bend+run){
          a=(m-bend-run)/r;
          center=vec2(r,front)+r*vec2(cos(a),sin(a));
        }else{
          a=3.14159265;
          center=vec2(0.,front-(m-2.*bend-run));
        }
        float b=j==0?-a:a;
        mat2 rot=mat2(cos(b),sin(b),-sin(b),cos(b));
        positionUpdated.yz=j==0?rot*(positionUpdated.yz-center):center+rot*positionUpdated.yz;
        normalUpdated.yz=rot*normalUpdated.yz;
      }
    } else if (uv.y < -23.5) {
      vec2 center=vec2(uv.x * 4., -32.-uv.y);
      #ifdef MOTOR_LOAD
        // Preserve radial depth in the unloaded drawing. In particular
        // low-accuracy sin/cos units must never pump a land as it spins.
        vec2 gaugeArm=positionUpdated.yz-center;
      #endif
      float phase=positionUpdated.x<0.?motorPhase.x:motorPhase.y;
      mat2 spin=mat2(cos(phase),sin(phase),-sin(phase),cos(phase));
      positionUpdated.yz=center+spin*(positionUpdated.yz-center);
      normalUpdated.yz=spin*normalUpdated.yz;
      #ifdef MOTOR_LOAD
        // Resolve the footprint after spin, in the tyre's own vertical
        // plane. Lifting the land alone would also collapse the kerfs.
        // Carry their radial depth through the contact patch, tapering
        // displacement to zero before the bead and stationary hardware.
        if (motorLoad>0. && positionUpdated.y<motorLoad+.033) {
          vec2 arm=positionUpdated.yz-center;
          float rho=length(arm);
          float cut=max(0.,(center.x*center.x-dot(gaugeArm,gaugeArm))/(center.x+rho));
          float crush=max(0.,motorLoad+cut-positionUpdated.y);
          float belt=1.-smoothstep(.008,.033,cut);
          positionUpdated.y+=belt*crush;
          // Rotate the running normal to the local ground. Preserve
          // tangent detail on groove walls and the lateral sidewall.
          vec2 d=arm/rho;
          vec2 sole=mat2(-d.x,d.y,-d.y,-d.x)*normalUpdated.yz;
          normalUpdated.yz=mix(normalUpdated.yz,sole,belt*smoothstep(0.,.002,crush));
          normalUpdated=normalize(normalUpdated);
        }
      #endif
      // A rigid chassis following a tangent has velocity proportional
      // to (curvature*z, 1-curvature*x) at a pivot (x,z). Spin first,
      // then swivel the complete hub about that pivot. Rear stations
      // countersteer naturally. Tracked chassis use differential drive.
      if (motorDemand.x>0. && abs(motorDemand.y)>1.e-7) {
        vec2 pivot=vec2(sign(positionUpdated.x)*motorDemand.x,center.y);
        float bend=motorDemand.y;
        float lockTan=${Math.tan(steerLock).toFixed(8)};
        float t=clamp(pivot.y*bend/max(.01,1.-pivot.x*bend),-lockTan,lockTan);
        mat2 swivel=mat2(1.,-t,t,1.)*inversesqrt(1.+t*t);
        positionUpdated.xz=pivot+swivel*(positionUpdated.xz-pivot);
        normalUpdated.xz=swivel*normalUpdated.xz;
      }
    }
  #endif
`
