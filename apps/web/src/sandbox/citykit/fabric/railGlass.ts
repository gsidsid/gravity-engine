import type { Works } from '../../port/kit'

// R1 and F2 use separate transforms for the two sliding plugs and the car.
// A point on a plug stays in its own closed-door datum. The real opening
// (including its grab rails and floor lamps) is cut through the body mesh.
// Use the high end of the negative-V laminate band, above the apron fleet.
// One affine coordinate pair per plane survives triangulation and clipping.
const frontSum = 3.208 + 10.599 + .041 * Math.SQRT2

export function indexRailGlass(work: Works, start: number, ice: boolean) {
  const { pos, norm, uv } = work.g.content()
  for (let i = start; i * 3 < pos.length; i++) {
    const v = uv[2 * i + 1]
    if (v > -10 || v < -11) continue
    const u = uv[2 * i]
    if (Math.abs(u) > .211 || Math.abs(u) < .017) continue
    const x = pos[3 * i], y = pos[3 * i + 1], z = pos[3 * i + 2]
    const side = Math.abs(x)
    const zone =
      u < 0 && Math.abs(side - 2.474) < .0001 ? 0 :
      Math.abs(side - 2.506) < .0001 ? 1 :
      Math.abs(side - 1.631) < .0001 ? 2 :
      Math.abs(side - 2.406) < .0001 ? 3 :
      norm[3 * i + 2] > .704 && Math.abs(y + z - frontSum) < .0001 ? 4 : -1
    if (zone < 0) continue
    const hand = zone === 4 ? x : norm[3 * i]
    const slot = zone * 2 + (hand < 0 ? 0 : 1)
    const along = .5 + (zone === 4 ? x / 4.2 : z / 24)
    uv[2 * i] = .96875 + (slot + .0625 + .875 * along) / 512
    uv[2 * i + 1] = -10 - (ice ? .5 : 0) - .0625 - .375 * ((y - 1.9) / 2.3)
  }
}

export const intercityPane = String.raw`
    bool intercity=coatId==3.&&vDiffuseUV.x>.96875&&vDiffuseUV.x<.98828125;
    int coachPlane=0;
    float coachSide=1.,polarLine=0.;
    if(intercity){
      float coachCode=(vDiffuseUV.x-.96875)*512.;
      float coachV=-vDiffuseUV.y-10.;
      polarLine=step(.5,coachV);
      float coachRise=coachV-.5*polarLine;
      intercity=fract(coachCode)>.06&&fract(coachCode)<.94&&coachRise>.062&&coachRise<.438;
      if(intercity){
        coachPlane=int(coachCode*.5);
        coachSide=2.*(floor(coachCode)-float(coachPlane)*2.)-1.;
        q.x=(fract(coachCode)-.5)/.875*(coachPlane==4?4.2:24.);
        q.y=1.9+(coachRise-.0625)*(2.3/.375);
      }
    }
`

// The carriage has a central aisle with paired seats, a luggage shelf
// and twin light troughs. Intersect one repeated bay per side only. The
// first backrest along the ray is selected at the aisle or side return,
// so even an oblique view along a whole row has constant cost.
const fittings = String.raw`
          int fixture=0;
          vec3 localHit=vec3(0.), panelNormal=vec3(0.);
          for(int part=0;part<6;part++){
            float hand=part%2==0?-1.:1.;
            vec3 centre,halfSize;
            int item;
            if(driving){
              // Raised instrument bridge, independent driver and observer
              // seats, and the suspended route repeater above the console.
              if(part==0){
                centre=vec3(0.,2.365,10.414); halfSize=vec3(1.896,.227,.526); item=1;
              }else if(part<3){
                centre=vec3(.914*hand,2.512,8.906); halfSize=vec3(.369,.556,.143); item=2;
              }else if(part<5){
                centre=vec3(.914*hand,3.118,8.902); halfSize=vec3(.228,.153,.116); item=3;
              }else{
                centre=vec3(0.,3.749,9.285); halfSize=vec3(.647,.126,.175); item=4;
              }
            }else if(plug){
              // The brass foot and vertical return share the station of
              // the bent grab tube on each physical doorway cheek.
              if(part<2){
                centre=vec3(coachSide*1.718,2.025,.787*hand); halfSize=vec3(.041,.774,.041); item=5;
              }else if(part<4){
                centre=vec3(.116*coachSide,2.907,.787*hand); halfSize=vec3(1.493,.041,.041); item=5;
              }else{
                centre=vec3(-1.548*coachSide,3.423,.787*hand); halfSize=vec3(.041,.381,.041); item=5;
              }
            }else if(part<2){
              centre=vec3(1.833*hand,3.411,0.); halfSize=vec3(.397,.087,5.691); item=6;
            }else if(part<4){
              centre=vec3(1.426*hand,1.752,0.); halfSize=vec3(.697,.163,5.597); item=7;
            }else{
              vec2 enter=(vec2(1.429*hand,2.243)-origin.xy)*invRay.xy-vec2(.693,.471)*abs(invRay.xy);
              float startZ=origin.z+travel.z*max(.0,max(enter.x,enter.y));
              float row=floor((startZ*advance.z-.091)/.8245)+1.;
              centre=vec3(1.429*hand,2.243,clamp(row,-6.,6.)*.8245*advance.z);
              halfSize=vec3(.693,.471,.091); item=8;
            }
            vec3 along=(centre-origin)*invRay,reachBox=halfSize*abs(invRay);
            vec3 entry=along-reachBox,exitBox=along+reachBox;
            float hit=max(entry.x,max(entry.y,entry.z));
            if(hit>.0&&hit<depth&&hit<min(exitBox.x,min(exitBox.y,exitBox.z))){
              depth=hit;
              localHit=origin+hit*travel-centre;
              panelNormal=entry.x==hit?vec3(-advance.x,0.,0.):
                entry.y==hit?vec3(0.,-advance.y,0.):vec3(0.,0.,-advance.z);
              fixture=item;
            }
          }
`

const bulkheads = String.raw`
          vec3 Q=origin+depth*travel;
          float aa=clamp(.003+pixel*(.49+.14*depth),.004,.19);
          vec3 light=mix(vec3(1.,.765,.496),vec3(.953,.893,.728),polarLine);
          vec3 paint=mix(vec3(.232,.199,.156),vec3(.186,.227,.235),polarLine);
          vec3 cushion=mix(vec3(.019,.047,.056),vec3(.041,.038,.055),polarLine);
          vec3 relay=mix(vec3(.102,.692,.661),vec3(.163,.546,.94),polarLine);
          float across=abs(Q.x), aft=abs(Q.z);
          vec3 inside;
          if(fixture==0){
            // Floor thresholds, routed ceiling and recessed LED channels.
            if(roomExit.y==depth){
              float station=plug?across:aft;
              float crossRun=plug?aft:across;
              float rib=abs(fract(station/1.649)-.5)*1.649;
              float groove=1.-smoothstep(.004,.014+aa,rib);
              if(Q.y<2.){
                float carpet=smoothstep(.614,.752,crossRun);
                float guide=1.-smoothstep(.016,.029+aa,abs(crossRun-(plug?.832:.612)));
                inside=vec3(.046,.061,.069)*(1.-.4*carpet-.25*groove)+guide*relay*.41;
              }else{
                float channel=abs(crossRun-(plug?.47:driving?1.477:1.074));
                float lamp=(1.-smoothstep(.047,.069+aa,channel))*(1.-groove);
                float spill=1.-smoothstep(.034,.631,channel);
                float slots=abs(fract(station/.071)-.5);
                float vent=(1.-smoothstep(.083,.109+aa,abs(crossRun-.31)))*
                  (1.-smoothstep(.13,.22+aa*9.,slots));
                inside=paint*(.806-.34*groove-.31*vent)+light*(.194*spill+1.89*lamp);
              }
            }else if(roomExit.z==depth&&!plug){
              // Interlocked pocket door into each end lobby. The driving
              // divider has a narrow sidelight instead of another display.
              float door=max(across-.63,abs(Q.y-2.4)-1.156);
              float trim=1.-smoothstep(.01,.036+aa,abs(door));
              float window=max(across-(driving?.252:.446),abs(Q.y-2.848)-.412);
              float through=1.-smoothstep(-aa,aa,window);
              float latch=1.-smoothstep(.012,.025+aa,max(abs(across-.54),abs(Q.y-2.424)-.217));
              float flag=1.-smoothstep(.016,.031+aa,max(across-.316,abs(Q.y-3.614)));
              inside=paint*(.731-.31*trim-.22*step(.0,door))+
                relay*(flag+.16*through)+light*(.49*latch+.12*through);
            }else if(plug){
              float width=roomExit.z==depth?across:aft;
              float edge=roomExit.z==depth?abs(width-1.055)-.455:abs(width-.452)-.263;
              float field=max(edge,abs(Q.y-2.626)-(roomExit.z==depth?.831:.582));
              float lip=1.-smoothstep(.008,.039+aa,abs(field));
              float stripe=1.-smoothstep(.039,.064+aa,abs(Q.y-2.254));
              vec3 enamel=mix(paint*1.29,vec3(.051,.118,.157),step(.5,float(roomExit.x==depth)));
              inside=mix(paint*.51,enamel,1.-smoothstep(-aa,aa,field))*(1.-.81*lip);
              inside+=light*(.26*stripe+.31*smoothstep(3.,3.78,Q.y));
            }else{
              // Reflected station light behind the opposing translucent
              // windows. Their pitch and jambs match the outer castings.
              float bay=abs(fract(Q.z/1.649+.5)-.5)*1.649;
              float port=driving?max(abs(Q.z-9.11)-.398,abs(Q.y-3.07)-.643):
                max(bay-.738,abs(Q.y-2.964)-.725);
              float opening=1.-smoothstep(-aa,aa,port);
              float rim=1.-smoothstep(.006,.042+aa,abs(port));
              float rail=1.-smoothstep(.014,.034+aa,abs(Q.y-2.078));
              float veil=.51+.49*smoothstep(2.19,3.591,Q.y);
              vec3 sky=mix(vec3(.041,.082,.123),vec3(.412,.649,.839),daylight);
              float distant=smoothstep(.32,.75,siteNoise(vec2(Q.z*.941,3.))*1.19);
              inside=paint*(.72-.52*rim-.21*opening)+sky*opening*veil*(.83-.4*distant);
              inside+=light*(.37*rail+.253*smoothstep(3.05,3.672,Q.y));
            }
          }
`

// The annunciator is deliberately legible through the front screen. The
// operator's own displays face inward, seen as edge spill on their coaming.
const upholstery = String.raw`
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
          }else if(fixture==2||fixture==3||fixture==8){
            float shoulder=fixture==8?2.488:fixture==3?3.163:2.886;
            float width=fixture==8?abs(abs(localHit.x)-.346):abs(localHit.x);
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
            float edge=(abs(panelNormal.x)+abs(panelNormal.y))>.5?.039:abs(localHit.z);
            float gleam=1.-smoothstep(.003,.013+aa,abs(edge-.019));
            inside=vec3(.184,.201,.204)+light*(.59*gleam+.34*max(.0,panelNormal.y));
          }else if(fixture==6){
            // Rack edge, ticket index and recessed task lights at the
            // shelf underside. A brighter strip washes the upholstery.
            float bay=abs(fract(Q.z/.8245+.5)-.5)*.8245;
            float led=(1.-smoothstep(.218,.301+aa,bay))*(1.-smoothstep(.011,.029+aa,abs(Q.y-3.363)));
            float gap=1.-smoothstep(.005,.011+aa,abs(bay-.407));
            float strip=1.-smoothstep(.016,.034+aa,abs(across-1.612));
            inside=vec3(.084,.105,.114)*(.919-.61*gap)+light*(.93*led+.57*strip);
          }else{
            inside=cushion*(.89+.36*step(.5,panelNormal.y));
          }
          float ceilingWash=smoothstep(1.232,3.62,Q.y);
          float paneLight=exp(-1.712*abs(across-1.91))*daylight;
          float fade=.696+.334*ceilingWash+.46*paneLight;
          if(driving){
            float glow=exp(-2.616*abs(Q.y-2.672)-.824*abs(Q.z-10.154));
            inside+=relay*.156*glow;
            fade*=.671+.137*daylight;
          }
          transmitted=mix(transmitted,inside*fade,nearField);
`

export const intercityView = String.raw`
        #ifdef LUMEN
          float daylight=smoothstep(-.109,.183,paneSun.y);
        #else
          float daylight=portStar.w>.5?smoothstep(-.109,.183,portStar.y):1.;
        #endif
        bool driving=coachPlane>=3,front=coachPlane==4;
        bool plug=coachPlane==1||coachPlane==2;
        float nearField=1.-smoothstep(.038,.212,pixel);
        float sill=coachPlane==0?2.179:coachPlane==1?2.193:coachPlane==2?2.043:2.339;
        float lintel=coachPlane==0?3.759:coachPlane==1?3.528:coachPlane==2?3.22:3.806;
        float halfPane=coachPlane==0?.771:coachPlane==1?.405:coachPlane==2?.261:.428;
        float pitch=abs(fract(q.x/1.649+.5)-.5)*1.649;
        float plugOffset=q.x-sign(q.x)*7.19;
        float jamb=coachPlane==0?pitch:plug?abs(abs(plugOffset)-(coachPlane==1?.612:.452)):abs(q.x-9.121);
        float rubber=min(min(q.y-sill,lintel-q.y),halfPane-jamb);
        if(front){
          vec2 rim=vec2(.911,.995)-abs(vec2(abs(q.x)-1.016,(q.y-3.236991378)*1.41421356));
          rubber=min(min(rim.x,rim.y),(rim.x+rim.y-.118)*.70710678);
        }
        seal=(1.-smoothstep(.018,.032+min(.024,pixel),rubber))*nearField;
        vec3 transmitted=mix(vec3(.056,.081,.089),vec3(.116,.135,.148),daylight);
        if(driving)transmitted*=.57;
        if(nearField>0.){
          // finalWorld[1] supplies the graded track's perpendicular on
          // moving stock. A static drawing falls back to upright axes.
          vec3 up=componentP.y>.9&&abs(dot(componentP,componentP)-1.)<.01?
            normalize(componentP):vec3(0.,1.,0.);
          vec3 lr=front?normalize(cross(up,normalW)):coachSide*normalW;
          vec3 fore=cross(lr,up);
          vec3 travel=-vec3(dot(viewDirectionW,lr),dot(viewDirectionW,up),dot(viewDirectionW,fore));
          vec3 advance=step(vec3(0.),travel)*2.-1.;
          vec3 invRay=advance/max(abs(travel),vec3(.00001));
          float flank=coachPlane==0?2.474:coachPlane==1?2.506:coachPlane==2?-1.631:2.406;
          vec3 origin=front?vec3(q.x,q.y,${frontSum.toFixed(9)}-q.y):
            vec3(flank*coachSide,q.y,plug?plugOffset:q.x);
          // Last positive intersection with the pressure box. The cab
          // quarter and the two front laminates meet the very same cell.
          vec3 roomLo=vec3(-2.243,1.251,driving?8.341:plug?-1.041:-5.914);
          vec3 roomHi=vec3(2.243,driving?4.028:plug?3.798:3.913,driving?11.384:plug?1.041:5.914);
          if(plug){
            if(coachSide>0.)roomLo.x=coachPlane==2?-2.489:-1.631;
            else roomHi.x=coachPlane==2?2.489:1.631;
          }
          vec3 roomExit=(mix(roomLo,roomHi,step(vec3(0.),travel))-origin)*invRay;
          float depth=max(.0,min(min(roomExit.x,roomExit.y),roomExit.z));
          ${fittings}
          ${bulkheads}
          ${upholstery}
          if(front){
            // Reflect the instrument bar in the inboard laminate. The
            // normal bisects Y and Z, so the reflected axes exchange.
            float t=(2.592-origin.y)/min(-.08,travel.z);
            vec2 dash=origin.xz+vec2(-travel.x,travel.y)*t;
            float image=max(abs(abs(dash.x)-.914)-.515,abs(dash.y-10.245)-.026);
            float ghost=(1.-smoothstep(-.012,.032+aa,image))*step(.0,t);
            transmitted+=relay*ghost*.047*nearField;
          }
        }
        // Low-iron coating. The outer reflection comes from the existing
        // deferred glass pass. Leave the narrow buried film as a weak,
        // angular return and submit the interior as linear radiance.
        float lightPass=(1.-graze)*(1.-.83*seal);
        vec3 tint=mix(vec3(.868,.965,.992),vec3(.944,.974,.932),polarLine);
        float shade=front?smoothstep(3.656,3.906,q.y):smoothstep(lintel-.127,lintel,q.y);
        float dots=1.-smoothstep(.135,.25,length(fract(q/.014)-.5));
        float frit=(1.-smoothstep(.034,.086,rubber))*dots*(1.-smoothstep(.002,.008,pixel));
        tint*=vec3(1.)-vec3(.54,.39,.24)*shade;
        vec3 lens=transmitted*tint*lightPass*(.823+.036*wash+.027*line*fine)*(1.-.83*frit);
        vec3 film=mix(vec3(.004,.008,.013),vec3(.016,.031,.051),daylight);
        film*=.27+.83*graze+.1*polar;
        glazing=glazing*mix(.32,1.,daylight)*(1.-.74*lightPass)+sqrt(max(vec3(.0),lens));
        // The deferred renderer applies up to 24^.6 gain to emissive
        // surfaces at night. Dim the cabin and its displays for service
        // after dusk so that the pale bulkheads retain separation.
        #ifdef LUMEN
          lens*=mix(.181,1.,smoothstep(-.042,.148,paneSun.y));
        #endif
        roadWindow=vec4(lens+film,1.-seal);
`
