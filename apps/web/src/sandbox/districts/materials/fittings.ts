// Measured light sources relative to the door header, pressure panel,
// overhead tray, parked tender and its stand. Their luminous parts share
// the same coordinates in threshold.ts, mechanical.ts and motorpool.ts.
export const fittings = `
 if(gate||panel||stand||vehicle||suspended||inverter||transformer||publicEntry){
   vec3 diff=vec3(0.);
   float haze=.792+.31*oxide+.37*frost+1.14*smoothstep(.04,.82,visibility);
   if(type==7){
     // The lens resolves a hot diode or a diffused access strip even
     // when the surrounding casing falls below daylight reflectance.
     glow*=vehicle?1.71:suspended?1.45:1.28;
   }
   if(publicEntry){
     vec3 amber=vec3(1.,.569,.289);
     vec3 source=vec3(4.53*floor(local.x/4.53+.5),1.389,-1.231);
     vec3 fixture=stripLight(local,localN,localV,source,1.457,rough);
     diff+=amber*fixture.z*(1.27*fixture.x+.96*fixture.y);
     glow+=amber*.181*haze*scatterTube(source-local,localV,d,1.457,.186);
     // Edge markers and the two climate-specific canopies cast across
     // the outside of the shelter. A vertical radiator uses Y as axis.
     vec3 marker=vec3(6.363*sign(local.x),-2.361,-3.013)-local;
     diff+=amber*.153/(.37+dot(marker,marker)*23.);
     if(frost>.5){
       vec3 heater=vec3(6.28*sign(local.x),-.716,-3.161)-local;
       glow+=amber*.133*haze*scatterTube(heater.yxz,localV.yxz,d,1.171,.119);
       heater.y-=clamp(heater.y,-1.171,1.171);
       diff+=amber*.239/(.476+dot(heater,heater)*10.2);
     }else if(oxide<.5){
       vec3 strip=vec3(5.255*sign(local.x),1.808,-4.139)-local;
       vec3 cyan=vec3(.081,.318,.43);
       glow+=cyan*.087*haze*scatterTube(strip,localV,d,.937,.126);
       strip.x-=clamp(strip.x,-.937,.937);
       diff+=cyan/(.769+dot(strip,strip)*21.);
     }
     vec3 backlight=transfer?vec3(.061,.432,.604):vec3(.521,.346,.142);
     if(frost>.5)backlight=transfer?vec3(.143,.537,.458):vec3(.247,.398,.581);
     vec3 signEdge=local-vec3(clamp(local.x,-2.08,2.08),.821,.349);
     diff+=backlight/(.364+dot(signEdge,signEdge)*8.);
     vec3 centre=vec3(0.,.821,.349);
     glow+=backlight*.143*haze*scatterTube(centre-local,localV,d,2.08,.315);
     float shield=smoothstep(-3.861,.13,local.z)*sat((4.294-profile.x)*1.67);
     occlusion*=1.-.281*shield;
     float kiosk=local.x<4.519?3.926:5.113;
     if(transfer){
       vec3 screenLight=vec3(kiosk,-1.158,-.99)-local;
       screenLight.x-=clamp(screenLight.x,-.159,.159);
       diff+=vec3(.028,.147,.209)/(.53+dot(screenLight,screenLight)*48.);
       vec2 keypad=vec2((kiosk-local.x)/.072+2.,(1.074-profile.x)/.081);
       vec2 keyId=floor(keypad+.5);
       bool inPad=all(lessThan(abs(keyId-vec2(2.,.5)),vec2(2.1,.71)));
       if(inPad&&localN.z<-.936&&abs(local.z+.996)<.002){
         float number=mod(keyId.x+5.*keyId.y+1.,10.);
         vec2 keyPos=(keyId-keypad)*vec2(.072,.081)/vec2(.044,.045);
         vec2 label=vec2(.5)-vec2((number+.5-keyPos.x)/10.,(3.5-keyPos.y)/4.);
         float digit=ink(27.,label,aa*3.)*rect(keyPos,vec2(.484),aa*7.);
         base=mix(vec3(.817,.836,.82),vec3(.041,.061,.074),digit);
         glow=vec3(.477,.607,.601)*(.226*(1.-digit));
         rough=.233;
       }
       float chute=thin(profile.x-1.226,.098,.068)*thin(local.x-kiosk,.232,.084);
       occlusion*=1.-.57*chute;
       diff*=1.-.46*chute;
     }else if(type==0&&localN.z<-.91&&abs(local.z-.789)<.004){
       // Each mailbox nameplate is 140 by 52 mm. The engraving uses
       // the actual column and floor of the housing, never its seed.
       vec2 spacing=vec2(.499,.314);
       vec2 cell=vec2(local.x-3.483,profile.x-1.168)/spacing;
       vec2 j=floor(cell+.5);
       vec2 address=vec2(5.,2.)-j;
       vec2 offset=(cell-j)*spacing/vec2(.14,.052);
       vec2 uv=.5-(address+.5-offset)/vec2(6.,4.);
       float engraving=ink(27.,uv,aa*4.)*rect(offset,vec2(.5),aa*8.);
       base=mix(vec3(.856,.832,.798),vec3(.059,.072,.081),engraving);
       rough=.421;
     }
     // Radio reader and its small status light beneath the screen.
     vec2 pad=vec2(abs(local.x)-1.868,profile.x-1.271);
     if(abs(local.z-.3815)<.002&&localN.z<-.9&&abs(pad.x)<.094&&abs(pad.y)<.075){
       vec2 pinCentre=vec2(pad.x+.028,pad.y);
       float curves=thin(length(pinCentre)-.025,.0028,aa)+thin(length(pinCentre)-.043,.0028,aa);
       curves+=thin(length(pinCentre)-.061,.0028,aa);
       float glyph=sat(curves)*step(abs(pinCentre.y),pinCentre.x);
       glyph+=thin(length(pinCentre)-.006,.006,aa);
       base=mix(vec3(.041,.065,.072),vec3(.78,.839,.774),sat(glyph));
       glow+=vec3(.231,.391,.322)*sat(glyph);
       rough=.261+.129*grit;
     }
     vec3 pilot=vec3(abs(local.x)-1.868,profile.x-1.443,local.z-.38);
     diff+=vec3(.024,.172,.119)/(.48+dot(pilot,pilot)*118.);
     if(!transfer&&local.x>3.08&&local.x<6.518&&local.z>.72&&local.z<.897){
       vec2 cell=vec2((local.x-3.561)/.499,(profile.x-1.209)/.314);
       vec2 face=(cell-floor(cell+.5))*vec2(.499,.314);
       vec2 cylinder=face-vec2(.139,-.051);
       float disk=length(cylinder);
       if(profile.x>1.041&&profile.x<2.01){
         float shadow=rect(face-vec2(0.,.06),vec2(.177,.026),.031);
         occlusion*=1.-.39*shadow-.238*thin(disk,.042,.043);
         diff*=1.-.436*shadow;
         if(disk<.033&&localN.z<-.89&&abs(local.z-.772)<.0025){
           float rim=thin(disk-.019,.002,aa);
           float pin=thin(disk,.016,aa);
           float key=thin(cylinder.x,.003,aa)*thin(cylinder.y,.011,aa);
           if(type==7){
             glow*=.157+.771*rim+.71*pin;
           }else{
             base=mix(base,vec3(.723,.761,.746),pin);
             base=mix(base,vec3(.045),sat(key+rim));
             rough=.278;
             gloss=.76;
           }
         }
       }
       vec3 indicator=vec3(local.x-4.698,profile.x-1.472,local.z-.772);
       diff+=vec3(.018,.098,.121)/(.336+dot(indicator,indicator)*247.);
     }
     if(local.x< -2.827&&local.x> -6.416&&profile.x>.469&&profile.x<1.314&&local.z>.641&&local.z<1.426){
       // Cushion welting and paired stitch marks on exchangeable pads.
       if(type==22||type==14){
         bool upright=profile.x>.742||local.z>1.128;
         float x=.687*(fract((local.x+4.663)/.687+.5)-.5);
         vec2 fabric=vec2(x,upright?profile.x-.988:local.z-.968);
         vec2 edge=vec2(upright?.214:.268,upright?.259:.189)-abs(fabric);
         float border=min(edge.x,edge.y);
         float weld=thin(border,.007,aa);
         float needle=thin(border-.013,.002,aa)*seam(fabric.x+fabric.y,.014,.004,aa);
         float body=thin(fabric.x,.127,aa+.053);
         // The turned-down piping has almost no projected area on the
         // sitting surface. Unroll the border onto the two visible axes.
         vec2 weave=fabric;
         if(abs(localN.x)>.71)weave.x=upright?local.z:profile.x;
         else if(!upright&&abs(localN.z)>.71)weave.y=profile.x;
         else if(upright&&abs(localN.y)>.71)weave.y=local.z;
         float material=grain(weave*vec2(116.,181.));
         // Alternate warp and weft at the true yarn pitch. Filter them
         // out before the pattern can alias into the distant upholstery.
         vec2 thread=weave*vec2(248.,316.);
         float twill=sin(6.28318*thread.x)*sin(6.28318*thread.y);
         float scale=1.-smoothstep(.00058,.0021,aa);
         material+=.127*scale*twill;
         relief+=scale*.096*vec2(cos(6.28318*thread.x),twill);
         float finish=.732+.187*material+.326*body+.179*grit;
         float cuff=thin(abs(fabric.x)-.161,.017,.018);
         if(frost>.5)base=mix(base,vec3(.226,.371,.462),.841);
         else if(oxide<.5&&!transfer)base=mix(base,vec3(.226,.358,.261),.794);
         base*=finish-.481*weld-.154*cuff;
         base+=vec3(.23,.173,.128)*needle;
         relief+=sign(fabric)*vec2(.041*body,.114*weld);
         rough=.594+.172*grit+.128*weld;
         occlusion*=.61+.39*smoothstep(.668,.856,profile.x+.113*float(!upright));
       }
       diff+=vec3(.239,.134,.071)*(.53+.47*localN.y);
     }
     if(profile.x<.193){
       vec2 chair=local.xz-vec2(-4.663,1.016);
       float seat=rect(chair,vec2(1.714,.391),.271);
       float foot=rect(vec2(abs(chair.x)-1.271,chair.y),vec2(.283,.356),.053);
       vec2 machine=local.xz-(transfer?vec2(kiosk,-.63):vec2(4.81,1.261));
       vec2 halfSize=transfer?vec2(.461,.371):vec2(1.615,.437);
       float stem=rect(machine,halfSize,.14);
       float seatShade=sat(.371*seat+.398*foot+.742*stem);
       occlusion*=1.-seatShade;
       diff*=1.-seatShade;
       base*=1.-.324*seatShade;
     }
   }else if(inverter||transformer){
     vec3 pivot=inverter?vec3(sign(local.x)*4.82+.307,-.757,.699):vec3(2.93,-1.497,-5.644);
     vec3 hue=inverter?vec3(.042,.271,.133):vec3(.067,.172,.302);
     vec3 gap=local-pivot;
     gap.x-=clamp(gap.x,-.109,.109);
     diff+=hue/(.481+dot(gap,gap)*162.);
     glow+=hue*.269*haze*scatterTube(pivot-local,localV,d,.112,.057);
     if(transformer){
       vec3 source=vec3(0.,1.215,sign(local.z)*5.551);
       vec3 hood=stripLight(local,localN,localV,source,2.207,rough);
       diff+=vec3(1.,.561,.252)*hood.z*(.664*hood.x+.724*hood.y);
       glow+=vec3(.164,.097,.041)*haze*scatterTube(source-local,localV,d,2.206,.135);
     }
   }else if(freight){
     vec3 hood=stripLight(local,localN,localV,vec3(-1.67,.597,-1.161),2.927,rough);
     diff+=vec3(1.,.411,.174)*hood.z*(.72*hood.x+.55*hood.y);
     float lid=floor((local.x-1.96)/1.223);
     if(type==15&&lid>=0.&&lid<3.&&localN.z<-.6){
       vec2 q=vec2(local.x-(2.57+1.223*lid),profile.x-1.853);
       float stripe=thin(q.y+.988,.053,aa)*thin(q.x,.469,aa);
       float mark=ink(lid<1.?5.:lid<2.?6.:12.,(q-vec2(0.,.788))/vec2(.614,.272),aa*3.);
       base=mix(base,vec3(.86,.593,.281),stripe*.87+mark);
     }
   }else if(gate){
     float tube=scatterTube(vec3(0.,1.225,-1.97)-local,localV,d,5.97,.17);
     float secondary=scatterTube(vec3(-1.67,.825,-1.241)-local,localV,d,2.88,.092);
     float cyan=scatterTube(vec3(3.98,-.094,-1.05)-local,localV,d,.97,.201);
     glow+=haze*(vec3(.194,.116,.051)*(tube+.827*secondary)+vec3(.023,.096,.112)*cyan);
     vec3 spot=stripLight(local,localN,localV,vec3(0.,1.225,-1.97),5.97,rough);
     diff+=vec3(1.,.51,.204)*spot.z*(.671*spot.x+.737*spot.y);
     vec3 hood=stripLight(local,localN,localV,vec3(-1.67,.825,-1.241),2.88,rough);
     diff+=vec3(1.,.524,.221)*hood.z*(.309*hood.x+.399*hood.y);
     vec3 entry=stripLight(local,localN,localV,vec3(3.98,-.437,-1.032),1.035,rough);
     diff+=vec3(1.,.621,.31)*entry.z*(.25*entry.x+.19*entry.y);
     vec3 signEdge=local-vec3(clamp(local.x,3.01,4.95),-.094,-1.05);
     diff+=vec3(.049,.397,.495)/(.51+dot(signEdge,signEdge)*9.6);
     vec3 inset=local-vec3(2.931,-1.775,-1.02);
     diff+=vec3(.007,.143,.211)/(.36+dot(inset,inset)*19.);
     if(abs(inset.x)<.27&&abs(inset.y)<.329&&local.z<-.952){
       vec2 screw=abs(vec2(local.x-2.931,profile.x-1.497))-vec2(.181,.194);
       float underNut=thin(length(screw)-.012,.004,aa);
       float housing=rect(inset.xy,vec2(.154,.104),.013);
       vec2 buttons=vec2(abs(inset.x)-.068,profile.x-1.405);
       float socket=1.-smoothstep(.052,.074,length(buttons));
       float shade=(.52*housing+.422*socket)*smoothstep(-1.022,-.981,local.z);
       occlusion*=1.-.471*underNut-shade;
       base*=1.-.41*underNut-.371*shade;
     }
     float shelter=sat((4.6-profile.x)*.94)*smoothstep(-2.73,-.7,local.z);
     occlusion*=1.-.285*shelter;
     vec3 roller=stripLight(local,localN,localV,vec3(-1.67,.66,-.589),2.956,rough);
     diff+=vec3(1.,.376,.093)*roller.z*(.232*roller.x+.216*roller.y);
     if(type==7&&abs(local.x-2.934)<.13&&abs(profile.x-1.591)<.072){
       vec2 id=vec2(local.x-2.934,profile.x-1.591)/vec2(.216,.129);
       float screen=ink(13.,id,aa*6.);
       base=vec3(.014,.056,.063);
       float scan=.5+.5*sin(clockSeconds*1.139);
       float rule=thin(id.y+.379,.009,aa*6.)*thin(id.x,.392,aa*6.);
       float scanline=seam(id.y,.022,.0046,aa*7.);
       float polarizer=.93+.138*sat(dot(localN,localV))-.096*scanline;
       glow=vec3(.193,.834,.967)*(.087+1.044*screen+.043*scan+.29*rule)*polarizer;
       rough=.149;gloss=.416;
     }
     // Physical call and cancel controls below the credential reader.
     vec2 button=vec2(abs(local.x-2.931)-.068,profile.x-1.405);
     float r=length(button);
     if(type==21&&r<.037&&local.z< -1.043&&localN.z<-.78){
       bool call=local.x>2.931;
       vec3 indicator=call?vec3(.186,.926,.716):vec3(1.,.362,.176);
       float mark;
       if(call){
         float dome=length(vec2(button.x,max(0.,button.y-.002)));
         float bell=thin(dome,.012,aa)*smoothstep(-.012-aa,-.01+aa,button.y);
         float lip=thin(button.y+.011,.002,aa)*thin(button.x,.016,aa);
         float clapper=thin(length(button+vec2(0.,.016)),.003,aa);
         mark=max(clapper,max(lip,bell));
       }else{
         mark=thin(abs(button.x)-abs(button.y),.0031,aa)*thin(r,.019,aa);
       }
       float rim=thin(r-.029,.0015,aa);
       float highlight=.479+.517*smoothstep(-.02,.02,button.y);
       base=vec3(.06,.074,.086)*highlight;
       glow+=indicator*(.039+.856*mark+.309*rim);
       rough=.178;
       gloss=.291;
     }
     vec3 callCenter=vec3(2.999,-1.95,-1.047)-local;
     diff+=vec3(.013,.166,.119)/(.47+dot(callCenter,callCenter)*219.);
     vec3 cancelCenter=vec3(2.863,-1.95,-1.047)-local;
     diff+=vec3(.162,.054,.017)/(.47+dot(cancelCenter,cancelCenter)*219.);
   }else if(suspended){
     vec3 tube=stripLight(local.yxz,localN.yxz,localV.yxz,vec3(0.,0.,-.565),.82,rough);
     diff+=vec3(1.,.631,.379)*tube.z*(.226*tube.x+.315*tube.y);
   }else if(panel){
     float hazeLight=scatterTube(vec3(0.,1.238,-.341)-local,localV,d,.885,.093);
     glow+=haze*vec3(.128,.066,.026)*hazeLight;
     vec3 spot=stripLight(local,localN,localV,vec3(0.,1.238,-.341),.885,rough);
     diff+=vec3(1.,.535,.237)*spot.z*(.089*spot.x+.121*spot.y);
   }else if(vehicle){
     vec3 closer=vec3(sign(local.x)*.737,-.108,-2.638)-local;
     float mainLamp=scatterTube(closer,localV,d,.177,.099);
     float signal=scatterTube(vec3(0.,1.09,-.514)-local,localV,d,.584,.123);
     glow+=haze*(vec3(.229,.278,.321)*mainLamp+vec3(.281,.139,.027)*signal);
     vec3 spot=stripLight(local.zyx,localN.zyx,localV.zyx,vec3(-3.44,3.335,-3.25),5.97,rough);
     diff+=vec3(1.,.538,.215)*spot.z*(2.14*spot.x+2.63*spot.y);
     vec3 beacon=local-vec3(clamp(local.x,-.595,.595),1.09,-.514);
     diff+=vec3(.32,.097,.021)/(.426+dot(beacon,beacon)*12.);
     vec3 lamp=vec3(abs(local.x)-.737,local.y+.11,local.z+2.585);
     vec3 tow=vec3(abs(local.x)-.908,local.y+.563,local.z+2.648);
     diff+=vec3(1.,.81,.57)*(.09/(.284+dot(lamp,lamp)*16.)+.04/(.148+dot(tow,tow)*19.));
   }else{
     vec3 spot=stripLight(local,localN,localV,vec3(0.,4.55,.94),5.97,rough);
     diff+=vec3(1.,.53,.211)*spot.z*(1.51*spot.x+.93*spot.y);
     if(piece>7.5){
       vec2 under=local.xz-vec2(3.44,-2.31);
       vec2 tyre=abs(under)-vec2(1.65,.939);
       float tyrePatch=rect(tyre,vec2(.141,.183),.138);
       float chassis=rect(under,vec2(2.581,.987),.441);
       float blocking=.861*chassis+.132*tyrePatch;
       base*=1.-.35*chassis-.41*tyrePatch;
       occlusion*=1.-blocking;
       diff*=1.-blocking;
       float throwM=-under.x-2.59;
       float distanceToBeam=(abs(under.y)-.737)/max(.11,.179+.31*throwM);
       float beam=exp(-distanceToBeam*distanceToBeam)*smoothstep(0.,2.71,throwM);
       diff+=vec3(.823,.934,1.013)*beam/(1.+.086*throwM*throwM);
       if(localN.y>.793){
         // Finite emitter reflected in the mineral film on the stand.
         vec3 bounce=reflect(-localV,localN);
         float height=(1.104-local.y)/max(.031,bounce.y);
         vec2 lamps=under+height*bounce.xz;
         vec2 spec=vec2(lamps.x+2.585,abs(lamps.y)-.737);
         spec/=vec2(.487,.169)+.097*height;
         float spill=exp(-dot(spec,spec))*smoothstep(-.24,.74,throwM);
         diff+=vec3(1.39,1.61,1.92)*spill;
       }
     }
   }
   lightFill=diff;
 }
`
