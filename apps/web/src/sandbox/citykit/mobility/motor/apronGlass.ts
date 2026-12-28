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
        vec3 transmitted=mix(vec3(.031,.062,.079),vec3(.141,.167,.179),apronDay);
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
          // Intersect the raked front as well as the vertical bulkhead.
          t.z=min(t.z,(.023-P.y-P.z)/max(.0001,D.y+D.z));
          float depth=max(.011,min(t.x,min(t.y,t.z)));
          vec3 wall=P+D*depth;
          vec3 interior=vec3(.084,.115,.127);
          vec3 led=job==2||job==6?vec3(.874,.521,.214):vec3(.326,.744,.768);
          if(t.y<min(t.x,t.z)){
            float rail=abs(abs(wall.x)-room.x*.679);
            float lamp=(1.-smoothstep(.017,.031+aa,rail))*smoothstep(.16,.23,-wall.z);
            interior=D.y>0.?vec3(.164,.181,.174)+vec3(.572,.541,.402)*lamp:vec3(.053,.067,.073);
          }else if(t.z<t.x&&D.z<0.){
            float rib=abs(abs(wall.x)-room.x*.723);
            float cover=max(abs(wall.x)-room.x*.59,abs(wall.y-room.y*.468)-room.y*.32);
            interior+=vec3(.142,.147,.142)*(1.-smoothstep(.018,.031+aa,rib));
            interior+=vec3(.113,.121,.113)*(1.-smoothstep(-aa,aa,cover));
            float rack=abs(fract(13.*wall.y)-.5);
            interior*=1.-.41*(1.-smoothstep(.1,.17+aa*7.,rack))*(1.-smoothstep(-aa,aa,cover));
          }else{
            float post=abs(wall.z+room.z*.667);
            float light=smoothstep(.017,.064,wall.y)*(1.-smoothstep(room.y-.102,room.y-.037,wall.y));
            light*=smoothstep(.036,.068+aa,post);
            interior+=vec3(.286,.342,.356)*light;
          }
          // The tanker has a relief operator. The tow truck has a single
          // forward control and the crane has its own low monitor bank.
          float driver=job==0?-.304:job==1?.088:job==6?-.478:-.031;
          float station=job==1?-1.484:-1.365;
          for(int seat=0;seat<2;seat++){
            if(seat==1&&job!=0&&job!=6)break;
            vec3 center=vec3(seat==0?driver:job==6?.478:.309,.21*room.y,station);
            vec3 offset=center-P;
            vec3 extent=vec3(.236,.49*room.y,.079);
            vec3 enter=offset*inv-abs(inv)*extent,exitAt=offset*inv+abs(inv)*extent;
            float d=max(enter.x,max(enter.y,enter.z));
            if(d<.0||d>depth||d>min(exitAt.x,min(exitAt.y,exitAt.z)))continue;
            vec3 v=P+D*d-center;
            float edge=max(abs(v.x)-.188,abs(v.z)-.048);
            float shoulder=smoothstep(.229,.306,v.y/room.y);
            if(abs(v.x)>.232-.081*shoulder)continue;
            vec3 hide=mix(vec3(.134,.162,.176),vec3(.058,.081,.098),smoothstep(-aa,aa,edge));
            float seam=abs(v.y-.196*room.y);
            hide+=vec3(.374,.312,.216)*(1.-smoothstep(.013,.023+aa,seam));
            interior=hide;
            depth=d;
          }
          vec3 desk=vec3(0.,-.047,-.432);
          vec3 size=vec3(room.x*.916,.162,.209);
          vec3 nearAt=(desk-P)*inv-abs(inv)*size,farAt=(desk-P)*inv+abs(inv)*size;
          float d=max(nearAt.x,max(nearAt.y,nearAt.z));
          if(d>0.&&d<min(depth,min(farAt.x,min(farAt.y,farAt.z)))){
            vec3 v=P+D*d-desk;
            float pads=abs(v.x-driver);
            float trim=abs(abs(v.z)-.166);
            interior=vec3(.091,.121,.134);
            interior+=vec3(.14,.144,.132)*(1.-smoothstep(.012,.029+aa,trim));
            float reading=max(pads-.163,abs(v.z+.045)-.058);
            float line=1.-smoothstep(.128,.212+aa*4.,abs(fract(22.*v.x)-.5));
            interior+=led*(.48+.29*line)*(1.-smoothstep(-aa,aa,reading));
            depth=d;
          }
          // A steering yoke is visible through the side laminate as well
          // as head-on. Its lower stem is set aft of the instrument box.
          float u=D.z-.47*D.y;
          float rayT=(-.785-P.z+.47*(P.y-.157))/(abs(u)<.001?.001:u);
          if((job==4||job==5)&&rayT>0.&&rayT<depth){
            vec3 stand=P+D*rayT;
            float console=max(abs(stand.x)-.211,abs(stand.y-.187)-.138);
            float trace=1.-smoothstep(.014,.038+aa,abs(stand.y-.194-.027*sin(stand.x*42.)));
            vec3 monitor=vec3(.046,.098,.091)+led*trace;
            interior=mix(interior,monitor,1.-smoothstep(-aa,aa,console));
          }else if(rayT>0.&&rayT<depth){
            vec3 wheel=P+D*rayT;
            vec2 v=vec2(wheel.x-driver,(wheel.y-.157)*1.21);
            float rim=abs(length(v)-.166)-.019;
            float stem=max(abs(v.x)-.041,v.y-.027);
            float spoke=max(abs(v.y)-.021,abs(v.x)-.159);
            float dial=min(stem,min(rim,spoke));
            float hot=(1.-smoothstep(.017,.033+aa,abs(v.x)))*(1.-smoothstep(.018,.039+aa,abs(v.y)));
            interior=mix(interior,vec3(.042,.059,.066)+led*hot,1.-smoothstep(-aa,aa,dial));
          }
          vec3 lamp=mix(vec3(.331,.419,.45),vec3(1.),apronDay);
          transmitted=mix(transmitted,interior*lamp,reach);
        }
        float through=(1.-graze)*(1.-.66*seal);
        glazing*=mix(vec3(.251,.314,.342),vec3(1.),apronDay);
        glazing=glazing*(1.-.64*through)+transmitted*through;
        vec3 film=mix(vec3(.039,.064,.081),vec3(.093,.154,.176),apronDay);
        roadWindow=vec4(transmitted*transmitted*through+film*film*(.31+.69*graze),1.-seal*closeSkin);
`
