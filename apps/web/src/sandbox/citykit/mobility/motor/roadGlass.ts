import { consoleBox, insulation, outsidePlant } from '../heavy/drawbarOptics.ts'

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

// Signed U still distinguishes flank and end panes. Fragment work is
// bounded by the visible glass only. All intersections use body metres
// and a single opaque material, including stationary and forward draws.
const aperture = String.raw`
          int job=int(floor(cabKey));
          bool enclosed=vDiffuseUV.y< -11.03125;
          bool pickup=enclosed&&job==4;
          bool compact=job==0||job==4;
          bool coach=job==3;
          bool single=job==1||job==2||job==5;
          // Sill, head, half-width at sill and narrowing to the roof.
          // Ends are the feet and heads of both end posts, in local Z.
          // Drive is X, seat centre Z, instrument centre Y and bezel Z.
          vec4 sash=vec4(.827,1.346,.815,.148);
          vec4 ends=vec4(-1.992,1.213,-1.112,.464);
          vec4 drive=vec4(-.337,.111,.874,.544);
          float offsetX=0.,floorY=.584;
          if(job==1){
            sash=vec4(1.142,2.001,.881,.036);offsetX=.023;
            ends=vec4(.17,1.872,.216,1.699);drive=vec4(-.344,.61,1.255,1.263);
          }else if(job==2){
            sash=vec4(1.241,1.956,.638,.051);offsetX=-.397;
            ends=vec4(.81,2.96,.856,2.674);drive=vec4(0.,1.25,1.354,2.388);
          }else if(coach){
            sash=vec4(.955,2.274,1.008,.061);floorY=.491;
            ends=vec4(-2.519,2.561,-2.173,2.055);drive=vec4(-.506,1.695,1.352,2.144);
          }else if(job==4){
            sash=vec4(.901,1.661,.841,.109);floorY=.624;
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
          if(single||job>=6)floorY=sash.x-.071;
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
          float aa=clamp(.52*max(length(dl),length(du)),.002,.086);
          vec3 dir=mix(vec3(-1.),vec3(1.),step(vec3(0.),D));
          vec3 inv=dir/max(abs(D),vec3(.0002));
          // Positive exit distances from raked glass to the first trim
          // surface. A high camera can see the floor between empty seats.
          vec2 rake=(ends.zw-ends.xy)/spanY;
          vec2 here=ends.xy+rake*(P.y-sash.x);
          float width=sash.z-sash.w*(P.y-sash.x)/spanY;
          vec2 xDen=vec2(D.x,-D.x)+sash.w*D.y/spanY;
          vec2 zDen=(D.zz-rake*D.y)*vec2(-1.,1.);
          vec2 xt=max(vec2(.011),width+.023-vec2(P.x,-P.x))/max(xDen,vec2(.0001));
          vec2 zt=max(vec2(.011),(here-P.z)*vec2(-1.,1.)+.032)/max(zDen,vec2(.0001));
          float tx=min(min(xt.x,xt.y),(.031+sash.z-dir.x*P.x)*abs(inv.x));
          float tz=min(min(zt.x,zt.y),((D.z<0.?ends.x:ends.y)-P.z)*inv.z+.038);
          float ty=((D.y<0.?floorY:sash.y+.021)-P.y)*inv.y;
          float closest=max(.012,min(ty,min(tx,tz)));
          vec3 hit=P+D*closest;
          vec3 cabin=vec3(.04,.054,.064);
          float night=1.-roadDay;
          float lotCode=mod(-floor(motorLights.y*.5+.25)-1.,64.);
          float unit=mod(lotCode,21.);
          vec3 stripTint=coach?vec3(.963,.873,.664):job==0?vec3(.815,.59,.356):
              job==5?vec3(.456,.799,.841):vec3(.721,.76,.804);
          vec3 fill=vec3(.31+.69*roadDay)+stripTint*night*(coach?.68:job==0?.19:.081);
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
            if(enclosed){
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
                post=abs(hit.z-mix(job==4?-.149:-.169,job==4?-.257:-.137,t));
                if(job==4){
                  post=min(post,abs(hit.z-mix(.949,.579,t)));
                  cut=max(cut,mix(-1.038,-1.39,t)-hit.z);
                }else {
                  post=min(post,abs(hit.z-mix(-1.312,-.814,t)));
                  cut=max(cut,mix(-1.513,-.966,t)-hit.z);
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
            float aperture=1.-smoothstep(-aa,aa,cut);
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
            outside*=.154+.846*roadDay;
            if(coach)outside+=vec3(.037,.032,.024)*night;
            ${outsidePlant}
            cabin=mix(cabin,outside,aperture);
            ${insulation}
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
          float seatTop=coach?1.48:job==0?1.073:job==4?1.244:sash.y-.219;
          float seatBottom=coach?.977:job==0?.702:job==4?.763:sash.x+.121;
          float seatRise=seatTop-seatBottom;
          vec3 leather=job==0?vec3(.218,.134,.082):job==4?vec3(.296,.203,.129):
            coach?vec3(.096,.184,.177):vec3(.106,.124,.14);
          leather*=.88+.17*fract(unit*.347);
          if(single)leather+=job==1?vec3(.067,.059,.031):
            job==2?vec3(.094,.056,.042):vec3(.029,.057,.086);
          // All squabs in a cabin have the same datum. Fold the two
          // transverse seats and the two rows into one intersection,
          // including the taller seats above the shuttle wheel wells.
          if(job<6&&D.y<-.018){
            float secondZ=coach?(enclosed?-1.366:-drive.y):pickup?drive.y:job==4?-.844:-.736;
            float along=single?drive.y+.081:(drive.y+secondZ)*.5;
            float rowGap=single?0.:(drive.y-secondZ)*.5;
            float tBase=(seatBottom+(single?.0495:.0555)-P.y)*inv.y;
            if(ty<min(tx,tz)){
              float mount=single?drive.x:coach?.351:abs(drive.x);
              vec2 p=vec2((single?hit.x:abs(hit.x))-mount,abs(hit.z-along)-rowGap);
              vec2 foot=abs(p)-(coach?vec2(.0955,.158):single?vec2(.209,.189):vec2(.157,.142));
              float block=max(foot.x,foot.y);
              float trim=1.-smoothstep(.004,.011+aa,abs(block-.012));
              cabin*=.49+.51*smoothstep(-.03,.138+aa,block);
              cabin+=vec3(.072,.079,.086)*fill*trim;
            }
            if(tBase>0.&&tBase<closest){
              vec2 p=P.xz+D.xz*tBase;
              vec2 d=vec2(single?p.x-drive.x:abs(p.x)-abs(drive.x),abs(p.y-along)-rowGap);
              vec2 corner=abs(d)-(single?vec2(.257,.227):vec2(.227,.2195));
              float border=max(max(corner.x,corner.y),.7071*(corner.x+corner.y+.047));
              if(border<aa){
                float stitch=1.-smoothstep(.002,.006+aa,abs(abs(d.x)-.142));
                float side=smoothstep(.115,.166,abs(d.x));
                float roll=1.-smoothstep(-.038,.004,border);
                float pleat=1.-smoothstep(.004,.013+aa,abs(fract(d.y*16.)-.5)*.0625);
                vec3 cloth=leather*(.83+.17*roll+.19*side-.093*pleat*(1.-side))+.028*stitch;
                cabin=mix(cabin,cloth*fill,1.-smoothstep(-aa,aa,border));
                if(border<=0.)closest=tBase;
              }
            }
          }
          // Two seats per row, one seat in offset work cabs. Viewing the
          // same row through successive side windows preserves its depth.
          int seats=single?1:job>=6||pickup?2:4;
          for(int chair=0;chair<4;chair++){
            if(chair>=seats)break;
            bool second=chair>1;
            float front=coach?(second?1.:-1.):1.;
            float z=second?(coach?(enclosed?-1.366:-drive.y):job==4?-.844:-.736):drive.y;
            float x=(chair==0||chair==2)?drive.x:-drive.x;
            float lean=(compact||coach?.079:.069)*front/seatRise;
            float heel=z-front*(single?.087:.135);
            vec3 chairP=P-vec3(x,seatBottom,heel);
            vec3 chairD=D;
            chairP.z+=lean*chairP.y;
            chairD.z+=lean*D.y;
            vec3 sense=step(vec3(0.),chairD)*2.-1.;
            vec3 dinv=sense/max(abs(chairD),vec3(.0002));
            for(int part=0;part<2;part++){
              bool rest=part==1;
              vec3 size=rest?vec3(single?.162:.129,single?.081:.063,.061):
                vec3(single?.257:.21,seatRise*.5,.065);
              vec3 centre=vec3(0.,rest?seatRise+(single?.056:.098):seatRise*.5,0.);
              vec3 w=centre-chairP;
              vec3 entry=(w-sense*size)*dinv;
              vec3 exitT=(w+sense*size)*dinv;
              float t=max(entry.x,max(entry.y,entry.z));
              float leave=min(exitT.x,min(exitT.y,exitT.z));
              if(t<=.0||t>=closest||leave<=t)continue;
              vec3 r=chairP+chairD*t-centre;
              bool edge=entry.x>max(entry.y,entry.z);
              float inset=min(size.x-abs(r.x),size.z-abs(r.z));
              float shoulder=max(0.,r.y-size.y+(rest?.022:.048));
              if(abs(r.x)+shoulder>size.x+.0015&&r.z*front>-.045)continue;
              float seamX=abs(abs(r.x)-size.x*.717);
              float stitch=1.-smoothstep(.002,.006+aa,seamX);
              float bolster=smoothstep(.54,.904,abs(r.x)/size.x);
              float roll=smoothstep(.0,.035,r.y+size.y);
              float ribs=1.-smoothstep(.031,.105+aa*12.,abs(fract(r.y*12.+.5)-.5));
              vec3 upholstery=leather*(.75+.25*roll)*(edge?.76:1.);
              upholstery*=.66+.34*smoothstep(-size.y,size.y,r.y);
              if(!rest){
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
                if(job==4){
                  // Contrast piping follows the bolster. The central
                  // dressed panel has pressed seams and a headrest join.
                  vec2 uv=(r.xy+.03)*vec2(12.,7.);
                  float fold=abs(fract(uv.x+abs(uv.y-.69))-.5);
                  float welt=1.-smoothstep(.005,.025+aa,abs(seamX-.022));
                  upholstery*=1.-.158*(1.-smoothstep(.012,.071+aa*11.,fold))*
                    (1.-bolster)*(1.-smoothstep(.006,.052,aa));
                  upholstery+=vec3(.081,.057,.034)*welt;
                }
              }else upholstery*=.84+.21*smoothstep(-.01,.02,inset+size.y-abs(r.y));
              cabin=upholstery*fill+stripTint*(.014+.06*float(coach))*night;
              closest=t;
            }
            if(!single && abs(D.z)>.06) {
              float neck=(z-.208*front-P.z)/D.z;
              vec2 a=P.xy+D.xy*neck-vec2(x,seatTop);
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
            vec3 phosphor=job==1||job==2?vec3(.65,.33,.103):
              job==5?vec3(.139,.446,.733):vec3(.129,.497,.436);
            if(t>.0&&t<closest&&min(farT.x,min(farT.y,farT.z))>t){
              vec3 d=P+t*D-meter;
              vec2 m=d.xy;
              float bevel=max(max(abs(m.x)-.193,abs(m.y)-.068),abs(m.x)+abs(m.y)-.233);
              float face=1.-smoothstep(-aa,aa,bevel);
              cabin=mix(vec3(.146,.162,.169),vec3(.052,.064,.069),face)*fill;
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
                cabin+=phosphor*face*(.193+arc+.7*pixels);
                cabin+=vec3(.67,.16,.054)*(1.-smoothstep(-aa,aa,needle));
              }
              closest=t;
            }
            // Inclined, flattened steering hoop. The roll angle changes
            // screen size, never the dimensions of the steering column.
            vec3 centre=vec3(drive.x,drive.z+(single?.085:-.053),drive.w-(single?.106:.174));
            vec3 delta=P-centre;
            float den=D.z-.19*D.y;
            float wT=abs(den)>.03?(.19*delta.y-delta.z)/den:-1.;
            if(wT>0.&&wT<closest){
              vec2 r=delta.xy+wT*D.xy;
              vec2 k=abs(r);
              float rimShape=max(max(k.x-.151,k.y-.108),(k.x+k.y-.202)*.7071);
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
                cabin=mix(cabin,wheel*fill,1.-smoothstep(-aa,aa,contour));
                closest=wT;
              }
            }
            // Centre stack and mounted job terminal. The first two
            // service positions retain a visible red isolation switch.
            vec3 terminal=vec3(single?drive.x+.329:0.,drive.z+(single?.066:-.036),drive.w+.017);
            size=vec3(job==2?.098:.121,single?.097:.081,.049);
            nearT=(terminal-P-size*dir)*inv;farT=(terminal-P+size*dir)*inv;
            t=max(nearT.x,max(nearT.y,nearT.z));
            if(t>0.&&t<closest&&min(farT.x,min(farT.y,farT.z))>t){
              vec3 v=P+D*t-terminal;
              float face=1.-smoothstep(-aa,aa,max(abs(v.x)-size.x+.019,abs(v.y)-size.y+.014));
              float row=1.-smoothstep(.004,.009+aa,abs(fract(v.y*32.)-.5)*.03125);
              cabin=vec3(.082,.105,.115)*fill;
              cabin+=phosphor*(v.z<-.048?.27+.34*row:.064)*face;
              if(job==1||job==2)cabin+=vec3(.551,.076,.02)*(1.-smoothstep(.013,.018+aa,length(v.xy-vec2(.061,.046))));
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
                if(rack<=aa){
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
        if(lineBus)transmitted+=vec3(.139,.128,.096)*cabinNight;
        #ifdef MOTOR_TRACTION
        if(reach>0.){
          ${aperture}
          ${chairs}
          ${controls}
          ${consoleBox}
          ${vestibule}
          // Interior mirror on the roof bracket. Its reflection is
          // deliberately dimmer than the clear portion of the rear glass.
          if(compact){
            float mirrorZ=job==0?.521:.819;
            float t=(mirrorZ-P.z)*inv.z;
            if(t>.0&&t<closest){
              vec2 a=P.xy+D.xy*t-vec2(0.,job==0?1.208:1.496);
              float pad=max(abs(a.x)-.119,abs(a.y)-.04);
              float stalk=max(abs(a.x)-.017,abs(a.y-.083)-.061);
              float mirror=min(pad,stalk);
              vec3 back=vec3(.067,.071,.084)*fill;
              if(D.z>0.)back+=vec3(.116,.149,.168)*(1.-smoothstep(-.014,-.003+aa,pad));
              cabin=mix(cabin,back,1.-smoothstep(-aa,aa,mirror));
            }
          }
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
            float buildup=(edgeSoil+.64*corners)*closeSkin*clamp(.54+.26*line+.37*grit,.0,1.);
            vec3 dust=lotCode>=42.?vec3(.349,.228,.126):
              lotCode>=21.?vec3(.421,.514,.531):vec3(.176,.213,.221);
            cabin=mix(cabin,dust*(.23+.77*roadDay),buildup*.49);
            if(!flank&&!frontGlass&&compact){
              float heat=abs(fract(q.y*17.)-.5);
              float wire=1.-smoothstep(.016,.032+17.*pixel,heat);
              cabin=mix(cabin,vec3(.109,.068,.043),wire*rail*.51*(1.-smoothstep(.002,.018,pixel)));
            }
            // A reflected instrument brow, with the side and rear panes
            // kept clear. Its offset follows the eye at a shallower depth.
            if(frontGlass&&!coach){
              vec2 local=vec2(P.x-drive.x,P.y-drive.z-.038)+.146*D.xy;
              float lip=1.-smoothstep(.031,.077+aa,abs(local.y));
              lip*=1.-smoothstep(.124,.231+aa,abs(local.x));
              cabin+=vec3(.034,.111,.123)*lip*(.31+.69*night);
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
            if(job==4){
              // Diffuse skylight entering through the panoramic glass
              // follows the seat position under the opening.
              vec3 seat=P+closest*D;
              float roofLight=1.-smoothstep(.47,.823,abs(seat.x));
              roofLight*=1.-smoothstep(.731,1.271,abs(seat.z+.387));
              cabin+=vec3(.064,.078,.082)*roofLight*roadDay*smoothstep(.865,1.244,seat.y);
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
          if(motorLights.y<0.)film*=mix(.61,.34,roadDay)*(1.-.47*graze);
        #endif
        film+=vec3(.071,.066,.05)*trace*(.18+.82*roadDay);
        glazing*=tintGlass;
        glazing=glazing*(1.-.61*through)+transmitted*(.93*through);
        vec3 inside=transmitted*transmitted*through;
        vec3 coating=film*film*sheen*(.284+.576*graze);
        roadWindow=vec4(inside+coating,1.-seal*closeSkin);
`
