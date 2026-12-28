import { frames, steerLock } from './chassis'
import { belts } from './traction'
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
    ${expressPane}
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
        // Side and end panes use the same body datum across the mullions.
        // The two fixed works-yard placements may already be in a larger
        // Works assembly. Use their own pane coordinates in that case.
        // The deferred Glazing plugin supplies the actual solar angle to
        // PortMetal, including thin instances. Forward uses its own sun.
        #ifdef LUMEN
          float roadDay=smoothstep(-.109,.183,paneSun.y);
        #else
          float roadDay=portStar.w>.5?smoothstep(-.109,.183,portStar.y):1.;
        #endif
        bool lineBus=cabKey>=3.&&cabKey<4.;
        float cabinNight=1.-roadDay;
        glazing*=mix(vec3(.268,.319,.377),vec3(1.),roadDay);
        vec3 transmitted=(vec3(.065,.103,.117)+vec3(.07,.064,.049)*(1.-q.y))*(.43+.57*roadDay);
        if(lineBus)transmitted+=vec3(.149,.154,.131)*cabinNight;
        float reach=1.-smoothstep(.042,.24,pixel);
        #ifdef MOTOR_TRACTION
        if(reach>0.){
          // Sash, head, half width, cabin offset. The second vector
          // is rear/front extent, seat station and seat half-spacing.
          // The end stations are measured halfway up the new raked
          // windscreens. Keep original camp chassis slots 6 and 7.
          int job=int(floor(cabKey));
          vec4 frame=vec4(.841,1.328,.739,0.);
          vec4 cabin=vec4(-1.552,.839,.111,.337);
          if(job==1){frame=vec4(1.142,2.001,.881,.023);cabin=vec4(.17,1.872,.73,.14);}
          if(job==2){frame=vec4(1.241,1.956,.638,-.397);cabin=vec4(.81,2.96,1.555,.09);}
          if(job==3){frame=vec4(.964,2.274,.966,0.);cabin=vec4(-2.346,2.308,1.695,.506);}
          if(job==4){frame=vec4(.917,1.641,.788,0.);cabin=vec4(-1.935,1.074,.111,.337);}
          if(job==5){frame=vec4(1.32,2.16,1.021,0.);cabin=vec4(.721,2.988,1.578,.264);}
          if(job==6){frame=vec4(1.238,1.926,.876,0.);cabin=vec4(-.5,1.01,-.159,.394);}
          if(job==7){frame=vec4(1.538,2.614,.973,-.107);cabin=vec4(.37,2.84,.718,.394);}
          bool flank=vDiffuseUV.x<0.;
          bool coach=job==3;
          bool compact=job==0||job==4;
          bool single=job==1||job==2||job==5;
          float mid=.5*(cabin.x+cabin.y),len=.5*(cabin.y-cabin.x);
          float h=frame.y-frame.x,extent=flank?len:frame.z;
          float depth=flank?frame.z:len;
          vec3 pt=componentP-vec3(frame.w,frame.x,mid);
          vec2 origin=vec2(flank?pt.z:pt.x,pt.y);
          float hand=sign(flank?pt.x:pt.z);
          vec3 face=vec3(normalW.x,0.,normalW.z);
          face/=max(.25,length(face));
          vec3 across=vec3(face.z,0.,-face.x)*(flank?-hand:hand);
          vec2 delta=vec2(dot(-viewDirectionW,across),-viewDirectionW.y)/
            max(.26,abs(dot(viewDirectionW,face)));
          float aa=clamp(pixel*.47,.006,.11);
          // Read through to the far glass, clipped at the roof and lower
          // belt rail. Trucks have a metal bulkhead behind the driver.
          vec2 opposite=origin+2.*depth*delta;
          float aperture=max(abs(opposite.x)-extent+.09,abs(opposite.y-.5*h)-.5*h+.081);
          float back=1.-smoothstep(-aa,aa,aperture);
          if(!flank&&hand>0.&&job!=0&&job!=3&&job!=4)back=0.;
          if(flank){
            float t=clamp(opposite.y/h,0.,1.);
            float z=opposite.x+mid;
            if(coach){
              float post=min(abs(z),abs(abs(z)-mix(.898,.885,t)));
              post=min(post,abs(z-mix(1.966,1.741,t)));
              post=min(post,abs(z-mix(-1.978,-1.894,t)));
              back*=smoothstep(.037,.057+aa,post);
            }else if(compact){
              float jamb=abs(z-mix(-.169,job==4?-.257:-.137,t));
              if(job==4){
                // Blank cargo quarter. Its stiffener is lit only by
                // light from the windscreen and the two passenger doors.
                back*=smoothstep(-1.235,-1.195+aa,z);
                jamb=min(jamb,abs(z-mix(.949,.579,t)));
              }else jamb=min(jamb,abs(z-mix(-1.312,-.814,t)));
              back*=smoothstep(.027,.052+aa,jamb);
            }else back*=smoothstep(.028,.047+aa,abs(fract(opposite.x/1.132+.5)-.5));
          }
          vec3 interior=mix(vec3(.058,.072,.079),vec3(.267,.357,.395),.79*back)*(.28+.72*roadDay);
          float railWash=1.-smoothstep(.04,.579,abs(opposite.y-h+.17));
          if(coach)interior+=vec3(.329,.314,.248)*(.083+.51*cabinNight)*(.54+railWash);
          // Trace the dashboard and overhead tracks at their own depths.
          float controlsZ=compact?(job==4?.657:.554)-mid:len-.49;
          if(!coach){
            // The instrument bezel is recessed into the driver's side
            // cowl. Only reflected light reaches the outer windshield.
            vec2 controls=origin+delta*(flank?frame.z+hand*cabin.w:depth-hand*controlsZ);
            float lateral=flank?controls.x-controlsZ:controls.x+cabin.w;
            float dashY=compact?(job==4?.071:.033):.206;
            vec2 local=vec2(lateral,controls.y-dashY);
            float dash=max(abs(local.x)-(flank?.044:.204),abs(local.y)-.061);
            float wake=(flank||hand>0.)?1.-smoothstep(-aa,aa,dash):0.;
            interior=mix(interior,vec3(.042,.053,.067),wake);
            float sampleX=clamp((local.x+.159)/.039,0.,8.);
            float span=.013+.019*abs(sin(floor(sampleX)*1.41));
            float bar=max((abs(fract(sampleX)-.5)-.266)*.039,abs(local.y+.022)-span);
            float readout=1.-smoothstep(-aa,aa,bar);
            vec3 digits=mix(vec3(.062,.223,.218),vec3(.313,.253,.149),step(6.,sampleX));
            interior+=digits*(.14+.72*readout)*wake*(flank?.32:1.);
          }else{
            // Running rails and the four narrow grip loops line up
            // with the rails at x=±.507 and the pair of door posts.
            vec2 rail=origin+delta*(flank?frame.z-.507:depth-.923);
            float post=abs(abs(rail.x)-(flank?.923:.507));
            float grip=1.-smoothstep(.015,.027+aa,post);
            if(flank){
              grip=max(grip,1.-smoothstep(.011,.025+aa,abs(rail.y-1.203)));
              float drop=clamp((1.203-rail.y)/.183,0.,1.);
              float x=abs(post-.24);
              float strap=max(abs(x-mix(.016,.064,drop))-.009,abs(rail.y-1.1115)-.0915);
              float handle=max(abs(rail.y-1.02)-.016,x-.078);
              float gripLoop=1.-smoothstep(-aa,aa,min(strap,handle));
              interior=mix(interior,vec3(.069,.063,.041),gripLoop*(1.-smoothstep(.014,.043,pixel)));
            }
            interior=mix(interior,vec3(.315,.294,.237),grip);
            float strip=abs(origin.y+delta.y*(flank?depth-.251:depth-1.3)-h+.036);
            interior+=vec3(.67,.662,.531)*(.64+.36*cabinNight)*(1.-smoothstep(.014,.043+aa,strip));
          }
          // Seats and separate headrests are empty. The sight line targets
          // the nearest complete seat, including offset single-seat cabs.
          float backrest=compact?(hand>0.?-.09:job==4?-1.045:-.937):cabin.z;
          float desk=(coach?hand*(cabin.z+.201):backrest)-mid;
          float chairDepth=flank?frame.z-(single?-hand:1.)*cabin.w:depth-hand*desk;
          vec2 chair=origin+delta*chairDepth;
          float acrossSeat=flank?(coach?abs(chair.x+mid)-.201:chair.x+mid)-cabin.z:
            (single?chair.x+cabin.w:abs(chair.x)-cabin.w);
          // Upper seat backs and their separate head restraints.
          if(compact&&flank)acrossSeat=min(abs(acrossSeat+.201),
            abs(chair.x+mid+(job==4?1.045:.937)));
          float shoulder=compact?(job==4?.327:.232):job>=6?.475:coach?.516:.645;
          float seat=max(abs(acrossSeat)-(flank?.079:.206),chair.y-shoulder);
          float rest=max(abs(acrossSeat)-(flank?.057:.128),abs(chair.y-shoulder-.098)-.063);
          rest=max(rest,(abs(acrossSeat)+abs(chair.y-shoulder-.098)-(flank?.104:.164))*.707);
          interior=mix(interior,vec3(.045,.053,.058),1.-smoothstep(-aa,aa,min(seat,rest)));
          // The frost and grit masks use local glass coordinates so
          // they remain seated on each physical window during turns.
          if(closeSkin>0.){
            float unit=mod(-floor(motorLights.y*.5+.25)-1.,64.);
            float sill=1.-smoothstep(.018,.078+.026*wash,seam);
            float buildup=sill*closeSkin*clamp(.62+.26*line+.37*grit,.0,1.);
            vec3 depositTint=unit>=42.?vec3(.347,.205,.102):unit>=21.?vec3(.473,.565,.58):vec3(.174,.226,.242);
            interior=mix(interior,depositTint*(.19+.81*roadDay),buildup*.43);
            if(!flank&&hand<0.&&compact){
              float heat=abs(fract(q.y*17.)-.5);
              float wire=1.-smoothstep(.016,.032+17.*pixel,heat);
              interior=mix(interior,vec3(.102,.066,.043),wire*rail*.51*(1.-smoothstep(.002,.018,pixel)));
            }
          }
          transmitted=mix(transmitted,interior,reach);
        }
        #endif
        float through=(1.-graze)*(1.-.63*seal);
        glazing=glazing*(1.-.52*through)+transmitted*(.91*through);
        roadWindow=vec4(transmitted*transmitted*through,1.-seal*closeSkin);
      }else if(railCoach||railCab){
        ${expressView}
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
    }
  }
#endif
`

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
      float phase=positionUpdated.x<0.?motorPhase.x:motorPhase.y;
      mat2 spin=mat2(cos(phase),sin(phase),-sin(phase),cos(phase));
      positionUpdated.yz=center+spin*(positionUpdated.yz-center);
      normalUpdated.yz=spin*normalUpdated.yz;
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
