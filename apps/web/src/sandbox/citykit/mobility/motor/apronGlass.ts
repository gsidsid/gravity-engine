// The drawings and the lens share one schedule. Production motorpool
// instances may be baked with a translation or turned through 180°. Keep
// the aperture coordinates on the glass itself, independent of placement.
function plan(id:number,x:number,y:number,z0:number,z1:number,w:number,h:number,seat:number,behind:number){
  const roof=y+h,front=z1-.151,back=z0+behind,sill=y+seat,head=roof-.101
  const rise=head-sill,span=front-back
  return {id,x,y,z0,z1,w,h,roof,sill,head,rise,span,front,back,
    visor:front-rise,depth:z1-z0,half:w-.046}
}
export const apronCells={
  tanker:plan(0,-.462,2.084,1.47,4.604,.763,.922,-.041,.588),
  tug:plan(1,.453,1.624,-1.498,1.973,.662,.63,.047,.691),
  crane:plan(2,-.786,2.251,-3.752,-.531,.542,.716,.102,.618),
}
// Cab origins can move relative to the monitor and snow blade. Those
// offsets have no effect on the internal depth of each operator cell.
export const responseCells={
  pilot:plan(3,.698,2.185,.434,4.314,.478,.776,-.074,1.177),
  relief:plan(4,.698,2.093,.434,3.519,.449,.563,-.083,.971),
  high:plan(5,.698,2.421,.434,3.722,.449,.675,-.069,.971),
  plow:plan(6,0,2.519,-.419,2.891,1.141,.979,-.036,1.117),
}
export type ApronCell=typeof apronCells.tanker
export const apronU=(c:ApronCell,side:number,u:number)=>
  .75+(4*c.id+(side<0?1:side>0?2:0)+.125+.75*u)/128

export const apronPane=String.raw`
    float apronKey=(vDiffuseUV.x-.75)*128.;
    bool apronLens=coatId==3.&&apronKey>0.&&apronKey<27.;
    if(apronLens)q.x=(fract(apronKey)-.125)/.75;
`

const section=(c:ApronCell)=>'vec3('+[c.half,c.rise,c.span].map(n=>n.toFixed(5)).join(',')+')'

// A three-plane safety cell. Y=0 is the cab sill, Z=0 the foot of its
// sloping windscreen. The aft wall, coaming and cushions are reached at
// their own depths from both the sloping screen and the side drop glass.
export const apronView=String.raw`
        #ifdef LUMEN
          float apronDay=smoothstep(-.109,.183,paneSun.y);
        #else
          float apronDay=portStar.w>.5?smoothstep(-.109,.183,portStar.y):1.;
        #endif
        float reach=1.-smoothstep(.046,.224,pixel);
        vec3 transmitted=mix(vec3(.028,.034,.038),vec3(.094,.098,.097),apronDay);
        if(reach>0.){
          float aa=clamp(pixel*.69,.004,.089);
          int job=int(apronKey*.25);
          int face=int(apronKey)-4*job;
          bool flank=face!=0;
          vec3 room=job==0?${section(apronCells.tanker)}:
            job==1?${section(apronCells.tug)}:job==2?${section(apronCells.crane)}:
            job==3?${section(responseCells.pilot)}:job==4?${section(responseCells.relief)}:
            job==5?${section(responseCells.high)}:${section(responseCells.plow)};
          float hand=face==1?-1.:1.;
          vec3 paneAxis=normalize(vec3(normalW.x,0.,normalW.z));
          vec3 across=flank?paneAxis*hand:cross(vec3(0.,1.,0.),paneAxis);
          vec3 ahead=cross(across,vec3(0.,1.,0.));
          vec3 sight=-viewDirectionW;
          vec3 D=vec3(dot(sight,across),sight.y,dot(sight,ahead));
          float y=room.y*q.y;
          vec3 P=flank?vec3(hand*room.x,y,room.z*(q.x-1.)):vec3((2.*q.x-1.)*room.x,y,-y);
          vec3 dir=2.*step(vec3(0.),D)-1.,inv=dir/max(vec3(.001),abs(D));
          vec3 t=(vec3(dir.x*(room.x+.014),D.y>0.?room.y+.024:-.214,
                            D.z>0.?.036:-room.z-.036)-P)*inv;
          // Opposite panes are reached at their real depth. The previous
          // bulkhead, roof and 1:1 front rake clip the same ray in both views.
          float rake=(.023-P.y-P.z)/max(.0001,D.y+D.z);
          t.z=min(t.z,rake);
          float depth=max(.011,min(t.x,min(t.y,t.z)));
          vec3 wall=P+D*depth;
          bool twin=job==0||job==6;
          bool pump=job==4||job==5;
          vec3 led=job==0?vec3(.721,.68,.421):
                   job==2||job==6?vec3(.839,.471,.173):
                   job==3?vec3(.978,.411,.193):vec3(.37,.718,.661);
          vec3 interior=vec3(.068,.069,.066),dialLight=vec3(0.);
          if(t.y<min(t.x,t.z)){
            if(D.y>0.){
              float rail=abs(abs(wall.x)-room.x*.679);
              float panel=1.-smoothstep(.034,.051+aa,rail);
              float seamY=1.-smoothstep(.074,.112+aa,rail);
              float cut=smoothstep(.086,.142+aa,-wall.y-wall.z);
              float lamp=panel*smoothstep(.16,.23,-wall.z)*cut;
              interior=mix(vec3(.153,.147,.136),vec3(.054,.051,.049),seamY);
              interior*=.68+.32*cut;
              dialLight=vec3(.292,.241,.176)*lamp;
            }else{
              float sill=1.-smoothstep(.029,.077+aa,abs(abs(wall.x)-room.x*.78));
              interior=vec3(.059,.055,.052)+vec3(.074,.071,.06)*sill;
            }
          }else if(t.z<t.x&&D.z<0.&&t.z<rake-.001){
            // Insulated aft partition, fastened cable trunk and a recessed
            // louvred return instead of a luminous rear wall.
            float rib=abs(abs(wall.x)-room.x*.723);
            float cover=max(abs(wall.x)-room.x*.59,abs(wall.y-room.y*.513)-room.y*.32);
            float lip=1.-smoothstep(.008,.026+aa,abs(cover));
            float vent=1.-smoothstep(.11,.19+aa*5.,abs(fract(13.*wall.y)-.5));
            float recess=1.-smoothstep(-aa,aa,cover);
            float fastener=1.-smoothstep(.014,.025+aa,length(vec2(rib,abs(wall.y-.41*room.y)-.211*room.y)));
            interior=vec3(.079,.086,.084)+vec3(.091,.087,.081)*(1.-smoothstep(.022,.045+aa,rib));
            interior+=vec3(.102,.105,.102)*lip+vec3(.137,.137,.125)*fastener*closeSkin;
            interior+=vec3(.049,.051,.048)*(1.-vent*1.73)*recess;
          }else{
            // The far door has the same reveal, quarter-light mullion and
            // raked A pillar as the model. Reflecting an entire bright sky
            // behind that opening would wash out every piece of equipment.
            bool endGlass=t.z<t.x;
            float jamb=endGlass?room.x-abs(wall.x)-.047:
              min(room.z+wall.z-.052,-wall.z-wall.y-.086);
            float post=endGlass?(job==6?abs(wall.x)-.052:1.):abs(wall.z+room.z*.667)-.049;
            float lower=wall.y-.065,upper=room.y-wall.y-.062;
            float border=min(min(jamb,post),min(lower,upper));
            float openPane=smoothstep(.001,.016+aa,border);
            float reveal=1.-smoothstep(.006,.022+aa,abs(border+.027));
            float slide=endGlass?0.:1.-smoothstep(.005,.019+aa,abs(upper-.081));
            float stop=endGlass?0.:1.-smoothstep(-aa,aa,
              max(abs(wall.z+room.z*.667-.059)-.074,abs(wall.y-.127)-.063));
            float vertical=clamp(wall.y/room.y,0.,1.);
            float skyThrough=smoothstep(-.13,.266,D.y);
            float bounce=1.-smoothstep(.013,.091+aa,abs(D.y+.048));
            vec3 exterior=mix(vec3(.097,.093,.082),vec3(.174,.195,.207),skyThrough);
            exterior+=vec3(.053,.041,.028)*bounce;
            exterior*=.67+.38*smoothstep(.02,.71,vertical);
            // Recess under the visor, folded shade at its upper edge.
            float shade=smoothstep(.012,.127+aa,upper);
            exterior*=.47+.53*shade;
            interior=mix(vec3(.051,.058,.057),exterior,openPane);
            interior+=vec3(.086,.081,.074)*reveal;
            interior=mix(interior,vec3(.168,.151,.119),max(stop,.63*slide));
          }
          // Each seat has independent depth contacts for the bolsters,
          // head restraint, support and arm rest. No card facing the eye.
          float driver=job==0?-.304:job==1?.088:job==6?-.478:-.031;
          float station=job==1?-1.484:job==6?-1.502:-1.365;
          for(int seat=0;seat<2;seat++){
            if(seat==1&&!twin)break;
            float cx=seat==0?driver:job==6?.478:.309;
            float side=cx>0.?1.:-1.;
            for(int piece=0;piece<4;piece++){
              vec3 center=vec3(cx,room.y*.154,station);
              vec3 extent=vec3(.232,room.y*.334,.094);
              if(piece==1){
                center.y=.686*room.y;center.z-=.044;
                extent=vec3(.151,.117*room.y,.087);
              }else if(piece==2){
                center.y=.513*room.y;center.z-=.039;
                extent=vec3(.068,.078*room.y,.028);
              }else if(piece==3){
                center+=vec3(-side*.226,-room.y*.086,.228);
                extent=vec3(.044,.046,.224);
              }
              vec3 o=(center-P)*inv,r=abs(inv)*extent;
              vec3 nearSeat=o-r,farSeat=o+r;
              float d=max(nearSeat.x,max(nearSeat.y,nearSeat.z));
              if(d<=.0||d>=depth||d>min(farSeat.x,min(farSeat.y,farSeat.z)))continue;
              vec3 v=(P+D*d-center)/extent;
              if(piece<2&&v.y+abs(v.x)>1.86)continue;
              bool sideSeat=nearSeat.x==d;
              float faceX=sideSeat?v.z:v.x;
              float welt=1.-smoothstep(.029,.075+aa*4.,abs(abs(faceX)-.789));
              float padded=smoothstep(.496,.797,abs(faceX));
              float belt=1.-smoothstep(.044,.079+aa*3.,abs(faceX-side*(.63-.14*v.y)));
              float hem=1.-smoothstep(.018,.038+aa*3.,abs(v.y-.064));
              vec3 cloth=job==1||job==2?vec3(.107,.094,.081):vec3(.083,.093,.099);
              vec3 panel=cloth*(1.+.37*padded)+vec3(.074,.068,.058)*welt*closeSkin;
              if(piece==0){
                panel*=1.-.258*hem;
                panel=mix(panel,vec3(.204,.143,.064),belt*smoothstep(-.72,.31,v.y));
              }else if(piece==1){
                panel+=vec3(.072,.071,.066)*smoothstep(-.62,.84,v.y);
              }else if(piece==2)panel=vec3(.176,.159,.137);
              else panel=mix(vec3(.038,.043,.045),cloth,smoothstep(-.13,.44,v.y));
              interior=panel*(sideSeat?.673:1.);
              dialLight=vec3(0.);
              depth=d;
            }
          }
          // Cast binnacle, handrail and vents. Instruments live on its
          // top land. Indicator lamps do not brighten the box beneath it.
          vec3 desk=vec3(0.,-.047,-.432);
          vec3 size=vec3(room.x*.916,.162,.209);
          vec3 nearAt=(desk-P)*inv-abs(inv)*size,farAt=(desk-P)*inv+abs(inv)*size;
          float d=max(nearAt.x,max(nearAt.y,nearAt.z));
          if(d>0.&&d<min(depth,min(farAt.x,min(farAt.y,farAt.z)))){
            vec3 v=P+D*d-desk;
            float trim=abs(abs(v.z)-.166);
            float pad=abs(v.x-driver);
            float brow=1.-smoothstep(.012,.029+aa,trim);
            float demist=(1.-smoothstep(.012,.026+aa,abs(v.z-.106)))*
                         (.5+.5*step(.4,fract(v.x*23.))*closeSkin);
            interior=vec3(.079,.083,.079)+vec3(.064,.062,.058)*brow;
            interior*=1.-.54*demist;
            dialLight=vec3(0.);
            if(d==nearAt.y){
              float bezel=max(pad-.182,abs(v.z+.045)-.071);
              float activePad=1.-smoothstep(.001,.018+aa,bezel);
              float ledBar=1.-smoothstep(.103,.191+aa*3.,abs(fract(24.*v.x)-.5));
              float scale=1.-smoothstep(.016,.036+aa,abs(v.z+.043));
              float dial=1.-smoothstep(.002,.009+aa,abs(length(vec2(pad-.123,v.z+.046))-.034));
              float mark=job==0?dial+.29*scale:ledBar*scale;
              interior=mix(interior,vec3(.026,.038,.038),activePad);
              dialLight=led*(.064+.339*mark)*activePad;
            }else interior*=.671;
            depth=d;
          }
          float u=D.z-.47*D.y;
          float rayT=(-.785-P.z+.47*(P.y-.157))/(abs(u)<.001?.001:u);
          if(rayT>0.&&rayT<depth){
            vec3 stand=P+D*rayT;
            if(pump){
              float panel=max(abs(stand.x)-.22,abs(stand.y-.187)-.143);
              float frame=1.-smoothstep(-aa,aa,panel);
              float trace=1.-smoothstep(.005,.019+aa,abs(stand.y-.194-.027*sin(stand.x*42.)));
              float display=1.-smoothstep(-.033-aa,-.017+aa,panel);
              float mast=1.-smoothstep(-aa,aa,max(abs(stand.x)-.041,stand.y-.063));
              float bars=1.-smoothstep(.011,.018+aa,abs(stand.y-.105));
              interior=mix(interior,vec3(.039,.044,.041),max(mast,frame));
              dialLight=mix(dialLight,led*(.026+.272*trace+.064*bars)*display,max(mast,frame));
            }else{
              vec2 v=vec2(stand.x-driver,(stand.y-.157)*1.21);
              float rim=abs(length(v)-.166)-.019;
              float stem=max(abs(v.x)-.041,v.y-.027);
              float spoke=max(abs(v.y-.024)+.181*abs(v.x)-.032,abs(v.x)-.163);
              float dial=min(stem,min(rim,spoke));
              float hot=(1.-smoothstep(.017,.033+aa,abs(v.x)))*(1.-smoothstep(.018,.039+aa,abs(v.y)));
              float yoke=1.-smoothstep(-aa,aa,dial);
              float thumb=1.-smoothstep(.018,.027+aa,abs(abs(v.x)-.121));
              interior=mix(interior,vec3(.043,.046,.042)+vec3(.096,.088,.082)*thumb,yoke);
              dialLight=mix(dialLight,led*hot*.236,yoke);
            }
          }
          float cavity=.789+.211/(1.+depth*.402);
          float header=1.-smoothstep(.014,.142+aa,room.y-P.y);
          float sill=1.-smoothstep(.022,.089+aa,P.y);
          interior*=cavity*(1.-.39*header-.172*sill);
          vec3 daylight=mix(vec3(.225,.264,.291),vec3(.973,.966,.947),apronDay);
          transmitted=mix(transmitted,interior*daylight+dialLight*(.57+.43*apronDay),reach);
        }
        // Keep the opaque optical pass. The light stage reflects the actual
        // sky. The safety print and demister are locked to the outer sheet.
        float upper=1.-smoothstep(.016,.153+pixel,1.-q.y);
        float trace=1.-smoothstep(.002,.009+pixel,abs(seam-.033));
        float bus=(.163*upper+.118*trace)*closeSkin;
        float through=(1.-graze)*(1.-.78*seal)*(1.-bus);
        float horizonLine=ray.y-.047*cloud+.043*(q.y-.5);
        float sky=smoothstep(-.114,.59,horizonLine);
        float glint=exp(-158.*horizonLine*horizonLine);
        vec3 film=mix(vec3(.056,.06,.065),vec3(.105,.121,.133),sky);
        film+=vec3(.033,.031,.027)*glint+vec3(.091,.087,.079)*reflection;
        film+=vec3(.145,.132,.112)*bus;
        film*=mix(vec3(.314,.353,.388),vec3(1.),apronDay);
        glazing*=mix(vec3(.246,.251,.257),vec3(.95,.92,.895),apronDay);
        glazing=glazing*(1.-.76*through)+transmitted*through;
        roadWindow=vec4(transmitted*transmitted*through+film*film*(.26+.74*graze),1.-seal*closeSkin);
`
