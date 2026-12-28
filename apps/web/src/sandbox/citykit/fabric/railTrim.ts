// All colours are linear transmitted radiance before filtering by the
// locomotive laminate. The running lights are kept local to their own
// bosses and the low-level fill loses energy in the corners of the car.
const compartment = String.raw`
          vec3 Q=origin+depth*travel;
          float aa=clamp(.0022+pixel*(.44+.112*depth),.003,.16);
          float crisp=1.-smoothstep(.008,.044,aa);
          float fibre=1.-smoothstep(.004,.012,aa);
          vec3 light=mix(vec3(1.,.729,.446),vec3(.944,.891,.761),polarLine);
          vec3 paint=mix(vec3(.137,.112,.086),vec3(.096,.121,.141),polarLine);
          vec3 cushion=mix(vec3(.021,.043,.05),vec3(.039,.036,.065),polarLine);
          vec3 relay=mix(vec3(.104,.665,.587),vec3(.167,.497,.879),polarLine);
          vec3 binding=mix(vec3(.289,.146,.061),vec3(.134,.241,.268),polarLine);
          vec3 shell=mix(vec3(.024,.03,.032),vec3(.021,.031,.047),polarLine);
          float across=abs(Q.x),aft=abs(Q.z);
          vec3 inside=vec3(.0);
          if(fixture==0){
            if(roomExit.y==depth){
              float station=plug?across:aft;
              float crossRun=plug?aft:across;
              float rib=abs(fract(station/1.649)-.5)*1.649;
              float groove=1.-smoothstep(.005,.013+aa,rib);
              if(Q.y<2.){
                float carpet=smoothstep(.589,.766,crossRun);
                float guide=1.-smoothstep(.011,.022+aa,abs(crossRun-(plug?.832:.614)));
                float fleck=siteHash(floor(Q.xz*19.4))-.5;
                inside=vec3(.024,.034,.041)*(1.-.56*carpet-.28*groove+.22*fleck*crisp);
                inside+=guide*relay*.19;
              }else{
                // Segmented coves under the insulated roof, with a dark
                // plenum return. Keep the metal dark either side of a lamp.
                float channel=abs(crossRun-(plug?.47:driving?1.477:1.074));
                float lamp=(1.-smoothstep(.023,.046+aa,channel))*smoothstep(.067,.126+aa,rib);
                float spill=1.-smoothstep(.048,.437,channel);
                float trim=1.-smoothstep(.069,.086+aa,channel);
                float pitchV=abs(fract(station/.112)-.5)*.112;
                float vent=(1.-smoothstep(.057,.087+aa,abs(crossRun-.307)))*
                  (1.-smoothstep(.014,.029+aa,pitchV));
                float shadow=1.-.56*smoothstep(1.18,1.995,crossRun);
                inside=paint*(.54-.26*groove-.235*vent-.32*trim);
                inside=max(inside,vec3(.007))+(light*(.091*spill+.623*lamp));
                inside*=shadow;
              }
            }else if(roomExit.z==depth&&!plug){
              // Inset gangway door and its deep inspection glass. The
              // visible light through the aperture belongs to the next
              // vestibule, projected beyond the pressure partition.
              vec2 d=vec2(across,abs(Q.y-2.417));
              float door=max(max(d.x-.652,d.y-1.145),d.x+d.y-1.701);
              vec2 w=vec2(across,abs(Q.y-2.79));
              float pane=max(max(w.x-(driving?.242:.419),w.y-.456),w.x+w.y-(driving?.631:.786));
              float trim=1.-smoothstep(.011,.041+aa,abs(door));
              float jamb=1.-smoothstep(.029,.053+aa,abs(across-.743));
              float returnShadow=smoothstep(.817,1.237,across);
              float latch=1.-smoothstep(.012,.029+aa,max(abs(Q.x-.533),abs(Q.y-2.374)-.174));
              float flag=1.-smoothstep(.018,.044+aa,max(across-.274,abs(Q.y-3.614)));
              float pilaster=1.-smoothstep(.026,.055+aa,abs(across-1.893));
              float key=step(.0,door);
              float grain=siteNoise(vec2(Q.x*31.,Q.y*2.))-.5;
              inside=paint*(.589+.098*key+.216*grain*crisp)*(1.-.69*trim-.52*jamb);
              inside=mix(inside,shell,.91*pilaster);
              inside*=.72+.28*returnShadow;
              vec2 deep=Q.xy+travel.xy*min(5.,1.581/max(.1,abs(travel.z)));
              float next=1.-smoothstep(.039,.16+aa,abs(abs(deep.x)-.793));
              float through=1.-smoothstep(-aa,aa,pane);
              float lip=1.-smoothstep(.021,.049+aa,abs(pane));
              inside=mix(inside,shell*.62,lip);
              inside=mix(inside,vec3(.015,.034,.047)+relay*.087*next+
                light*(.064*smoothstep(2.41,3.298,deep.y)),through);
              // Descent indicator, a service cupboard and a call button.
              float display=max(across-.316,abs(Q.y-3.612)-.077);
              float locker=max(abs(across-1.315)-.343,abs(Q.y-2.546)-.623);
              float relief=1.-smoothstep(.004,.019+aa,abs(locker));
              vec2 point=vec2(Q.x-1.316,Q.y-2.537);
              float ring=abs(length(point)-.056);
              float pad=1.-smoothstep(.005,.021+aa,max(abs(point.x)-.092,abs(point.y)-.159));
              float duct=1.-smoothstep(.005,.014+aa,abs(fract(Q.y/.067)-.5)*.067);
              float vent=1.-smoothstep(.0,.048+aa,max(abs(Q.x+1.315)-.247,abs(Q.y-2.884)-.16));
              inside*=1.-.57*relief-.44*duct*vent*crisp;
              inside=mix(inside,shell,max(pad,1.-smoothstep(-aa,aa,display)));
              inside+=relay*(.49*flag+.257*(1.-smoothstep(.005,.012+aa,ring)));
              inside+=light*(.176*latch+.081*exp(-5.4*abs(Q.y-3.477))*returnShadow);
            }else if(plug){
              // With a leaf closed, match the cheek panels and station
              // of the secondary door seen through a real open passage.
              if(roomExit.z==depth){
                float sideX=coachSide*Q.x-.144;
                vec2 p=vec2(abs(sideX)-1.055,Q.y-2.714);
                vec2 ab=abs(p);
                float field=max(max(ab.x-.455,ab.y-.831),ab.x+ab.y-1.204);
                float lip=1.-smoothstep(.009,.032+aa,abs(field));
                float banding=1.-smoothstep(.039,.067+aa,abs(Q.y-2.254));
                float edge=1.-smoothstep(.015,.038+aa,abs(abs(sideX)-1.619));
                float washWall=exp(-3.37*max(.0,3.536-Q.y));
                inside=shell*(.792+.196*banding);
                inside+=paint*(.582+.348*washWall)*(1.-smoothstep(-aa,aa,field));
                inside*=1.-.6*lip;
                inside+=binding*(.479*banding+.281*edge);
                // Recessed access reader and the two pull-down catches.
                vec2 box=vec2(p.x,p.y-.075);
                float reader=max(abs(box.x)-.109,abs(box.y)-.179);
                float catchEdge=abs(max(abs(p.x)-.307,abs(p.y+.521)-.042));
                float catchLight=1.-smoothstep(.008,.016+aa,catchEdge);
                float scan=1.-smoothstep(.012,.023+aa,max(abs(box.x)-.063,abs(box.y-.079)));
                float ring=1.-smoothstep(.005,.014+aa,abs(length(box+vec2(.0,.038))-.047));
                inside=mix(inside,shell*.63,1.-smoothstep(-aa,aa,reader));
                inside+=relay*(.45*scan+.112*ring)+light*(.184*catchLight+.072*washWall);
                // Lock-side upright. The black pull and the small
                // isolated emergency witness sit under a coved frame.
                float body=1.-smoothstep(.014,.035+aa,max(abs(sideX-1.862)-.081,abs(Q.y-2.679)-.483));
                float key=1.-smoothstep(.008,.023+aa,max(abs(sideX-1.864)-.034,abs(Q.y-2.912)-.099));
                float pull=1.-smoothstep(.013,.032+aa,max(abs(sideX-1.867),abs(Q.y-2.54)-.214));
                float edgeLight=1.-smoothstep(.011,.028+aa,abs(Q.y-3.35));
                inside=mix(inside,shell*.32,body);
                inside+=binding*key+paint*.667*pull+light*.106*edgeLight;
              }else{
                float rim=abs(aft-.452);
                float height=abs(Q.y-2.633);
                float aperture=max(max(rim-.261,height-.588),rim+height-.776);
                float sealLip=1.-smoothstep(.028,.071+aa,abs(aperture));
                float split=1.-smoothstep(.011,.035+aa,aft);
                float grip=1.-smoothstep(.024,.04+aa,max(abs(Q.y-1.934),rim-.215));
                float edge=1.-smoothstep(.027,.055+aa,abs(aft-.892));
                float washWall=exp(-4.03*abs(Q.y-3.467));
                inside=paint*(.56+.49*washWall)*(1.-.59*edge-.84*split);
                inside=mix(inside,shell*.52,sealLip);
                // Polar strips in the deep jamb, seen in angular return.
                float depthZ=Q.z+travel.z*min(5.,.779/max(.07,abs(travel.x)));
                float bar=1.-smoothstep(.045,.14+aa,abs(abs(depthZ)-.397));
                float opening=1.-smoothstep(-aa,aa,aperture);
                inside=mix(inside,vec3(.018,.04,.052)+relay*(.061*bar)+
                  vec3(.033,.041,.048)*daylight*(.91-.57*bar),opening);
                // The pressure return contains a short recovery slot.
                // The keeper bar and its sill sit behind smoked glass.
                float stepPlate=1.-smoothstep(.009,.034+aa,abs(Q.y-2.292));
                float rimLine=1.-smoothstep(.007,.021+aa,abs(rim-.186));
                float handle=1.-smoothstep(.009,.023+aa,max(abs(Q.y-2.827)-.061,rim-.101));
                float channel=1.-smoothstep(.018,.037+aa,abs(Q.y-3.104));
                float returnBar=1.-smoothstep(.049,.092+aa,abs(abs(depthZ)-.199));
                inside*=1.-opening*(.297*returnBar+.193*rimLine);
                inside+=opening*(binding*(.283*stepPlate+.158*handle)+relay*.123*channel);
                float keeper=1.-smoothstep(.011,.019+aa,max(abs(Q.y-3.511)-.084,aft-.611));
                float slot=1.-smoothstep(.016,.028+aa,max(abs(Q.y-3.517),aft-.31));
                float stop=1.-smoothstep(.017,.038+aa,abs(aft-.447));
                inside=mix(inside,shell,keeper);
                inside+=binding*(.411*grip+.692*slot)+relay*stop*keeper*.59;
              }
            }else{
              // Each opposing window has a rubber reveal, sun blind and
              // shadowed lower gasket. A second plane carries the outboard
              // beams. Their projection moves independently of the seat.
              float station=floor(Q.z/1.649+.5);
              float u=driving?Q.z-9.11:Q.z-1.649*station;
              vec2 d=abs(vec2(u,Q.y-(driving?3.07:2.964)));
              vec2 edge=d-(driving?vec2(.386,.602):vec2(.709,.702));
              float port=max(max(edge.x,edge.y),edge.x+edge.y+.108);
              float opening=1.-smoothstep(-aa,aa,port);
              float rim=1.-smoothstep(.012,.049+aa,abs(port));
              float lower=1.-smoothstep(.015,.038+aa,abs(Q.y-2.089));
              float postLight=1.-smoothstep(.009,.024+aa,abs(d.x-.784));
              float fall=smoothstep(2.103,3.127,Q.y);
              float cap=1.-.62*smoothstep(3.123,3.562,Q.y);
              float blindHeight=3.306-.677*step(.765,siteHash(vec2(station+3.,sign(Q.x)+3.)));
              float blind=smoothstep(-aa,aa,Q.y-blindHeight);
              float lip=1.-smoothstep(.018,.031+aa,abs(Q.y-blindHeight));
              vec2 farSide=Q.zy+travel.zy*min(8.,2.736/max(.15,abs(travel.x)));
              float run=abs(fract(farSide.x/4.673+.5)-.5)*4.673;
              float post=smoothstep(.138,.37+2.*aa,run);
              float barrier=smoothstep(1.933,2.141+aa,farSide.y);
              float hatch=1.-smoothstep(.016,.038+aa,abs(farSide.y-2.193));
              vec3 sky=mix(vec3(.009,.027,.049),vec3(.093,.154,.187),daylight);
              sky*=.458+.542*post*barrier;
              sky+=relay*(.088*hatch*post);
              sky*=.67+.33*fall;
              sky=mix(sky,paint*(.31+.095*polarLine),blind);
              sky+=binding*.158*lip;
              inside=paint*(.62+.134*fall)+light*(.141*lower+.054*postLight);
              inside=mix(inside,sky,opening)*(.805+.195*smoothstep(.0,.132,abs(port)));
              inside=mix(inside,shell*.664,rim);
              inside*=cap;
            }
          }
`

// The annunciator is deliberately legible through the front screen. The
// operator's own displays face inward, seen as edge spill on their coaming.
const fixtures = String.raw`
          else if(fixture==1){
            vec2 desk=vec2(abs(Q.x)-.914,Q.z-10.478);
            float bezel=max(abs(desk.x)-.597,abs(desk.y)-.293);
            float led=1.-smoothstep(.009,.023+aa,abs(desk.y+.233));
            float pods=1.-smoothstep(.017,.027+aa,abs(fract(desk.x/.107)-.5)*.107);
            float dimmer=1.-smoothstep(.024,.052+aa,abs(Q.y-2.538));
            float returnLight=1.-smoothstep(.275,.811,abs(desk.x));
            inside=vec3(.029,.046,.061)*(.62+.38*abs(panelNormal.y));
            inside+=relay*returnLight*(panelNormal.y>.5?
              .029+.261*led*pods:.041+.194*dimmer);
            inside+=vec3(.127,.128,.104)*(1.-smoothstep(.007,.018+aa,abs(bezel)));
          }else if(fixture==2||fixture==3){
            float shoulder=fixture==3?3.163:2.886;
            float width=abs(localHit.x);
            float stitch=1.-smoothstep(.009,.019+aa,abs(width-(fixture==3?.171:.284)));
            float piping=1.-smoothstep(.012,.026+aa,abs(Q.y-shoulder+.045*width));
            float bolster=smoothstep(.211,.298,width);
            float upper=smoothstep(shoulder-.022,shoulder+.023,Q.y);
            inside=cushion*(.801+.42*bolster+.682*upper);
            inside+=paint*(.117*stitch+.297*piping);
            inside+=light*(.025+.19*max(.0,panelNormal.y));
            if(driving)inside+=relay*.077*max(.0,panelNormal.z);
          }else if(fixture==4){
            vec2 plate=localHit.xy;
            float bezel=max(abs(plate.x)-.592,abs(plate.y)-.089);
            float dash=1.-smoothstep(.013,.027+aa,abs(plate.y-.034));
            float track=1.-smoothstep(.014,.026+aa,abs(plate.y+.032));
            float tick=1.-smoothstep(.012,.025+aa,.094*abs(fract(plate.x/.094)-.5));
            inside=vec3(.017,.028,.038)+(1.-smoothstep(-aa,aa,bezel))*
              (relay*(.078+.79*dash*tick)+light*track*(.74-.4*step(.171,plate.x)));
          }else if(fixture==5){
            // Bent pressure-door handrails. Reflection follows the radius
            // through the elbows. The brighter stripe is a polished crown.
            float v=abs(dot(travel,panelNormal));
            float rim=1.-smoothstep(.067,.692,v);
            float band=1.-smoothstep(.022,.17,abs(v-.67));
            float grip=1.-smoothstep(.198,.214+aa,abs(Q.y-2.405));
            float foot=smoothstep(2.743,2.873,Q.y);
            float clip=1.-smoothstep(.017,.026+aa,abs(abs(Q.x)-.931));
            vec3 alloy=mix(binding*.828,vec3(.117,.139,.149),foot);
            inside=alloy*(.619+.47*rim+.73*band);
            inside+=light*(.061*panelNormal.y+.072*band);
            inside=mix(inside,binding*.894,grip*.782+clip*.193);
          }else if(fixture==6){
            // Luggage tray: narrow rolled lip, a replaceable dark index
            // strip and a small recessed lamp under each pair of seats.
            float bay=abs(fract(Q.z/.8245+.5)-.5)*.8245;
            float underside=max(.0,-panelNormal.y);
            float channel=1.-smoothstep(.017,.044+aa,abs(across-1.598));
            float unit=smoothstep(.089,.197+aa,bay)*(1.-smoothstep(.269,.33+aa,bay));
            float bevel=1.-smoothstep(.009,.018+aa,abs(Q.y-3.521));
            float index=1.-smoothstep(.016,.028+aa,max(abs(Q.y-3.436),bay-.123));
            float stop=1.-smoothstep(.005,.014+aa,abs(bay-.064));
            float joint=1.-smoothstep(.004,.013+aa,abs(bay-.409));
            float pad=1.-smoothstep(.015,.026+aa,abs(Q.y-3.391));
            inside=shell*(1.121-.575*joint-.371*pad);
            inside+=binding*(.438*bevel+.15*pad);
            inside=mix(inside,shell*(.226+.917*stop*crisp),index);
            inside+=light*(.453*channel*unit*underside+.037*channel*underside);
            float led=1.-smoothstep(.008,.02+aa,max(abs(Q.y-3.374),abs(bay-.211)-.061));
            float cone=smoothstep(.038,.246,bay)*(1.-smoothstep(.24,.391,bay));
            inside+=light*(.28*led+.047*cone*pad);
            inside+=relay*.248*step(.0,Q.z)*stop*index*crisp;
          }else if(fixture==10){
            // Compact cases on the luggage ledge. The polar line uses
            // insulated bags with reinforced ends and a webbing harness.
            vec3 p=abs(localHit);
            float rim=abs(max(max(p.z-.391,p.y-.127),p.z+p.y-.455));
            float zipLine=1.-smoothstep(.004,.015+aa,rim);
            float strap=1.-smoothstep(.02,.034+aa,abs(p.z-.236));
            float side=abs(panelNormal.x);
            float pull=1.-smoothstep(.011,.021+aa,max(p.z-.079,abs(localHit.y-.063)));
            float tag=1.-smoothstep(.009,.019+aa,max(abs(localHit.z+.248)-.022,abs(localHit.y+.047)-.018));
            float key=siteHash(vec2(floor(Q.z/3.298+.5)+3.,sign(Q.x)+3.));
            inside=mix(shell,cushion*1.45,key)*(1.+.38*panelNormal.y);
            inside=mix(inside,binding*.478,strap*(.46+.43*polarLine));
            inside+=paint*side*(.177*zipLine+.365*pull+.253*tag);
            inside*=.527+.473*smoothstep(-.149,.053,localHit.y);
          }else if(fixture==12){
            float edge=1.-smoothstep(.011,.039+aa,localHit.z);
            float seam=1.-smoothstep(.002,.012+aa,abs(localHit.z-.043));
            inside=shell*(.527+.229*edge)+paint*(.284*seam+.166*edge);
          }else{
            // Warm fibre-and-hide fittings on the R1. The F2 has a dark
            // storm cloth, pale detachable covers and cold-metal clamps.
            vec3 p=abs(localHit);
            float outboard=abs(panelNormal.x);
            float lit=max(0.,panelNormal.y);
            float frontFace=max(0.,-panelNormal.z*heading);
            float rear=max(0.,panelNormal.z*heading);
            float bounce=.68+.33*outboard+.48*lit;
            float pleat=1.-smoothstep(.004,.012+aa,abs(fract((localHit.x+.021)/.078)-.5)*.078);
            vec2 warp=localHit.xy+localHit.zy*vec2(.673,.193);
            float fleck=siteHash(floor(warp*140.))-.5;
            float frontPad=1.-smoothstep(.194,.284,p.x);
            float spin=smoothstep(.044,.088,p.z);
            if(fixture==8){
              float bevel=1.-smoothstep(.011,.067+aa,.308-p.x);
              float stitch=1.-smoothstep(.006,.013+aa,abs(p.x-.211));
              float wing=smoothstep(.176,.256,p.x)*(1.-smoothstep(.314,.408,p.y));
              float spine=1.-smoothstep(.01,.032+aa,abs(localHit.z-.039));
              float piping=1.-smoothstep(.007,.017+aa,abs(localHit.z+.051));
              float band=1.-smoothstep(.019,.041+aa,abs(localHit.y-.257));
              float tab=1.-smoothstep(.008,.019+aa,abs(localHit.y-.153));
              vec3 cover=cushion*(1.12+.46*wing-.217*bevel+.233*pleat*frontPad*crisp);
              cover+=paint*(.171*stitch+.137*band);
              vec3 rail=mix(shell,cushion*1.428,1.-smoothstep(-.071,.023,localHit.z));
              rail+=binding*(.317*piping+.524*band+.137*spine);
              rail+=light*(.122*tab*spin);
              // Hinged table on the rear shell with a turned latch and
              // moulded pocket. Its seam follows the actual back rake.
              float table=max(max(p.x-.216,abs(localHit.y+.003)-.206),
                p.x+abs(localHit.y+.003)-.381);
              float groove=1.-smoothstep(.004,.016+aa,abs(table));
              float lock=1.-smoothstep(.012,.021+aa,max(p.x-.053,abs(localHit.y-.176)));
              float pocket=1.-smoothstep(.009,.026+aa,max(p.x-.184,abs(localHit.y+.251)));
              vec3 casing=mix(shell,paint*.432,1.-smoothstep(-aa,aa,table));
              casing*=1.-.642*groove;
              casing+=binding*(.416*lock+.34*pocket+.35*band);
              inside=mix(rail,cover,frontFace);
              inside=mix(inside,casing,rear);
              inside*=.618+.382*smoothstep(-.41,.123,localHit.y);
              inside+=paint*.168*lit;
            }else if(fixture==9){
              // Shaped head pads, clear of the adjacent shell. Their
              // seams wrap onto separately upholstered side bolsters.
              float welt=1.-smoothstep(.007,.013+aa,abs(localHit.y+.075));
              float edge=1.-smoothstep(.016,.056+aa,min(.238+.016*polarLine-p.x,.121+.011*polarLine-p.z));
              float endPad=smoothstep(.124,.196,p.x);
              float heel=1.-smoothstep(.015,.039+aa,abs(localHit.z-.087));
              float cap=1.-smoothstep(.043,.113,p.y);
              vec3 cover=mix(vec3(.172,.084,.047),vec3(.113,.145,.161),polarLine);
              cover*=.925+.166*laneIndex;
              inside=mix(cover,cushion*(1.17+.472*endPad),rear*.708);
              inside*=1.-.193*edge-.288*welt-.287*heel*outboard;
              float strap=1.-smoothstep(.009,.022+aa,abs(localHit.z-.027));
              float groove=1.-smoothstep(.005,.011+aa,abs(localHit.y-.016));
              inside+=paint*(.124*cap+.246*lit+.156*strap*outboard);
              inside*=1.-.305*groove*frontFace;
              inside+=light*(.026*lit+.039*max(.0,panelNormal.y-.46));
            }else if(fixture==7){
              float tuck=1.-smoothstep(.01,.027+aa,abs(localHit.y+.027));
              inside=cushion*(.73+.52*lit+.316*tuck+.19*pleat*crisp);
            }else{
              float tip=1.-smoothstep(.021,.067+aa,abs(localHit.z+.173));
              inside=shell*(.96+.447*lit)+binding*(.327*tip+.128*lit);
            }
            inside*=bounce*(1.+.17*fleck*fibre);
            // The task lamp is a local pool above each aisle seat.
            float row=abs(fract(Q.z/.8245+.5)-.5)*.8245;
            float reading=1.-smoothstep(.0,.429,abs(across-1.463));
            inside+=light*(.034*reading*(1.-.81*row)*smoothstep(2.006,2.807,Q.y));
          }
          // Contact shadows at the ends of the car, under the baggage
          // lip and along the skirting. Daylight enters from the shoulder.
          float washY=smoothstep(1.263,3.61,Q.y);
          float indirect=exp(-2.034*abs(across-1.94))*daylight;
          float fade=.71+.238*washY+.279*indirect;
          if(driving){
            float glow=exp(-2.616*abs(Q.y-2.672)-.824*abs(Q.z-10.154));
            inside+=relay*.156*glow;
            fade*=.716+.109*daylight;
          }else{
            float endRange=plug?1.041:5.914;
            float corner=max(0.,across-(plug?1.14:1.699));
            float terminal=1.-smoothstep(.0,.544,endRange-aft);
            float pocket=1.-smoothstep(.0,.37,abs(Q.y-3.352));
            float drop=1.-smoothstep(.0,.276,Q.y-1.251);
            fade*=1.-.41*min(1.,corner)*terminal-.243*drop;
            if(!plug)fade*=1.-.264*pocket*smoothstep(1.69,2.191,across);
            float recess=1.-smoothstep(.0,.174,min(endRange-aft,2.243-across));
            if(fixture==0&&roomExit.y==depth)fade*=1.-.561*recess;
          }
          transmitted=mix(transmitted,max(inside,vec3(.003))*fade,nearField);
`

export const railTrim = compartment + fixtures
