import { cabSun, cabExposure, cabContrast } from './cabExposure.ts'
import { gtTrim } from '../workshop/gtTrim.ts'
import { coupeForm, coupeRoll, coupeCarrier, coupeStays, coupeDash } from '../workshop/vesperCockpit.ts'
import { namiForm, namiBolster, namiCover, namiGuides, namiHoop, namiMeter, namiSash } from '../workshop/namiUpholstery.ts'
import { namiFloor, namiRails, namiSquab, namiBack, namiBench, namiMeterY, namiDisplayY } from '../workshop/namiPlan.ts'
import { sojiWindows, sojiShoulder, sojiBack, sojiRack, sojiEntry } from '../workshop/sojiCabin.ts'
import { h82Rails, h82X } from '../workshop/h82Plan.ts'
import { coupeRails } from '../workshop/coupePlan.ts'
import { d2Rails } from '../workshop/d2Plan.ts'
import { micaRails } from '../workshop/micaPlan.ts'
import { micaLoad } from '../workshop/micaCargo.ts'
import { consulRails } from '../workshop/consulPlan.ts'
import { consoleBox, insulation, outsidePlant, haulDistance, haulOpening, haulStays, haulMeter, haulHarness, haulColumn, haulWheel, haulCradle } from '../heavy/drawbarOptics.ts'

// The metallic pass already carries local metres in lumenP. For moving
// road glass alone its second copy can supply a world-oriented offset,
// measured at the vehicle instead of tens of kilometres from the site.
// Forward lighting and every other material retain the standard layout.
export const roadFrame = String.raw`
      #if defined(LUMEN) && defined(MOTOR_TRACTION) && defined(THIN_INSTANCES) && defined(UV1)
        if(uv.y < -9.95 && uv.y > -11.95 && abs(uv.x)>.25 && abs(uv.x)<.5){
          componentP=mat3(finalWorld)*position;
        }
      #endif
`

// These are the bearing points used by glasshouse. Each row describes
// the sill and cant rail in longitudinal, vertical, transverse metres.
// The short rear bay of the two-door carries a blind intake. Keep that
// section in the back-light drawing but omit it from the side openings.
// Shader construction must not pull the mesh builders into the renderer.
type Rail=[number,number,number,number,number,number]
const stations:Rail[][]=[
  [
    [-1.942,.933,.811, -1.112,1.218,.605],
    [-1.012,.88624,.81027, -.776,1.312,.651],
    [-.642,.865,.802, -.552,1.353,.667],
    [1.158,.826,.811, .404,1.301,.616],
  ],namiRails,[
    [-2.017,1.021,.849, -1.896,1.618,.736],
    [-1.277,.98737,.84752, -1.293,1.651,.764],
    [-.111,.928,.839, -.173,1.653,.762],
    [.998,.94991,.83668, .721,1.641,.746],
    [1.307,.968,.839, .903,1.606,.702],
  ], consulRails, micaRails, d2Rails, h82Rails, coupeRails,
]
const vector=(...values:number[])=>'vec'+values.length+'('+values.map(x=>x.toFixed(6)).join(',')+')'
const plans=stations.map((rails,i)=>{
  const a=rails[0],b=rails[rails.length-1]
  const y=Math.min(...rails.map(r=>r[1])),x=Math.max(...rails.map(r=>r[2]))
  const roof=Math.max(...rails.map(r=>r[4])),cap=Math.max(...rails.map(r=>r[5]))
  return 'if(cabinID=='+(i+10)+'){'+
    'sash='+vector(y,roof,x,x-cap)+';ends='+vector(a[0],b[0],a[3],b[3])+';'+
    'screenY='+vector(a[1],b[1],a[4],b[4])+';screenX='+vector(a[2],b[2],a[5],b[5])+';}'
}).join('else ')

// Select by the line of each upright, including the raked C and D posts.
// Use the actual gasket widths of narrow quarter and full door lights.
const sidelights=stations.map((rails,i)=>{
  const panels:string[]=[]
  const span=(a:Rail,b:Rail,k:number)=>Math.hypot(a[k]-b[k],a[k+1]-b[k+1],a[k+2]-b[k+2])
  const height=(p:Rail)=>Math.hypot(p[0]-p[3],p[1]-p[4],p[2]-p[5])
  for(let j=i===0||rails===namiRails||i===3||i===4||i===7?2:1;j<rails.length;j++){
    const a=rails[j-1],b=rails[j]
    const slope=(b[3]-b[0])/(b[4]-b[1])
    const test=j===rails.length-1?'':'if(at.z<'+b[0]+'+(at.y-'+b[1]+')*'+slope.toFixed(6)+')'
    const spanU=(span(a,b,0)+span(a,b,3))*.5,spanV=(height(a)+height(b))*.5
    panels.push(test+'{footL='+vector(...a.slice(0,3))+';footR='+vector(...b.slice(0,3))+';'+
      'railL='+vector(...a.slice(3))+';railR='+vector(...b.slice(3))+';'+
      'opening='+vector(spanU,spanV,spanU<.5?.038:.053,i===3||i===5?.086:.061)+';}')
  }
  return (i===stations.length-1?'':'if(cabinID=='+(10+i)+')')+'{'+panels.join('else ')+'}'
}).join('else ')

// Intersect the opposite leaf, including its changing taper and waist
// height. Correct the coarse box hit twice against the bilinear stamping.
// Solve only one bay, only through nearby glass, and preserve the coarse
// clipping plane at grazing incidence.
const reveal=String.raw`
          float doorCut=1.;
          if(cabinID!=0&&tx<min(ty,tz)+.28&&tx<5.8&&abs(D.x)>.07){
            vec3 at=P+D*tx;
            vec3 footL,footR,railL,railR;
            vec4 opening;
            ${sidelights}
            vec3 raySide=vec3(D.z,D.y,abs(D.x));
            vec3 fromSide=vec3(P.z,P.y,P.x*dir.x);
            // Resolve the laminate's mean 24 mm recess on the local
            // stamping normal, including its inward lean at the roof.
            fromSide+=.024*normalize(cross(railR-railL,railL-footL));
            float v=clamp((at.y-sash.x)/spanY,0.,1.);
            float l=mix(footL.x,railL.x,v),r=mix(footR.x,railR.x,v);
            float u=clamp((at.z-l)/max(.001,r-l),-.15,1.15);
            for(int fit=0;fit<2;fit++){
              vec3 left=mix(footL,railL,v);
              vec3 duSide=mix(footR,railR,v)-left;
              vec3 dvSide=mix(railL-footL,railR-footR,u);
              vec3 outward=cross(duSide,dvSide);
              vec3 gap=fromSide+raySide*tx-(left+u*duSide);
              float den=dot(raySide,outward);
              float dt=den>.001?clamp(-dot(gap,outward)/den,-.34,.34):0.;
              tx=max(.012,tx+dt);
              gap+=raySide*dt;
              vec3 inverseArea=outward/max(.00001,dot(outward,outward));
              u+=dot(cross(gap,dvSide),inverseArea);
              v+=dot(cross(duSide,gap),inverseArea);
              u=clamp(u,-.24,1.24);
              v=clamp(v,-.24,1.24);
            }
            vec2 distanceToSeal=opening.zw-(.5-abs(vec2(u,v)-.5))*opening.xy;
            // A short triangular quarter light can map a ray well
            // beyond the roof to an in-range parameter after clamping.
            // Accept a hit only where the fitted surface meets the ray.
            vec3 onDoor=mix(mix(footL,footR,u),mix(railL,railR,u),v);
            float miss=length(onDoor-(fromSide+raySide*tx));
            doorCut=max(max(distanceToSeal.x,distanceToSeal.y),clamp(12.*(miss-.012),-.138,.138));
          }
`

// Signed U still distinguishes flank and end panes. Fragment work is
// bounded by the visible glass only. All intersections use body metres
// and a single opaque material, including stationary and forward draws.
const aperture = String.raw`
          int job=int(floor(cabKey));
          int cabinID=0;
          #if defined(PORT_FACE) && defined(THIN_INSTANCES) && !defined(CITY_SHAPES)
            // Fitted Y is unoccupied on negative-lot road glass.
            // Do not decode dimensions from an atlas or an apron vehicle.
            if(motorLights.y<0.&&fitted.y>9.5&&fitted.y<17.5)
              cabinID=int(floor(fitted.y+.5));
          #endif
          // The rescue truck has a sealed rear bulkhead immediately
          // behind the second seat row and a removable pump skid.
          bool rescue=cabinID==15;
          bool sumi=cabinID==17;
          bool hauler=cabinID==16;
          bool enclosed=vDiffuseUV.y< -11.03125||rescue||hauler;
          bool pickup=enclosed&&job==4;
          // The licensed saloon runs on the 3.76 m gauge, with a low
          // scuttle and two forward-facing rows instead of a bus cabin.
          bool saloon=cabinID==13;
          bool mica=cabinID==14;
          bool compact=job==0||job==4||saloon||mica||rescue;
          bool coach=job==3&&!saloon&&!rescue;
          bool soji=coach&&enclosed;
          bool riva=job==0&&cabinID==0&&!enclosed;
          bool single=(job==1&&!mica)||job==2||job==5;
          // Sill, head, half-width at sill and narrowing to the roof.
          // Ends are the feet and heads of both end posts, in local Z.
          // Drive is X, seat centre Z, instrument centre Y and bezel Z.
          vec4 sash=vec4(.827,1.346,.815,.148);
          vec4 ends=vec4(-1.992,1.213,-1.112,.464);
          vec4 drive=vec4(-.337,.111,.874,.544);
          float offsetX=0.,floorY=.584;
          if(job==1&&!mica){
            sash=vec4(1.142,2.001,.881,.036);offsetX=.023;
            ends=vec4(.17,1.872,.216,1.699);drive=vec4(-.344,.61,1.255,1.263);
          }else if(job==2){
            sash=vec4(1.241,1.956,.638,.051);offsetX=-.397;
            ends=vec4(.81,2.96,.856,2.674);drive=vec4(0.,1.25,1.354,2.388);
          }else if(coach){
            sash=vec4(.955,2.274,1.008,.061);floorY=.491;
            ends=vec4(-2.519,2.561,-2.173,2.055);drive=vec4(-.506,1.695,1.352,2.144);
          }else if(job==4){
            sash=vec4(.933,1.566,.841,.109);floorY=cabinID==11?${namiFloor}:.624;
            ends=vec4(-2.103,1.385,-1.766,.763);drive=vec4(-.337,.111,.988,.647);
          }else if(job==5){
            sash=vec4(1.32,2.16,1.021,.064);
            ends=vec4(.721,2.988,.767,2.652);drive=vec4(-.398,1.161,1.433,2.364);
          }else if(job>=6){
            // Original utility stock retains its separate cab drawing.
            sash=job==6?vec4(1.238,1.926,.876,0.):vec4(1.538,2.614,.973,0.);
            ends=job==6?vec4(-.5,1.01,-.5,1.01):vec4(.37,2.84,.37,2.84);
            offsetX=job==6?0.:-.107;
            drive=vec4(-.394,job==6?-.159:.718,sash.x+.177,ends.y-.46);
          }
          // The delivery van, staff carrier and short pickup use the
          // same registered running gear but different body stations.
          // Their rear walls are at the actual forward end of the load
          // bay. No optical continuation into a tank or a second row.
          if(enclosed){
            if(job==1){
              ends.xz=vec2(.302);
            }else if(coach){
              ends.xz=vec2(-1.691);
              sash=vec4(.949,2.266,1.007,.06);
            }else if(pickup){
              ends.xz=vec2(-.317);
              sash=vec4(.915,1.657,.838,.108);
            }
          }
          if(hauler){drive=vec4(-.136,1.782,1.44,2.394);offsetX=${h82X.toFixed(6)};}
          if(rescue){drive=vec4(-.438,.756,1.339,1.278);floorY=.711;}
          if(mica){drive=vec4(-.344,.178,1.036,.832);floorY=.584;}
          if(saloon){drive=vec4(-.413,.442,.991,.886);floorY=.484;}
          if(sumi){drive=vec4(-.336,.183,.856,.621);floorY=.55;}
          if(single||job>=6)floorY=sash.x-.071;
          vec4 screenY=vec4(0.),screenX=vec4(0.);
          if(cabinID!=0){${plans}}
          if(riva){
            sash=vec4(.842,1.35,.809,.127);
            ends=vec4(-1.992,1.213,-1.373,.502);
            screenY=vec4(.888,.842,1.337,1.35);
            screenX=vec4(.795,.807,.646,.656);
          }
          if(hauler)floorY=1.113;
          float spanY=sash.y-sash.x;
          // Both derivative frames are centred on the vehicle. A
          // centimetre-wide pixel must resolve the same headrest when
          // the road moves far from the origin. Use physical chord
          // normals here and curved optical normals only for reflection.
          #if defined(LUMEN) && defined(THIN_INSTANCES) && !defined(CITY_SHAPES)
            vec3 localGlass=lumenP;
            vec3 worldGlass=componentP;
          #else
            vec3 localGlass=componentP;
            vec3 worldGlass=vPositionW;
          #endif
          vec3 P=localGlass-vec3(offsetX,0.,0.);
          vec3 eye=-viewDirectionW;
          vec3 dw=dFdx(worldGlass),dl=dFdx(localGlass),du=dFdy(localGlass);
          vec3 nw=cross(dw,dFdy(worldGlass)),nl=cross(dl,du);
          vec3 D=eye;
          if(min(dot(nw,nw),dot(nl,nl))>1.e-19){
            vec3 tw=normalize(dw),tl=normalize(dl);
            nw=normalize(nw);nl=normalize(nl);
            D=tl*dot(tw,eye)+cross(nl,tl)*dot(cross(nw,tw),eye)+nl*dot(nw,eye);
          }
          ${cabSun}
          float aa=clamp(.52*max(length(dl),length(du)),.002,.086);
          bool senTrim=cabinID==11&&aa<.029;
          if(cabinID==11)drive.zw=vec2(${namiMeterY},.622);
          bool rotTrim=cabinID==10&&aa<.029;
          if(rotTrim)drive.zw=vec2(.924,.576);
          vec3 dir=mix(vec3(-1.),vec3(1.),step(vec3(0.),D));
          vec3 inv=dir/max(abs(D),vec3(.0002));
          // Positive exit distances from raked glass to the first trim
          // surface. A high camera can see the floor between empty seats.
          vec2 rake=(ends.zw-ends.xy)/spanY;
          vec2 here=ends.xy+rake*(P.y-sash.x);
          if(cabinID!=0||riva){
            rake=(ends.zw-ends.xy)/(screenY.zw-screenY.xy);
            here=ends.xy+rake*(P.y-screenY.xy);
          }
          float width=sash.z-sash.w*(P.y-sash.x)/spanY;
          vec2 xDen=vec2(D.x,-D.x)+sash.w*D.y/spanY;
          vec2 zDen=(D.zz-rake*D.y)*vec2(-1.,1.);
          vec2 xt=max(vec2(.011),width+.023-vec2(P.x,-P.x))/max(xDen,vec2(.0001));
          vec2 zt=max(vec2(.011),(here-P.z)*vec2(-1.,1.)+.032)/max(zDen,vec2(.0001));
          float tx=min(min(xt.x,xt.y),(.031+sash.z-dir.x*P.x)*abs(inv.x));
          if(soji&&abs(D.x)<.0002)tx=1.e5;
          float endStop=((D.z<0.?ends.x:ends.y)-P.z)*inv.z+.038;
          // A horizontal ray parallel to an end stop cannot strike it.
          // Outside the scuttle the reciprocal guard used to return a
          // negative hit, creating a phantom pane beyond the bonnet.
          if((cabinID!=0||soji||riva)&&(abs(D.z)<.0002||endStop<=0.))endStop=1.e5;
          float tz=min(min(zt.x,zt.y),endStop);
          float ty=((D.y<0.?floorY:sash.y+.021)-P.y)*inv.y;
          ${haulDistance}
          ${reveal}
          float closest=max(.012,min(ty,min(tx,tz)));
          vec3 hit=P+D*closest;
          float exitPane=-1.;
          vec3 cabin=vec3(.04,.054,.064);
          float night=1.-roadDay;
          float lotCode=mod(-floor(motorLights.y*.5+.25)-1.,64.);
          float unit=mod(lotCode,21.);
          vec3 stripTint=coach?vec3(.963,.873,.664):job==0?vec3(.815,.59,.356):
              job==5?vec3(.456,.799,.841):vec3(.721,.76,.804);
          if(cabinID==10)stripTint=vec3(.901,.692,.514);
          if(sumi)stripTint=vec3(.614,.839,.827);
          if(cabinID==11)stripTint=vec3(.843,.738,.629);
          if(cabinID==12)stripTint=vec3(.811,.667,.468);
          if(soji)stripTint=lotCode>=42.?vec3(.954,.781,.573):
            lotCode>=21.?vec3(.721,.934,.921):vec3(.983,.841,.661);
          if(hauler)stripTint=vec3(.806,.708,.535);
          if(rescue)stripTint=vec3(.872,.667,.482);
          if(mica)stripTint=vec3(.682,.872,.815);
          if(saloon)stripTint=vec3(.921,.766,.591);
          vec3 fill=vec3(.31+.69*roadDay)+stripTint*night*(coach?.68:job==0?.19:.081);
          // Parked cars have no cabin lights. The display stage is lit
          // from above on both shifts, including after the sun goes down.
          #ifdef LUMEN
            if(motorLights.x>3.5&&motorLights.y<0.)
              fill=max(fill,vec3(.571,.617,.602));
          #endif
          float bank=1.-smoothstep(.01,.36,sash.y-hit.y);
          if(ty<min(tx,tz)){
            if(D.y>0.){
              float track=abs(hit.x)-(coach?.251:sash.z*.63);
              float shade=1.-smoothstep(.0,.166,abs(track));
              float segment=coach?1.:1.-smoothstep(.217,.233+aa,abs(hit.z-(ends.x+ends.y)*.5));
              float troffer=(1.-smoothstep(.016,.036+aa,abs(track)))*segment;
              float joint=smoothstep(.0,.031+aa,abs(fract(hit.z*.93)-.5));
              cabin=vec3(.127,.148,.157)*fill*(.72+.28*joint);
              cabin+=stripTint*(.54*troffer*joint+.103*shade*segment)*(.23+night*(coach?.88:.41));
            }else{
              float groove=abs(fract(hit.x*(coach?6.:12.))-.5);
              float belt=1.-smoothstep(.008,.019+aa,abs(abs(hit.x)-(coach?.32:.181)));
              cabin=(vec3(.094,.106,.108)*(.72+.28*smoothstep(.01,.19+aa*9.,groove))+
                vec3(.152,.126,.089)*belt)*fill;
            }
          }else{
            bool side=tx<tz;
            float t=clamp((hit.y-sash.x)/spanY,0.,1.);
            float crossbar=side?hit.z:hit.x;
            vec2 span=side?mix(ends.xy,ends.zw,t):vec2(-1.,1.)*(sash.z-sash.w*t);
            float cut=max(max(span.x-crossbar,crossbar-span.y)+.086,
              abs(hit.y-(sash.x+sash.y)*.5)-spanY*.5+(coach?.097:.066));
            float post=2.;
            float returnWidth=job==1?.178:job==2?.141:.193;
            if(single&&!enclosed)cut=max(cut,max(span.x-crossbar,crossbar-span.y)+returnWidth+.061);
            if(cabinID!=0||(riva&&!side)){
              if(side)cut=doorCut;
              else{
                bool back=D.z<0.;
                vec2 railY=back?screenY.xz:screenY.yw;
                vec2 railX=back?screenX.xz:screenX.yw;
                float r=clamp((hit.y-railY.x)/(railY.y-railY.x),0.,1.);
                float rise=back?rake.x:rake.y;
                float edge=sqrt(1.+rise*rise);
                float header=max((railY.x-hit.y)*edge+((saloon||rescue)?.083:.059),
                  (hit.y-railY.y)*edge+((saloon||rescue)?(back?.093:.109):(back?.069:.081)));
                cut=max(header,abs(hit.x)-mix(railX.x,railX.y,r)+.076);
              }
            }else if(soji){
              ${sojiWindows}
            }else if(enclosed){
              if(!side){
                if(D.z<0.)cut=1.;
                else cut=max(cut,abs(hit.x)-mix(coach?.81:pickup?.71:.74,coach?.765:pickup?.57:.682,t));
              }else if(coach){
                // Only the curb wall has moving leaves. The fixed
                // glazing over the far bench has its own three bays.
                if(D.x>0.)post=min(abs(hit.z),abs(abs(hit.z)-.674));
                else post=min(abs(hit.z+.823),abs(hit.z-.326));
                post=min(post,abs(hit.z-1.554));
                float slope=clamp((hit.z-1.554)/.816,0.,1.);
                cut=max(cut,max(1.262-.195*slope-hit.y,hit.z-mix(2.32,1.887,t)));
              }else{
                post=abs(hit.z-(pickup?mix(.901,.437,t):mix(1.218,1.232,t)));
                cut=max(cut,hit.z-(pickup?mix(1.146,.643,t):mix(1.707,1.541,t)));
              }
            }else if(side){
              if(coach){
                post=min(abs(hit.z),abs(abs(hit.z)-mix(.898,.885,t)));
                if(abs(hit.z)<.85){
                  cut=max(cut,.035-abs(hit.y-1.236));
                  cut=max(cut,.031-abs(hit.y-1.992));
                }
                // The far traction stack sits behind the rear upright.
                cut=max(cut,(lotCode>=42.?-1.421:lotCode>=21.?-1.63:-1.528)-hit.z);
                if(abs(hit.z)>.89)cut=max(cut,1.241-hit.y);
                post=min(post,min(abs(hit.z-mix(1.966,1.741,t)),abs(hit.z-mix(-1.978,-1.894,t))));
              }else if(compact){
                post=job==4?abs(hit.z+.149):abs(hit.z+.169);
                if(job==4){
                  post=min(post,abs(hit.z-mix(.949,.636,t)));
                  // The estate has a separate load window aft of the
                  // last door. Follow the sloping rail and lower seal.
                  post=min(post,abs(hit.z+1.258));
                  if(hit.z< -1.258){
                    float u=clamp((hit.z+2.103)/.845,0.,1.);
                    cut=max(cut,max(mix(.953,.943,u)+.061-hit.y,hit.y-mix(1.532,1.566,u)+.069));
                  }
                }else {
                  float stile=mix(-1.312,-1.054,t);
                  post=min(post,abs(hit.z-stile));
                  if(hit.z<stile){
                    float v=clamp((hit.y-.888)/.449,0.,1.);
                    float endZ=mix(-1.992,-1.373,v);
                    float u=clamp((hit.z-endZ)/(stile-endZ),0.,1.);
                    cut=max(cut,max(endZ+.093-hit.z,mix(.888,.842,u)+.061-hit.y));
                    cut=max(cut,hit.y-mix(1.337,1.35,u)+.067);
                  }
                }
              }else{
                float trim=single?returnWidth:.149;
                float jamb=mix(span.x+trim,span.y-trim,.367);
                post=abs(hit.z-jamb);
                if(single)cut=max(cut,.059-post);
              }
            }else if(single){
              if(hit.z<.5*(ends.x+ends.y)){
                if(job==5)cut=1.;
              }else {
                post=abs(hit.x+(job==5?.232*(span.y-returnWidth):0.));
                cut=max(cut,.073-post);
              }
            }
            cut=max(cut,.038-post);
            ${haulOpening}
            float aperture=1.-smoothstep(-aa,aa,cut);
            if(cut<0.&&((compact&&!enclosed)||plantWindow))exitPane=closest;
            float metal=1.-smoothstep(.005,.014+aa,abs(cut-.024));
            float sill=1.-smoothstep(.004,.031+aa,abs(hit.y-sash.x+.039));
            float seatRail=1.-smoothstep(.011,.049+aa,abs(hit.y-sash.x+.127));
            float vent=1.-smoothstep(.017,.066+aa,abs(hit.y-sash.y+.061));
            float rib=1.-smoothstep(.009,.025+aa,abs(fract(crossbar*2.1)-.5));
            cabin=fill*(vec3(.087,.102,.112)*(.79+.3*t)+.061*metal+.072*sill+.036*seatRail);
            cabin+=stripTint*(.046+.134*night)*vent*(coach?1.:.51)*(.85+.15*rib);
            // Far glass picks up cooler skylight above the horizon and
            // darker asphalt below it. The cabin occludes both surfaces.
            vec3 outside=mix(vec3(.158,.177,.181),vec3(.423,.536,.586),
              smoothstep(-.231,.169,eye.y+.037*siteNoise(eye.xz*6.)));
            // During compilation and beyond the thin-pane distance the
            // second window still attenuates the exterior. The sky is
            // visible only above the urban horizon, not behind the seats.
            // Until the paired film is ready or beyond its range, work
            // glass faces the same urban horizon as the passenger fleet.
            if((compact&&!enclosed)||plantWindow||(job==1&&single)){
              float altitude=eye.y+.049*siteNoise(eye.xz*7.);
              vec3 field=mix(vec3(.089,.094,.099),vec3(.173,.181,.184),
                smoothstep(-.147,.061,altitude));
              outside=mix(field,outside*.72,smoothstep(.106,.47,altitude));
            }
            outside*=.154+.846*roadDay;
            if(coach)outside+=vec3(.037,.032,.024)*night;
            ${outsidePlant}
            cabin=mix(cabin,outside,aperture);
            if(!hauler){${insulation}}
            if(enclosed&&!side&&D.z<0.){
              // Ribbed, felt-lined partition and a pair of restraint
              // rails. Only the pickup has a dark, guarded backlight.
              float ribPitch=coach?.282:.213;
              float fold=abs(fract(hit.x/ribPitch)-.5)*ribPitch;
              float raised=1.-smoothstep(.006,.015+aa,fold);
              float track=abs(abs(hit.x)-(coach?.69:pickup?.57:.493));
              float rail=1.-smoothstep(.014,.024+aa,track);
              float stud=abs(fract((hit.y-.109)*5.4)-.5)*.185;
              vec3 board=(coach?vec3(.146,.157,.146):vec3(.073,.096,.11))*(.897+.287*raised);
              board=mix(board,vec3(.273,.277,.261)*(.61+.29*smoothstep(.002,.007+aa,stud)),rail);
              if(pickup){
                vec2 back=abs(hit.xy-vec2(0.,1.381))-vec2(.56,.171);
                float pane=max(max(back.x,back.y),.7071*(back.x+back.y+.047));
                float guard=abs(fract(hit.x/.139+.5)-.5)*.139;
                board=mix(board,vec3(.023,.026,.03),1.-smoothstep(.009,.029+aa,pane));
                board+=vec3(.142,.171,.186)*smoothstep(.006,.018+aa,guard)*(1.-smoothstep(-aa,aa,pane));
              }
              cabin=board*fill;
            }
            cabin+=stripTint*(coach?.314:.047)*(.227+.773*night)*bank;
          }
`

// Intersect the swept backs and separate head restraints, front to
// rear, without assuming that the closest chair is on the camera side.
const chairs = String.raw`
          // The suspension cradle moves the two long cabs' seats
          // into reach of the yoke. The 26 mm gap to the hydraulic
          // pedestal and the continuous web of steel under it stay put.
          if(plantWindow&&job!=1)drive.y=drive.w-.777;
          bool workSeat=plantWindow&&aa<.022;
          float workGrade=workSeat?1.-smoothstep(.006,.022,aa):0.;
          float seatTop=coach?1.48:job==0?1.073:job==4?1.244:sash.y-.219;
          float seatBottom=coach?.977:job==0?.702:job==4?.763:sash.x+.121;
          if(cabinID==11){seatBottom=${namiSquab};seatTop=${namiBack};}
          if(hauler){seatBottom=1.29;seatTop=1.893;}
          if(rescue){seatBottom=1.021;seatTop=1.693;}
          if(mica){seatBottom=.728;seatTop=1.237;}
          if(saloon){seatBottom=.698;seatTop=1.203;}
          if(sumi){seatBottom=.661;seatTop=1.009;}
          bool coachBuilt=cabinID>=10&&cabinID<=12;
          bool passengerTrim=sumi||coachBuilt||(cabinID==0&&compact&&!enclosed);
          float seatRise=seatTop-seatBottom;
          vec3 leather=job==0?vec3(.218,.134,.082):job==4?vec3(.296,.203,.129):
            coach?vec3(.096,.184,.177):vec3(.106,.124,.14);
          if(cabinID==10)leather=rotTrim?vec3(.173,.161,.142):vec3(.281,.164,.109);
          if(cabinID==11)leather=lotCode>=42.?vec3(.337,.208,.139):
            lotCode>=21.?vec3(.247,.28,.297):vec3(.307,.222,.166);
          if(cabinID==12)leather=vec3(.136,.151,.143);
          if(soji)leather=lotCode>=42.?vec3(.214,.124,.086):
            lotCode>=21.?vec3(.102,.149,.18):vec3(.087,.174,.154);
          if(hauler)leather=vec3(.201,.167,.128);
          if(rescue)leather=vec3(.172,.165,.14);
          if(mica)leather=vec3(.121,.178,.184);
          if(saloon)leather=vec3(.299,.151,.093);
          if(sumi)leather=lotCode>=42.?vec3(.179,.167,.148):
            lotCode>=21.?vec3(.131,.154,.179):vec3(.113,.151,.164);
          leather*=.88+.17*fract(unit*.347);
          if(single)leather+=job==1?vec3(.067,.059,.031):
            job==2?vec3(.094,.056,.042):vec3(.029,.057,.086);
          // Keep the hire cab's caulked rear bench and stowable
          // passenger pad separate from the worn driver's surface.
          vec3 cover=leather;
          if(riva)cover=lotCode>=42.?vec3(.168,.098,.067):
            lotCode>=21.?vec3(.087,.127,.169):vec3(.114,.143,.124);
          // All squabs in a cabin have the same datum. Fold the two
          // transverse seats and the two rows into one intersection,
          // including the taller seats above the shuttle wheel wells.
          if(job<6&&D.y<-.018){
            float secondZ=coach?(enclosed?-1.366:-drive.y):(pickup||mica)?drive.y:rescue?-.204:saloon?-1.027:job==4?-.844:-.736;
            float along=single?drive.y+.081:(drive.y+secondZ)*.5;
            float rowGap=single?0.:(drive.y-secondZ)*.5;
            float tBase=(seatBottom+(single?.0495:.0555)-P.y)*inv.y;
            if(ty<min(tx,tz)){
              float mount=single?drive.x:coach?.351:abs(drive.x);
              vec2 p=vec2((single?hit.x:abs(hit.x))-mount,abs(hit.z-along)-rowGap);
              vec2 foot=abs(p)-(coach?vec2(.0955,.158):single?vec2(.209,.189):vec2(.157,.142));
              if(riva)foot=hit.z<-.372?abs(hit.xz-vec2(0.,-.732))-vec2(.5755,.178):
                abs(hit.xz-(hit.x<0.?vec2(-.337,.111):vec2(.372,.224)))-vec2(.142,.1385);
              float block=max(foot.x,foot.y);
              float trim=1.-smoothstep(.004,.011+aa,abs(block-.012));
              cabin*=.49+.51*smoothstep(-.03,.138+aa,block);
              cabin+=vec3(.072,.079,.086)*fill*trim;
            }
            if(tBase>0.&&tBase<closest){
              vec2 p=P.xz+D.xz*tBase;
              vec2 d=vec2(single?p.x-drive.x:abs(p.x)-abs(drive.x),abs(p.y-along)-rowGap);
              vec2 corner=abs(d)-(single?vec2(.257,.227):vec2(.227,.2195));
              if(riva){
                bool bench=p.y<-.372;
                d=bench?p-vec2(0.,-.746):p-(p.x<0.?vec2(-.337,.111):vec2(.372,.224));
                corner=abs(d)-(bench?vec2(.639,.2195):vec2(p.x<0.?.209:.186,.2135));
                if(bench)d.x=abs(d.x)-.315;
              }
              float border=max(max(corner.x,corner.y),.7071*(corner.x+corner.y+.047));
              if(border<aa){
                float stitch=1.-smoothstep(.002,.006+aa,abs(abs(d.x)-.142));
                float side=smoothstep(.115,.166,abs(d.x));
                float roll=1.-smoothstep(-.038,.004,border);
                float pleat=1.-smoothstep(.004,.013+aa,abs(fract(d.y*16.)-.5)*.0625);
                vec3 fabric=riva&&(p.y<-.372||p.x>0.)?cover:leather;
                vec3 cloth=fabric*(.83+.17*roll+.19*side-.093*pleat*(1.-side))+.028*stitch;
                cabin=mix(cabin,cloth*fill,1.-smoothstep(-aa,aa,border));
                if(border<=0.)closest=tBase;
              }
            }
          }
          ${haulCradle}
          // Two seats per row, one seat in offset work cabs. Viewing the
          // same row through successive side windows preserves its depth.
          int seats=single?1:job>=6||pickup||mica?2:4;
          for(int chair=0;chair<4;chair++){
            if(chair>=seats)break;
            bool second=chair>1;
            float front=coach?(second?1.:-1.):1.;
            float z=second?(coach?(enclosed?-1.366:-drive.y):rescue?-.204:saloon?-1.027:job==4?-.844:-.736):drive.y;
            float x=(chair==0||chair==2)?drive.x:-drive.x;
            // The Nami's 60/40 bench folds under the rear deck.
            // Use its actual upper tube for both the pad and its posts.
            if(cabinID==11)seatRise=(second?${namiBench}:seatTop)-seatBottom;
            float lean=(cabinID==11?.128:compact||coach?.079:.069)*front/seatRise;
            if(riva){
              z=second?-.746:chair==0?.111:.224;
              x=second?sign(x)*.315:chair==0?-.337:.372;
              seatRise=second?.315:chair==0?.385:.317;
              lean=(second?.089:chair==0?.086:.074)/seatRise;
            }
            float heel=z-front*(single?.087:cabinID==11?.058:.135);
            vec3 chairP=P-vec3(x,seatBottom,heel);
            vec3 chairD=D;
            chairP.z+=lean*chairP.y;
            chairD.z+=lean*D.y;
            vec3 sense=step(vec3(0.),chairD)*2.-1.;
            vec3 dinv=sense/max(abs(chairD),vec3(.0002));
            for(int part=0;part<2;part++){
              bool rest=part==1;
              vec3 size=rest?vec3(saloon?.163:single?.162:.129,single?.081:.063,.061):
                vec3(saloon?.247:single?.257:.21,seatRise*.5,.065);
              vec3 centre=vec3(0.,rest?seatRise+(single?.056:.098):seatRise*.5,0.);
              // Rear seats sit lower beneath the fastback. Keep the
              // front head pads tucked into the shoulder uprights.
              if(riva){
                // Driver on posts, passenger retracted onto the carrier.
                // The two integral rear rests sit farther outboard than
                // the split in the single bench below them.
                if(rest){
                  centre.y=second?.330:chair==0?.472:.360;
                  if(second)centre.x=sign(x)*.043;
                  size=second?vec3(.156,.059,.069):chair==0?vec3(.126,.063,.065):vec3(.1125,.0585,.065);
                }else{
                  size.x=second?.315:chair==0?.209:.186;
                  size.z=second?.071:.065;
                }
              }else if(sumi){
                if(rest){
                  centre.y-=second?.107:.012;
                  size=vec3(second?.109:.127,second?.049:.067,.065);
                }else if(second){centre.y-=.048;size.y-=.048;}
              }else if(passengerTrim&&rest){
                centre.y-=job==4?.009:.015;
                size=job==4?vec3(.148,.073,.066):vec3(.137,.069,.064);
              }
              ${namiForm}
              ${coupeForm}
              vec3 w=centre-chairP;
              vec3 entry=(w-sense*size)*dinv;
              vec3 exitT=(w+sense*size)*dinv;
              float t=max(entry.x,max(entry.y,entry.z));
              float leave=min(exitT.x,min(exitT.y,exitT.z));
              if(t<=.0||t>=closest||leave<=t)continue;
              vec3 r=chairP+chairD*t-centre;
              ${sojiShoulder}
              bool edge=entry.x>max(entry.y,entry.z);
              float inset=min(size.x-abs(r.x),size.z-abs(r.z));
              float shoulder=max(0.,r.y-size.y+(rest?.022:.048));
              vec3 paddingNormal=vec3(0.);
              if(passengerTrim||workSeat){
                // Intersect only the interval inside this bolster.
                // The crown is rounded on all faces, including its
                // back. Starting from the slab keeps the grazing case
                // bounded. The small shear is the rake of the seat.
                float radius=rest?.042:.047;
                if(workSeat)radius=mix(.019,rest?.041:.056,workGrade);
                vec3 boxCore=size-vec3(radius);
                float stepLength=.897*inversesqrt(dot(chairD,chairD));
                if(bucket||rotTrim)stepLength*=.912;
                float distanceToPad=0.;
                bool wing=riva&&!rest&&!second;
                if(wing)stepLength*=.917;
                for(int i=0;i<5;i++){
                  ${namiBolster}
                  ${coupeRoll}
                  if(wing)boxCore.x=size.x-radius-.036*smoothstep(.18,.5,r.y/seatRise);
                  vec3 cut=max(vec3(0.),abs(r)-boxCore);
                  distanceToPad=length(cut)-radius;
                  if(distanceToPad<.00082)break;
                  t+=stepLength*distanceToPad;
                  r=chairP+chairD*t-centre;
                }
                ${namiBolster}
                  ${coupeRoll}
                if(wing)boxCore.x=size.x-radius-.036*smoothstep(.18,.5,r.y/seatRise);
                vec3 delta=r-clamp(r,-boxCore,boxCore);
                if(t>=min(leave,closest)||length(delta)>radius+.0016)continue;
                paddingNormal=normalize(delta+1.e-8);
                inset=min(size.x-abs(r.x),size.z-abs(r.z));
              }else if(abs(r.x)+shoulder>size.x+.0015&&r.z*front>-.045)continue;
              float seamX=abs(abs(r.x)-size.x*.717);
              float stitch=1.-smoothstep(.002,.006+aa,seamX);
              float bolster=smoothstep(.54,.904,abs(r.x)/size.x);
              float roll=smoothstep(.0,.035,r.y+size.y);
              float ribs=1.-smoothstep(.031,.105+aa*12.,abs(fract(r.y*12.+.5)-.5));
              vec3 cloth=leather;
              if(riva&&chair>0)cloth=cover;
              vec3 upholstery=cloth*(.75+.25*roll)*(edge?.76:1.);
              upholstery*=.66+.34*smoothstep(-size.y,size.y,r.y);
              if(!sumi&&!senTrim&&!rotTrim&&!rest){
                upholstery+=.034*stitch+.026*bolster-.019*ribs*(1.-bolster);
                if(r.z*front<-.061){
                  float zipper=1.-smoothstep(.004,.008+aa,abs(r.y+.038));
                  upholstery=mix(vec3(.074,.092,.098)+.035*zipper,upholstery,bolster);
                }
                if(coach)upholstery+=vec3(.117,.101,.048)*smoothstep(size.y-.099,size.y-.041,r.y);
                if(single){
                  float yoke=1.-smoothstep(.015,.028+aa,abs(r.y-size.y+.055));
                  float saddle=1.-smoothstep(.011,.021+aa,abs(abs(r.x)-.171));
                  float belt=1.-smoothstep(.019,.029+aa,abs(r.x+.47*r.y+.019));
                  upholstery+=vec3(.128,.091,.041)*yoke+.051*saddle;
                  if(r.z>.05)upholstery=mix(upholstery,vec3(.083,.094,.097),.94*belt);
                }
                if(saloon){
                  float folded=1.-smoothstep(.002,.006+aa,abs(abs(r.x)-.187));
                  float flutes=1.-smoothstep(.002,.008+aa,abs(fract((r.x+.029)*17.)-.5)/17.);
                  float pad=1.-smoothstep(.127,.176,abs(r.x));
                  upholstery+=.089*folded-.037*pad*flutes;
                  if(second&&r.y>.106)upholstery+=vec3(.032,.017,.008)*pad;
                }else if(cabinID==12){
                  // Reinforced upper bolster and the web loop that
                  // releases the split back to load the cargo bed.
                  float loop=max(abs(abs(r.x)-.126)-.026,abs(r.y-size.y+.053)-.031);
                  float seam=1.-smoothstep(.003,.011+aa,abs(r.y-.094));
                  upholstery*=.86+.14*step(.094,r.y);
                  upholstery+=.044*seam;
                  if(second&&r.z<-.06)upholstery+=vec3(.337,.191,.052)*(1.-smoothstep(-aa,aa,loop));
                }else if(cabinID==10){
                  float piping=1.-smoothstep(.002,.009+aa,abs(seamX-.016));
                  upholstery+=vec3(.128,.112,.093)*piping;
                }else if(job==4&&cabinID==0){
                  // Contrast piping follows the bolster. The central
                  // dressed panel has pressed seams and a headrest join.
                  vec2 uv=(r.xy+.03)*vec2(12.,7.);
                  float fold=abs(fract(uv.x+abs(uv.y-.69))-.5);
                  float welt=1.-smoothstep(.005,.025+aa,abs(seamX-.022));
                  upholstery*=1.-.158*(1.-smoothstep(.012,.071+aa*11.,fold))*
                    (1.-bolster)*(1.-smoothstep(.006,.052,aa));
                  upholstery+=vec3(.081,.057,.034)*welt;
                }
              }else if(!senTrim&&!rotTrim)upholstery*=.84+.21*smoothstep(-.01,.02,inset+size.y-abs(r.y));
              ${sojiBack}
              ${namiCover}
              ${coupeCarrier}
              ${gtTrim}
              if(passengerTrim){
                if(riva){
                  // Reinforced binding on the outside of the tall chair.
                  // A parked black web passes through the high loop. The
                  // service portion below the rear split folds forward.
                  float height=r.y+size.y;
                  float h=height/seatRise;
                  float hand=sign(x);
                  float edgeX=second?.255:chair==0?.132:.119;
                  float edgePos=abs(r.x)-edgeX+.019*smoothstep(.61,.97,h);
                  if(!rest){
                    float frontFace=smoothstep(.016,.057,r.z);
                    float upper=1.-smoothstep(-.012,.008+aa,edgePos);
                    if(!second)upholstery=mix(vec3(.049,.057,.064),upholstery,upper*frontFace);
                    float welt=1.-smoothstep(.001,.004+aa,abs(edgePos));
                    float inset=1.-smoothstep(.001,.005+aa,abs(edgePos+.016));
                    upholstery+=.037*welt*frontFace-.024*inset*frontFace;
                    if(second){
                      float arm=max(abs(x+r.x)-.091,abs(height-.174)-.109);
                      float slit=1.-smoothstep(.001,.005+aa,abs(arm));
                      upholstery*=1.-.404*slit;
                      float tab=max(abs(x+r.x)-.041,abs(height-.254)-.011);
                      upholstery=mix(upholstery,vec3(.064,.072,.076),1.-smoothstep(-aa,aa,tab));
                    }
                    float outside=second?mix(.185,.242,h):
                      mix(size.x-.020,chair==0?.159:.139,h);
                    float web=abs(hand*r.x-outside);
                    float parked=(1.-smoothstep(.012,.023+aa,web))*frontFace;
                    float buckle=max(web-.032,abs(height-seatRise+.026)-.012);
                    float clip=(1.-smoothstep(-aa,aa,buckle))*frontFace;
                    upholstery=mix(upholstery,vec3(.022,.027,.031),parked);
                    upholstery=mix(upholstery,vec3(.137,.143,.137),clip);
                  }else{
                    float seam=abs(r.y+size.y*.397);
                    float binding=1.-smoothstep(.001,.005+aa,seam);
                    upholstery*=.88+.19*smoothstep(-.036,.02,r.y)-.19*binding;
                    if(second)upholstery*=1.-.31*smoothstep(.093,.155,abs(r.x));
                  }
                }else if(!sumi&&!coachBuilt){
                  // Dark contract cloth with a double lapped bolster.
                  // The estate has a stitched suede cap on the crown.
                  float welt=abs(r.x)-(rest?.74:.708)*size.x+.043*r.y;
                  float crown=1.-smoothstep(-.009,.008+aa,welt);
                  vec3 edging=job==4?vec3(.124,.089,.066):vec3(.058,.088,.106);
                  upholstery=mix(edging,upholstery,crown);
                  upholstery+=.058*(1.-smoothstep(.001,.003+aa,abs(abs(welt)-.004)));
                  if(rest)upholstery*=.82+.22*smoothstep(-.045,.032,r.y);
                }
                // The facing changes continuously over the pad. Occlusion
                // sits beneath the wing and at the piping, with a sheen
                // from the clerestory across the upper grain.
                float shoulderLight=max(0.,dot(paddingNormal,vec3(-.477,.717,.507)));
                float flex=abs(dot(paddingNormal,D));
                float trim=pow(1.-min(1.,flex),2.);
                float shadow=second?.683:.951;
                float nip=rest?.038:.016;
                float welting=1.-smoothstep(.001,.005+aa,abs(r.z-nip));
                float land=1.-smoothstep(.041,.052,abs(r.z));
                upholstery*=shadow*(.514+.745*shoulderLight+.126*flex);
                if(!senTrim&&!rotTrim)upholstery*=1.-.477*welting*land;
                upholstery+=shadow*(.072*trim+.121*pow(shoulderLight,9.));
              }
              ${haulHarness}
              if(compact&&cabinID!=15){
                // Mask daylight by the roof and beltline. Work from the
                // seat hit, not from the camera. At the crown of a pad
                // there is very little sky above the window header.
                vec3 point=P+D*t;
                float settle=clamp((point.y-sash.x)/spanY,0.,1.);
                float headroom=max(.0,sash.y-point.y);
                float toSide=max(.048,sash.z-sash.w*settle-abs(point.x));
                float toEnd=max(.093,min(ends.w-point.z,point.z-ends.z));
                float sideSky=headroom*inversesqrt(headroom*headroom+toSide*toSide);
                float endSky=headroom*inversesqrt(headroom*headroom+toEnd*toEnd);
                float sill=smoothstep(-.224,.057,point.y-sash.x);
                float exposure=.39+.168*sideSky+.249*endSky+.128*sill;
                // Glazed touring roof admits another lobe of light.
                if(job==4&&cabinID!=12)exposure+=.104;
                upholstery*=mix(1.,exposure,roadDay);
                ${cabExposure}
              }
              cabin=upholstery*fill+stripTint*(.014+.06*float(coach))*night;
              closest=t;
            }
            if(rotTrim||(riva&&chair>0))continue;
            if(passengerTrim){
              // Round uprights through the shoulder. A single planar
              // strip disappears when a seat is seen directly in profile.
              float drop=sumi&&second?.096:0.;
              float rise=seatRise-drop;
              float rail=mix(-.062,.062,step(.0,chairP.x));
              float direction=max(1.e-5,dot(chairD.xz,chairD.xz));
              for(int rod=0;rod<2;rod++){
                vec2 o=chairP.xz-vec2(rod==0?rail:-rail,0.);
                float t=-dot(o,chairD.xz)/direction;
                if(t<.0||t>closest+.016)continue;
                vec2 c=o+chairD.xz*t;
                float cut=.0105*.0105-dot(c,c);
                if(cut<=.0)continue;
                t-=sqrt(cut/direction);
                float k=chairP.y+chairD.y*t-rise;
                if(k< -.036||k>.053||t<=.0||t>=closest)continue;
                vec2 n=normalize(o+chairD.xz*t+1.e-8);
                float glint=pow(max(0.,dot(n,vec2(.558,.829))),6.);
                cabin=(vec3(.126,.146,.159)+.35*glint)*fill;
                closest=t;
              }
            }else if(!single && abs(D.z)>.06) {
              float neck=(z-.208*front-P.z)/D.z;
              vec2 a=P.xy+D.xy*neck-vec2(x,seatTop-(sumi&&second?.096:0.));
              if(neck>0.&&neck<closest&&abs(a.y-.026)<.043&&abs(abs(a.x)-.057)<.012){
                cabin=vec3(.297,.316,.307)*fill;
                closest=neck;
              }
            }
          }
`

// The windshield sees the dark rear of the binnacle and the driver
// sees the dials. The air-return grille lies on top of the cross beam.
const controls = String.raw`
          if(!coach){
            vec3 qd=P-vec3(0.,drive.z-.108,drive.w+.238);
            vec3 bounds=vec3(sash.z-(single?.183:.108),.122,.174);
            vec3 nearT=(-bounds*dir-qd)*inv,farT=(bounds*dir-qd)*inv;
            float t=max(nearT.x,max(nearT.y,nearT.z));
            if(t>.0&&t<closest&&min(farT.x,min(farT.y,farT.z))>t){
              vec3 d=qd+D*t;
              bool top=nearT.y>max(nearT.x,nearT.z);
              float drain=abs(abs(d.x)-.65*bounds.x);
              float slotCut=max(drain-.119,abs(d.z)-.046);
              float slots=1.-smoothstep(.002,.007+aa,abs(fract(d.z*49.)-.5)*.02);
              float panel=1.-smoothstep(.002,.009+aa,abs(abs(d.x)-bounds.x*.434));
              cabin=fill*(top?vec3(.123,.149,.157):vec3(.074,.087,.089))*(1.-.38*panel);
              if(top)cabin*=1.-(.26+.32*slots)*(1.-smoothstep(-aa,aa,slotCut));
              closest=t;
            }
            // Shrouded instrument pod. A crew truck carries a warm
            // auxiliary screen, the refrigerator a blue return gauge.
            vec3 meter=vec3(drive.x,drive.z,drive.w);
            vec3 size=vec3(.21,.081,.065);
            nearT=(meter-P-size*dir)*inv;farT=(meter-P+size*dir)*inv;
            t=max(nearT.x,max(nearT.y,nearT.z));
            vec3 phosphor=(job==1&&!mica)||job==2?vec3(.65,.33,.103):
              job==5?vec3(.139,.446,.733):vec3(.129,.497,.436);
            if(rotTrim)phosphor=vec3(.465,.327,.189);
            if(t>.0&&t<closest&&min(farT.x,min(farT.y,farT.z))>t){
              vec3 d=P+t*D-meter;
              vec2 m=d.xy;
              float bevel=max(max(abs(m.x)-.193,abs(m.y)-.068),abs(m.x)+abs(m.y)-.233);
              float face=1.-smoothstep(-aa,aa,bevel);
              cabin=mix(vec3(.146,.162,.169),vec3(.052,.064,.069),face)*fill;
              if(senTrim){
                // A recessed dial behind the rolled lip of the hood,
                // including the visible metal joint at its inboard heel.
                float edge=abs(d.y-.042+.056*abs(d.z-.049)*9.);
                vec3 hood=vec3(.073,.082,.093)+.181*(1.-smoothstep(.001,.006+aa,edge));
                cabin=mix(hood,vec3(.045,.05,.057),face)*fill;
              }
              if(rotTrim){
                float lid=abs(d.y-.044+.198*(d.z-.059));
                float edge=1.-smoothstep(.001,.006+aa,lid);
                vec3 cowl=vec3(.067,.077,.087)+.14*edge;
                cabin=mix(cowl,vec3(.029,.031,.034),face)*fill;
              }
              if(d.z<-.061){
                // Two swept dials share a knurled bezel. Small ticks
                // disappear before aliasing when the car pulls away.
                vec2 gauge=vec2(abs(m.x)-.109,m.y+.006);
                float radius=length(gauge);
                float line=abs(radius-.041);
                float arc=(1.-smoothstep(.002,.006+aa,line))*smoothstep(-.035,-.02,gauge.y);
                float needle=max(abs(gauge.x+.51*gauge.y)-.003,abs(gauge.y-.012)-.024);
                float readout=max(abs(m.x)-.041,abs(m.y-.001)-.018);
                float digits=1.-smoothstep(.003,.005+aa,abs(fract(m.x*59.)-.5)*.017);
                float pixels=digits*(1.-smoothstep(-aa,aa,readout));
                cabin+=phosphor*face*(rotTrim?.031+.483*arc+.312*pixels:.193+arc+.7*pixels);
                cabin+=vec3(.67,.16,.054)*(rotTrim?.411:1.)*(1.-smoothstep(-aa,aa,needle));
              }
              closest=t;
            }
            // Inclined, flattened steering hoop. The roll angle changes
            // screen size, never the dimensions of the steering column.
            float stem=plantWindow?(job==1?.132:.184):single?.106:.174;
            vec3 centre=vec3(drive.x,drive.z+(single?.085:-.053),drive.w-stem);
            vec3 delta=P-centre;
            ${haulColumn}
            float tilt=senTrim?.313:.19;
            float den=D.z-tilt*D.y;
            float wT=abs(den)>.03?(tilt*delta.y-delta.z)/den:-1.;
            if(wT>0.&&wT<closest){
              vec2 r=delta.xy+wT*D.xy;
              vec2 k=abs(r);
              float rimShape=max(max(k.x-.151,k.y-.108),(k.x+k.y-.202)*.7071);
              if(workSeat){
                vec2 lip=k-vec2(.062,.019);
                float returnEdge=length(max(lip,vec2(0.)))+min(max(lip.x,lip.y),.0)-.089;
                rimShape=mix(rimShape,returnEdge,workGrade);
              }
              float rim=abs(rimShape)-.017;
              float hub=max(k.x-.069,k.y-.047);
              float spoke=max(abs(r.y+.233*k.x)-.014,k.x-.141);
              float knee=max(abs(k.x+.53*r.y)-.014,abs(r.y+.068)-.042);
              float contour=min(min(rim,hub),min(spoke,knee));
              if(contour<aa){
                vec3 wheel=vec3(.045,.053,.058);
                if(spoke<0.||knee<0.)wheel=vec3(.228,.24,.241);
                if(rim<0.)wheel=vec3(.076,.081,.086)*(.94+.29*clamp(-rimShape/.017,-1.,1.));
                if(hub<0.)wheel=vec3(.094,.112,.117)+.043*step(abs(r.x),.03);
                wheel+=phosphor*.41*(1.-smoothstep(.003,.009+aa,length(vec2(k.x-.096,r.y+.021))));
                ${haulWheel}
                cabin=mix(cabin,wheel*fill,1.-smoothstep(-aa,aa,contour));
                closest=wT;
              }
            }
            ${namiHoop}
            // Centre stack and mounted job terminal. The first two
            // service positions retain a visible red isolation switch.
            vec3 terminal=vec3(single?drive.x+.329:0.,drive.z+(single?.066:-.036),drive.w+.017);
            size=vec3(job==2?.098:.121,single?.097:.081,.049);
            if(plantWindow&&job==2){
              terminal+=vec3(.0,.035,.092);
              size.y+=.035;
            }
            if(senTrim){
              terminal=vec3(.173,${namiDisplayY},.706);
              size=vec3(.157,.078,.047);
            }
            nearT=(terminal-P-size*dir)*inv;farT=(terminal-P+size*dir)*inv;
            t=max(nearT.x,max(nearT.y,nearT.z));
            if(t>0.&&t<closest&&min(farT.x,min(farT.y,farT.z))>t){
              vec3 v=P+D*t-terminal;
              float face=1.-smoothstep(-aa,aa,max(abs(v.x)-size.x+.019,abs(v.y)-size.y+.014));
              float row=1.-smoothstep(.004,.009+aa,abs(fract(v.y*32.)-.5)*.03125);
              cabin=vec3(.082,.105,.115)*fill;
              if(senTrim&&v.z>-.046){
                float lip=1.-smoothstep(.002,.008+aa,abs(v.z+.031));
                cabin=vec3(.054,.063,.072)*fill+.134*lip*fill;
              }
              ${haulMeter}else{
                ${coupeDash}${namiMeter}cabin+=phosphor*(v.z<-.048?.27+.34*row:.064)*face;
                if((job==1&&!mica)||job==2)cabin+=vec3(.551,.076,.02)*(1.-smoothstep(.013,.018+aa,length(v.xy-vec2(.061,.046))));
              }
              closest=t;
            }
          }
`

// The feeder is bidirectional. At both ends passengers look into
// the vestibule through a double row of rails and strap handles.
const vestibule = String.raw`
          if(coach){
            for(int i=0;i<2;i++){
              float u=i==0?-.507:.507;
              // Vertical poles, slung handles, horizontal support and
              // the fitted request-stop box beside each pair of doors.
              float t=(u-P.x)*inv.x;
              if(t>.0&&t<closest){
                vec3 p=P+D*t;
                float dz=abs(abs(p.z)-(enclosed?.674:.923));
                float pole=dz-.024;
                float track=max(abs(p.y-2.167)-.02,abs(p.z)-1.91);
                float loop=max(abs(abs(dz-.24)-mix(.016,.064,clamp((2.167-p.y)/.183,0.,1.)))-.009,
                  abs(p.y-2.0755)-.0915);
                float hand=max(abs(p.y-1.984)-.016,abs(dz-.24)-.074);
                float pad=max(dz-.069,abs(p.y-1.267)-.124);
                float outside=min(min(pole,track),min(min(loop,hand),pad));
                if(outside<aa){
                  vec3 fitting=vec3(.073,.066,.057)*fill;
                  if(track<=.0||pole<=.0){
                    float catchlight=1.-smoothstep(.003,.012+aa,min(abs(track+.009),abs(pole+.014)));
                    fitting=vec3(.368,.306,.198)*fill+stripTint*catchlight*.176;
                  }
                  if(pad<.0){
                    fitting=vec3(.063,.071,.079)*fill;
                    fitting+=vec3(.226,.512,.384)*(1.-smoothstep(.018,.032+aa,length(vec2(dz,p.y-1.293))));
                    fitting+=vec3(.548,.119,.025)*(1.-smoothstep(.004,.018+aa,abs(p.y-1.202)));
                  }
                  cabin=mix(cabin,fitting,1.-smoothstep(-aa,aa,outside));
                  closest=t;
                }
              }
              // Edge-on rails in the end glass and a lit route strip
              // viewed across the vehicle in the roof of the saloon.
              float side=i==0?-1.:1.;
              t=((enclosed?.674:.923)*side-P.z)*inv.z;
              if(t>.0&&t<closest){
                vec2 a=P.xy+D.xy*t;
                float pole=abs(abs(a.x)-.507);
                float crossbar=max(abs(a.y-2.133)-.026,abs(a.x)-.512);
                float edge=min(crossbar,pole-.021);
                if(edge<aa){
                  cabin=mix(cabin,vec3(.354,.297,.188)*fill,1.-smoothstep(-aa,aa,edge));
                  closest=t;
                }
              }
              t=(.764*side-P.x)*inv.x;
              if(t>.0&&t<closest){
                vec2 p=P.zy+D.zy*t;
                float rack=max(abs(abs(p.x)-1.565)-.529,abs(p.y-1.928)-.107);
                float slot=abs(fract(p.x/.174)-.5)*.174;
                ${sojiRack}
                else if(rack<=aa){
                  vec3 map=vec3(.086,.112,.127);
                  map+=vec3(.252,.552,.51)*(1.-smoothstep(.004,.011+aa,abs(p.y-1.944)));
                  map+=stripTint*(1.-smoothstep(.011,.022+aa,length(vec2(slot,p.y-1.944))));
                  map+=vec3(.243,.214,.186)*(1.-smoothstep(.006,.016+aa,abs(p.y-1.827)));
                  cabin=mix(cabin,map,1.-smoothstep(-aa,aa,rack));
                  closest=t;
                }
              }
            }
          }
`

// A single optical layer remains in the metal draw. Its transmission
// contains the interior and a small buried reflection. Lumen adds the
// environment and glare through kind 2 in the regular lighting pass.
export const roadGlass = String.raw`
        #ifdef LUMEN
          float roadDay=smoothstep(-.109,.183,paneSun.y);
        #else
          float roadDay=portStar.w>.5?smoothstep(-.109,.183,portStar.y):1.;
        #endif
        float cabinNight=1.-roadDay;
        bool lineBus=cabKey>=3.&&cabKey<4.;
        bool flank=vDiffuseUV.x<0.;
        float reach=1.-smoothstep(.039,.173,pixel);
        vec3 transmitted=mix(vec3(.051,.073,.081),vec3(.137,.171,.183),roadDay);
        vec3 salesGlass=vec3(0.);
        if(lineBus)transmitted+=vec3(.139,.128,.096)*cabinNight;
        #ifdef MOTOR_TRACTION
        if(reach>0.){
          ${aperture}
          ${micaLoad}
          ${chairs}
          ${controls}
          ${namiGuides}
          ${coupeStays}
          ${consoleBox}
          ${haulStays}
          ${vestibule}
          ${sojiEntry}
          // Interior mirror on the roof bracket. Its reflection is
          // deliberately dimmer than the clear portion of the rear glass.
          if(compact){
            float mirrorZ=cabinID!=0?ends.w-.034:job==0?.521:.819;
            float t=(mirrorZ-P.z)*inv.z;
            if(t>.0&&t<closest){
              vec2 a=P.xy+D.xy*t-vec2(0.,cabinID!=0?screenY.w-.091:job==0?1.208:1.496);
              float pad=max(abs(a.x)-.119,abs(a.y)-.04);
              float stalk=max(abs(a.x)-.017,abs(a.y-.083)-.061);
              if(senTrim){
                // The tapered glass and dark back share a rolled edge.
                // The small cast socket flares where it meets the roof.
                float v=a.y+.017*a.x;
                vec2 d=abs(vec2(a.x,v))-vec2(.106+.125*v,.025);
                pad=length(max(d,vec2(0.)))+min(max(d.x,d.y),0.)-.012;
                float stem=max(abs(a.x+.01)-.009,abs(v-.072)-.047);
                float foot=max(abs(a.x+.01)-.021-.49*(v-.083),abs(v-.094)-.019);
                stalk=min(stem,foot);
              }
              float mirror=min(pad,stalk);
              vec3 back=vec3(.067,.071,.084)*fill;
              if(senTrim){
                float rim=1.-smoothstep(.0008,.0023+aa,abs(pad+.003));
                back+=vec3(.072,.074,.076)*rim*fill;
                if(D.z>0.){
                  float sky=smoothstep(-.009,.023,a.y+.048*a.x);
                  vec3 silver=mix(vec3(.073,.093,.098),vec3(.154,.189,.193),sky);
                  back+=silver*(1.-smoothstep(-.007-aa,-.004+aa,pad));
                }
              }else if(D.z>0.)back+=vec3(.116,.149,.168)*(1.-smoothstep(-.014,-.003+aa,pad));
              cabin=mix(cabin,back,1.-smoothstep(-aa,aa,mirror));
              if(mirror<.0)exitPane=-1.;
            }
          }
          #if defined(LUMEN) && defined(THIN_INSTANCES) && defined(PORT_FACE) && !defined(CITY_SHAPES)
            ${namiSash}
            // Keep the actual depth and illumination of every seat,
            // upright and instrument. Only a clear ray exiting the far
            // leaf admits the street, sky or a passing car behind it.
            if(abs(fitted.x-319.)<.25 && exitPane>0. && closest>=exitPane &&
                seam>.013 && reach>.56 && seal<.31)discard;
          #endif
          if(closeSkin>0.){
            // The heating grid and the unswept corners stay fixed in
            // laminate coordinates as the cabin shifts beneath them.
            float edgeSoil=1.-smoothstep(.012,.077+.041*wash,seam);
            bool frontGlass=!flank&&P.z>.5*(ends.x+ends.y);
            float corners=0.;
            if(frontGlass){
              float u=single&&!enclosed?q.x:fract(q.x*2.);
              vec2 arc=vec2((u-.142)*.91,1.064-q.y);
              corners=.23*smoothstep(.785,.997,length(arc))+.135*smoothstep(.875,.994,q.y);
            }
            bool display=motorLights.x>3.5&&motorLights.y<0.;
            float buildup=(edgeSoil+.64*corners)*closeSkin*clamp(.54+.26*line+.37*grit,.0,1.);
            if(display)buildup*=.124;
            vec3 dust=lotCode>=42.?vec3(.349,.228,.126):
              lotCode>=21.?vec3(.421,.514,.531):vec3(.176,.213,.221);
            cabin=mix(cabin,dust*(.23+.77*roadDay),buildup*.49);
            if(!flank&&!frontGlass&&compact){
              // An approximately 1 mm heater ribbon in the rear leaf.
              // Integrate subpixel copper into the glass as it recedes,
              // retaining the two collector bars and terminal tabs.
              float heat=abs(fract(q.y*17.)-.5);
              float wire=(1.-smoothstep(.009,.022+8.5*pixel,heat))*min(1.,.0021/pixel);
              float border=min(q.x,1.-q.x);
              float bus=1.-smoothstep(.0023,.0056+pixel,abs(border-.055));
              float heatBand=smoothstep(.129,.141+pixel,q.y)*(1.-smoothstep(.835,.849+pixel,q.y));
              float circuit=max(wire*smoothstep(.05,.057+pixel,border),bus)*heatBand;
              float terminal=1.-smoothstep(.006,.011+pixel,
                max(abs(border-.055),.421*abs(q.y-.252)));
              cabin=mix(cabin,vec3(.143,.09,.053),max(circuit*.571,terminal*.79)*closeSkin);
            }
            if(motorLights.y<0.){
              // Screen-printed ceramic dots soften the line between the
              // enamel border and the transparent laminate. Resolve two
              // staggered rows at arm’s reach, then their average coverage.
              float border=1.-smoothstep(.018,.027+pixel,seam);
              float row=smoothstep(.017,.024+pixel,seam)*(1.-smoothstep(.036,.044+pixel,seam));
              vec2 tile=q*vec2(flank?102.:163.,47.);
              tile.x+=mod(floor(tile.y),2.)*.5;
              float d=length(fract(tile)-.5);
              float dotMask=1.-smoothstep(.22,.311+min(.22,43.*pixel),d);
              float fade=1.-smoothstep(.0019,.0061,pixel);
              float frit=max(border,row*mix(.193,dotMask,fade));
              cabin=mix(cabin,vec3(.029,.036,.043),frit*.87*closeSkin);
            }
            // A reflected instrument brow, with the side and rear panes
            // kept clear. Its offset follows the eye at a shallower depth.
            if(frontGlass&&!coach){
              vec2 local=vec2(P.x-drive.x,P.y-drive.z-.038)+.146*D.xy;
              float lip=1.-smoothstep(.031,.077+aa,abs(local.y));
              lip*=1.-smoothstep(.124,.231+aa,abs(local.x));
              cabin+=(rotTrim?vec3(.043,.027,.021):vec3(.034,.111,.123))*lip*(.31+.69*night);
            }
          }
          // At eye level the inboard door cap hides the very bottom of
          // the far pane. It is anchored in metres, independent of how
          // many triangles the screen or its two adjacent windows use.
          if(job<6){
            float kick=clamp((P.y-sash.x)/spanY,0.,1.);
            float hood=1.-smoothstep(.021,.089+aa,1.-kick);
            float base=1.-smoothstep(.049,.177+aa,kick);
            float recess=1.-smoothstep(.028,.131+aa,closest);
            float hard=flank?.21:coach?.34:.29;
            cabin*=1.-hard*base-.134*hood;
            cabin*=1.-.233*recess;
            if(job==4&&cabinID!=12){
              // Diffuse skylight entering through the panoramic glass
              // follows the seat position under the opening.
              vec3 seat=P+closest*D;
              float roofLight=1.-smoothstep(.47,.823,abs(seat.x));
              roofLight*=1.-smoothstep(.731,1.271,abs(seat.z+.387));
              cabin+=(senTrim?vec3(.035,.031,.027):vec3(.064,.078,.082))*roofLight*roadDay*smoothstep(.865,1.244,seat.y);
            }
            if(!flank&&!coach&&P.z>(ends.x+ends.y)*.5){
              // A reflected dash pad and stitched upper eyebrow. Their
              // image slides across the pane as the observer moves.
              float rayDepth=max(.104,P.z-drive.w);
              vec2 dash=P.xy-vec2(drive.x,drive.z)+D.xy*(.218+.321*rayDepth);
              float visor=dash.y-.091+.243*abs(dash.x);
              float cap=1.-smoothstep(.021,.049+aa,abs(visor));
              float seamLight=1.-smoothstep(.003,.011+aa,abs(visor-.024));
              float reachX=1.-smoothstep(.176,.261+aa,abs(dash.x));
              cabin+=vec3(.042,.066,.078)*reachX*(cap+.766*seamLight)*(.331+.669*roadDay);
            }
          }
          #ifdef DEALER_FLOOR
            // The glass and enamel see the same surveyed luminaire,
            // including above and behind the camera. The curvature is
            // optical. Door posts, guides and the cabin stay on the chord.
            if(motorLights.y<0.&&motorLights.x>3.5&&cabinID>=10&&
              cabinID!=16&&dot(nl,nl)>.92){
              vec3 face=dot(nl,D)<0.?nl:-nl;
              vec3 curve=vec3(P.x*.062,(P.y-1.07)*.097,P.z*.013);
              vec3 rayOut=reflect(D,normalize(face+curve));
              float gap=showSourceHeight(cabinID)-P.y;
              if(rayOut.y>.133&&gap>.019){
                float run=gap/rayOut.y;
                vec3 colour;
                float width=clamp(.041+run*.024+aa*2.1,.087,.293);
                float bright=ceilingReturn(cabinID,P.xz+run*rayOut.xz,width,colour);
                float F=.011+.041*pow(1.-clamp(-dot(face,D),0.,1.),3.);
                float falloff=1.-smoothstep(4.52,7.94,run);
                salesGlass=colour*(5.09*F*falloff*bright*closeSkin);
              }
            }
          #endif
          ${cabContrast}
          transmitted=mix(transmitted,clamp(cabin,vec3(.023),vec3(.917)),reach);
        }
        #endif
        // Low iron laminate, buried silver film and a narrow lower sky
        // return. Under lamps the direct lobe comes from the scene.
        // A shallow bend in each laminated pane moves the skylight
        // horizon down towards the sill. The printed edge and its
        // reflected ghost remain aligned in both rendering paths.
        float warp=flank?.052:.113;
        float curve=warp*((q.y-.5)*1.6+.334*abs(2.*q.x-1.));
        float lineOfSky=ray.y-curve-.058*cloud;
        float acrossSky=smoothstep(-.028,.411,lineOfSky);
        float topFilm=1.-smoothstep(.007,.127+pixel,q.y);
        float stripe=1.-smoothstep(.004,.017+pixel,abs(q.y-.079));
        float fineEdge=1.-smoothstep(.001,.012+pixel,abs(seam-.032));
        float fresnelStrip=(.101*topFilm+.14*stripe+.116*fineEdge)*closeSkin;
        float sheen=(.78+.22*polar)*(.88+.12*cloud);
        vec3 film=mix(vec3(.078,.103,.129),vec3(.118,.174,.205),acrossSky)*roadDay;
        film+=vec3(.027,.053,.081)*cabinNight*(.433+.567*skyMask);
        film+=vec3(.107,.094,.073)*reflection;
        film+=vec3(.172,.221,.228)*fresnelStrip*(.243+.757*roadDay);
        float skyLine=exp(-203.*lineOfSky*lineOfSky);
        film+=vec3(.085,.087,.078)*skyLine*roadDay*(.381+.619*cloud);
        transmitted*=1.-fresnelStrip;
        // The apparent depth of two leaves of laminated glass grows
        // towards the pillars. Keep the printed border on its outer leaf.
        float frontCos=clamp(abs(dot(normalW,viewDirectionW)),0.,1.);
        float path=inversesqrt(.566+.434*frontCos*frontCos);
        vec3 absorption=flank?vec3(.171,.082,.109):vec3(.073,.041,.055);
        vec3 tintGlass=exp2(-absorption*path);
        float through=(1.-graze)*(1.-.63*seal);
        glazing*=mix(vec3(.257,.306,.351),vec3(1.),roadDay);
        transmitted*=mix(vec3(.911,.96,.969),vec3(1.),roadDay)*tintGlass;
        // Retain the two reflected edges of the narrow demister bus.
        // Their separation moves with the eye, like the instruments.
        float shift=.0053+.0098*(1.-frontCos);
        float trace=(1.-smoothstep(.0014,.0039+pixel,abs(seam-.032-shift)))
          *min(1.,.0051/max(pixel,.0001))*closeSkin;
        #if defined(LUMEN) && defined(MOTOR_TRACTION)
          // Lumen returns the actual environment on the outside. A second
          // opaque cyan sky here buries the seats in bright overcast.
          if(motorLights.y<0.){
            film*=mix(.524,.306,roadDay)*(1.-.47*graze);
            // A second, dimmer horizon is trapped at the back of the
            // interlayer. Keep the printed border opaque at both angles.
            float theta=(lineOfSky-shift*1.7)/(.014+pixel);
            film+=vec3(.028,.032,.034)*roadDay*closeSkin/(1.+theta*theta);
            vec3 interlayer=flank?vec3(.807,.884,.887):vec3(.892,.931,.935);
            transmitted*=mix(interlayer,vec3(1.),frontCos*frontCos);
          }
        #endif
        film+=vec3(.071,.066,.05)*trace*(.18+.82*roadDay);
        glazing*=tintGlass;
        glazing=glazing*(1.-.61*through)+transmitted*(.93*through);
        vec3 inside=transmitted*transmitted*through;
        vec3 coating=film*film*sheen*(.284+.576*graze)+salesGlass*through;
        #if defined(LUMEN) && defined(MOTOR_TRACTION) && defined(PORT_FINISH)
          // A locked, unlit display cabin has no emissive lamp. Keep
          // the seat and the dark film from acquiring the night gain
          // of the occupied cars driving past the showroom.
          if(motorLights.y<0.&&motorLights.x>3.5){
            float gain=max(1.,citySun.w);
            inside*=inversesqrt(gain);
            coating/=gain;
          }
        #endif
        roadWindow=vec4(inside+coating,1.-seal*closeSkin);
`
