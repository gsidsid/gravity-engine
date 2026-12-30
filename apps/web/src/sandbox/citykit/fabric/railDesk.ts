// The pressure cell is shared by both windscreens and both side lights.
// Intersect rigid assemblies in carriage metres, with shoulders clipped in
// two planes. No additional car meshes, transparency pass or depth writes.
export const deskHit = String.raw`
            // Two dissimilar workstations. The main position is left of
            // centre. The relief position is set back, with a narrower
            // cushion, a stowed inspection display and a short clipboard.
            for(int part=0;part<14;part++){
              float hand=part%2==0?-1.:1.;
              float relief=step(.0,hand);
              float seatX=hand*(.946+.091*relief);
              float seatY=2.579-.094*relief;
              float seatZ=8.931-.137*relief;
              vec3 centre,halfSize;
              vec2 cut;
              int item;
              if(part==0){
                // Continuous dash rail on the sill. Its entire top is
                // aft of the slope even at the lowest glass shoulder.
                centre=vec3(0.,2.337,10.482);
                halfSize=vec3(1.973,.246,.448);
                cut=vec2(.102,.192);
                item=1;
              }else if(part==1){
                // Screw-fixed repeater tied into the centre mullion.
                centre=vec3(0.,3.836,9.223);
                halfSize=vec3(.647,.192,.219);
                cut=vec2(.027,.061);
                item=4;
              }else if(part<4){
                centre=vec3(seatX,seatY,seatZ);
                halfSize=vec3(.379-.058*relief,.478,.154);
                cut=vec2(.129,.077);
                item=2;
              }else if(part<6){
                centre=vec3(seatX,seatY+.586,seatZ-.024);
                halfSize=vec3(.277-.051*relief,.148,.131);
                cut=vec2(.067,.049);
                item=3;
              }else if(part<8){
                // Display faces towards its chair. Front glass reveals
                // dark fins, a return lip and spill below the hood.
                centre=vec3(seatX,2.691-.027*relief,10.404+.047*relief);
                halfSize=vec3(.528-.182*relief,.113-.027*relief,.229);
                cut=vec2(.067,.095);
                item=15;
              }else if(part<10){
                centre=vec3(hand*(1.661-.122*relief),2.687-.048*relief,10.098);
                halfSize=vec3(.079,.129-.048*relief,.072);
                cut=vec2(.039,.024);
                item=16;
              }else{
                float outside=part>=12?1.:-1.;
                centre=vec3(seatX+hand*outside*(.344-.058*relief),seatY-.131,seatZ+.281);
                halfSize=vec3(.061,.056,.302);
                cut=vec2(.023,.032);
                item=17;
              }
              vec3 along=(centre-origin)*invRay,reachBox=halfSize*abs(invRay);
              vec3 entry=along-reachBox,exitBox=along+reachBox;
              float hit=max(entry.x,max(entry.y,entry.z));
              float last=min(depth,min(exitBox.x,min(exitBox.y,exitBox.z)));
              if(hit<=.0||hit>=last)continue;
              // Clip against +/-x+y and +/-x+z. Only the few candidates
              // surviving the slab interval need the two mitre pairs.
              vec3 p=origin+travel*hit-centre;
              vec4 slant=vec4(p.x+p.y,p.y-p.x,p.x+p.z,p.z-p.x);
              vec4 high=halfSize.x+halfSize.yyzz-cut.xxyy;
              vec4 dir=vec4(travel.x+travel.y,travel.y-travel.x,
                            travel.x+travel.z,travel.z-travel.x);
              vec4 move=(slant-high)/max(-dir,vec4(.00001));
              float inset=max(.0,max(max(move.x,move.y),max(move.z,move.w)));
              if(hit+inset>=last||any(greaterThan(slant+inset*dir,high+.00004)))continue;
              vec3 n;
              if(inset>0.){
                n=(inset==move.x?vec3(1.,1.,0.):inset==move.y?vec3(-1.,1.,0.):
                   inset==move.z?vec3(1.,0.,1.):vec3(-1.,0.,1.))*.70710678;
              }else{
                n=entry.x==hit?vec3(-advance.x,0.,0.):
                  entry.y==hit?vec3(0.,-advance.y,0.):vec3(0.,0.,-advance.z);
              }
              depth=hit+inset;
              localHit=p+travel*inset;
              panelNormal=n;
              laneIndex=relief;
              heading=hand;
              fixture=item;
            }
`

// Reflect the light of the kick panels, the two shaded instrument
// clusters and the director's panel only on their individual neighbours.
export const deskTrim = String.raw`
          else if(driving){
            vec3 p=abs(localHit);
            float crown=max(.0,panelNormal.y);
            float faceOn=max(.0,panelNormal.z);
            float sideLit=abs(panelNormal.x);
            float index=laneIndex;
            float faceShade=.613+.285*faceOn+.582*crown;
            vec3 steel=mix(vec3(.113,.124,.126),vec3(.152,.189,.208),polarLine);
            vec3 pad=mix(vec3(.195,.102,.056),vec3(.102,.136,.161),polarLine);
            vec3 lamp=mix(vec3(1.,.461,.134),vec3(.318,.701,.854),polarLine);
            float scuff=siteNoise(vec2(Q.x*19.+Q.z*14.,Q.y*87.))-.5;
            if(fixture==1){
              // Defroster flutes inset in a continuous aluminium pressing.
              // The release covers and the rail below it use separate dies.
              float nose=abs(Q.z-10.787),loc=abs(across-.934);
              float grille=1.-smoothstep(.034,.065+aa,nose);
              float fins=1.-smoothstep(.009,.022+aa,.057*abs(fract(Q.x/.057)-.5));
              float seam=1.-smoothstep(.003,.014+aa,abs(loc-.719));
              float catchLight=1.-smoothstep(.006,.031+aa,abs(Q.y-2.549));
              float edge=1.-smoothstep(.007,.019+aa,abs(Q.z-10.884));
              float bolt=1.-smoothstep(.009,.022+aa,length(vec2(loc-.653,Q.z-10.747)));
              inside=mix(shell*.91,steel*.76,smoothstep(.726,.77,loc))*faceShade;
              inside+=steel*(.365*catchLight+.21*edge+.63*bolt)*crisp;
              inside*=1.-.672*seam-.574*grille*(.49+.51*fins)*crown;
              inside*=1.-.45*(1.-smoothstep(.0,.163,abs(Q.z-10.625)))*crown;
              float strip=1.-smoothstep(.012,.035+aa,max(abs(Q.y-2.476),loc-.443));
              inside+=lamp*.117*strip*faceOn;
            }else if(fixture==2||fixture==3){
              // Separate shoulder and neck pads. R1 bolster leather picks
              // up the warm overhead lamp. F2 wears a grey webbing cover.
              bool neck=fixture==3;
              float breadth=(neck?.277:.379)-(neck?.051:.058)*index;
              float top=neck?.148:.478;
              float clip=neck?.067:.129;
              float edge=min(min(breadth-p.x,top-localHit.y),
                             .7071*(breadth+top-clip-p.x-localHit.y));
              float welt=1.-smoothstep(.004,.013+aa,abs(edge-.034));
              float stitch=1.-smoothstep(.004,.012+aa,abs(edge-.065));
              float join=1.-smoothstep(.012,.067+aa,abs(localHit.y+(neck?.128:-.412)));
              float well=smoothstep(.036,.113,p.x-breadth+.169);
              float pipe=1.-smoothstep(.005,.015+aa,abs(p.x-breadth+.168));
              float ribs=1.-smoothstep(.011,.025+aa,.098*abs(fract((localHit.y+.012)/.098)-.5));
              float seatLight=light.r*(.091+.274*crown)*smoothstep(-.16,.429,localHit.y+.136);
              vec3 fabric=mix(cushion*1.28,pad*.46,index);
              inside=neck?pad*(.83+.22*faceOn):mix(fabric,pad*.732,well);
              if(neck){
                float backer=1.-smoothstep(.019,.041+aa,abs(localHit.y+.091));
                float edgePad=1.-smoothstep(.008,.021+aa,abs(p.x-breadth+.086));
                inside=mix(inside,shell*.55,.649*backer);
                inside+=steel*.336*edgePad*crisp;
              }else{
                float shoulder=smoothstep(.171,.338,localHit.y);
                float band=1.-smoothstep(.012,.031+aa,abs(localHit.x+heading*(breadth-.117)));
                float latch=1.-smoothstep(.014,.035+aa,abs(localHit.y-.263));
                inside*=1.-.243*ribs*crisp*(1.-well);
                inside=mix(inside,pad,shoulder*(.521-.389*index));
                inside=mix(inside,shell*.724,band*.853);
                inside+=steel*(.412*pipe+.496*latch*band)*crisp;
              }
              inside*=faceShade*(1.+.206*scuff*fibre);
              inside+=light*(seatLight+.053*welt+.043*crisp*stitch);
              inside*=1.-.541*join-.219*sideLit;
            }else if(fixture==4){
              // Guard's repeater with two shielded status banks under a
              // deep visor. Its top skirt bolts back to the ceiling.
              vec2 d=vec2(localHit.x,localHit.y+.061);
              float pocket=max(max(abs(d.x)-.557,abs(d.y)-.077),abs(d.x)+abs(d.y)-.601);
              float trim=1.-smoothstep(.006,.024+aa,abs(pocket));
              float window=1.-smoothstep(-aa,aa,pocket);
              float bank=1.-smoothstep(.016,.033+aa,abs(d.y-.009));
              float spot=1.-smoothstep(.021,.038+aa,.102*abs(fract((d.x+.055)/.102)-.5));
              float enabled=1.-smoothstep(.034,.061+aa,abs(d.x+.232)-.197);
              float relayBox=1.-smoothstep(.011,.027+aa,abs(d.x-.393)-.101);
              inside=(shell*.75+steel*(.473*trim+.297*step(.041,localHit.y)))*faceShade;
              inside=mix(inside,shell*.384,window);
              inside+=window*bank*faceOn*(relay*spot*(.099+.445*enabled)+lamp*.518*relayBox);
            }else if(fixture==15){
              // The back of the operator's display is a dark shrouded
              // heat sink. Only the aisle side receives the active image.
              float width=.528-.182*index;
              float ledge=.113-.027*index;
              float gloss=1.-smoothstep(.006,.023+aa,abs(localHit.y-ledge+.021));
              float padX=width-p.x;
              float slots=1.-smoothstep(.009,.023+aa,.061*abs(fract(localHit.x/.061)-.5));
              float duct=1.-smoothstep(.023,.039+aa,max(abs(localHit.y+.017),-padX+.139));
              float notch=1.-smoothstep(.003,.017+aa,abs(padX-.109));
              float latch=1.-smoothstep(.019,.041+aa,max(abs(padX-.063),abs(localHit.y+.019)));
              float rim=1.-smoothstep(.008,.026+aa,abs(localHit.z-.184));
              float stripe=1.-smoothstep(.009,.032+aa,abs(Q.z-10.255));
              inside=mix(shell*1.17,steel*.563,crown*.52);
              inside+=steel*(.337*gloss+.276*rim*crown+.332*latch*faceOn);
              inside*=faceShade*(1.-.475*notch-.739*duct*slots*faceOn*crisp);
              // Front and top see the remote side of the instrument.
              // A small recess for the removable filter, its shoulder,
              // and a stamped inspection catch read even on high passes.
              float panel=max(max(.137-padX,p.z-.116),p.z-padX+.057);
              float port=1.-smoothstep(-aa,aa,panel);
              float seam=1.-smoothstep(.004,.016+aa,abs(panel));
              float lip=1.-smoothstep(.006,.019+aa,abs(panel-.026));
              float crest=1.-smoothstep(.008,.021+aa,abs(localHit.z+.031));
              float key=1.-smoothstep(.009,.024+aa,max(abs(localHit.x+.069*heading)-.064,p.z-.017));
              float filterSlots=(.709+.291*crisp*slots)*port;
              vec3 top=inside*(1.-.438*filterSlots-.349*seam)+steel*.231*lip;
              top+=index*steel*.388*crest*port+(1.-index)*binding*.247*key;
              top*=1.+.18*scuff*crisp;
              inside=mix(inside,top,crown);
              inside+=lamp*(.166*stripe*crown+.144*latch*index);
              inside+=relay*.217*max(.0,-panelNormal.z)*(1.-notch);
            }else if(fixture==16){
              // Replaceable braking handle and smaller map holder.
              float grip=smoothstep(.019,.047,localHit.y+.038*index);
              float chrome=1.-smoothstep(.014,.026+aa,p.x);
              float detent=1.-smoothstep(.006,.017+aa,abs(localHit.y+.006));
              inside=mix(shell+steel*.61*chrome,mix(vec3(.397,.067,.014),pad,index),grip);
              inside*=faceShade*(1.-.647*detent);
              inside+=light*(.041*grip+.089*crown);
            }else{
              float end=smoothstep(.174,.217,localHit.z);
              float welt=1.-smoothstep(.008,.017+aa,abs(localHit.y-.016));
              inside=mix(pad*.57,shell,end)*faceShade+steel*.18*welt;
            }
          }
`

export const deskWash = String.raw`
            // A pair of inward-facing lamps under the brows, tightly
            // screened from the front glass. Readout spill falls on the
            // desk and near arms. The rear partition has its own wash.
            float under=max(abs(across-.964)-.26,.0);
            float airGap=max(.0,10.161-Q.z);
            float readout=exp(-4.18*under-2.26*airGap-4.162*abs(Q.y-2.604));
            float shelf=1.-smoothstep(10.153,10.584,Q.z);
            float hood=.139+.861*shelf;
            float lampFall=exp(-1.552*abs(across-1.263)-1.714*abs(Q.z-8.882));
            float returnLight=smoothstep(2.153,3.572,Q.y);
            inside+=relay*.102*readout*hood;
            inside+=light*.081*lampFall*returnLight;
            fade*=.768+.131*daylight;
            fade*=1.-.261*(1.-smoothstep(.0,.233,2.243-across))*
                  (1.-smoothstep(.0,.371,Q.z-8.341));
`
