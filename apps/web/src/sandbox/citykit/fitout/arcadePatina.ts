// The number encodes two fit-outs and five wear zones. Do not use U
// for these. Fabric stores a genuine substrate and an axis in that slot.
// Restore the original V for buildingFinish before reading the patina.
// A face either carries this translation at every vertex or nowhere.
export const arcadeChart = String.raw`
float arcadeBase=vDiffuseUV.y;
int arcadeZone=-1;
#ifndef MOTOR_TRACTION
if(arcadeBase< -121. && arcadeBase> -273.05 && vDiffuseUV.x<-.5 &&
   stockRough>=0. && ((stock>=64&&stock<=68)||stock==72||stock==74)){
  float sheet=floor((7.-arcadeBase)*.0625);
  float panelV=arcadeBase+sheet*16.;
  if(abs(panelV+1.)<.01 || (panelV>4.05 && panelV<6.95)){
    arcadeZone=int(sheet)-8;
    arcadeBase=panelV;
  }
}
#endif
`

export const arcadePatina = String.raw`
#ifndef MOTOR_TRACTION
if(arcadeZone>=0){
  int zone=arcadeZone/2;
  bool kiln=2*zone!=arcadeZone;
  bool lid=zone==0,wall=zone==1,pavement=zone==3;
  vec3 p=lumenP;
  vec2 plane=lid||pavement?p.xz:abs(n.y)>.7?p.zx:vec2(abs(n.x)>.65?p.z:p.x,p.y);
  float pitch=max(.0001,max(length(dpx),length(dpy)));
  float reach=1.-smoothstep(.063,.252,pitch);
  if(reach>0.){
    // A slow field stains the paint, a stretched one follows grinding
    // or wash direction. Only close, resolvable scars get a third field.
    float scale=1.-smoothstep(.007,.044,pitch);
    float pearl=skin.height-.5;
    bool strikePlate=zone==4 && (stock==65||stock==66);
    bool upright=zone==2&&abs(n.y)<.5;
    vec2 key=plane+(lid||pavement?vec2(0.):vec2(step(0.,p.x)*17.,.36));
    float cloud=lumenPick(key*(pavement?vec2(1.37,.82):vec2(.94,.57)));
    float wipe=lumenPick(key*(pavement?vec2(6.23,1.86):vec2(5.89,.93))+cloud*.56);
    float nick=.5;
    if(scale>.004){
      vec2 attr=lid?vec2(11.6,2.23):wall?vec2(28.7,1.77):pavement?vec2(44.,8.31):
        strikePlate?vec2(6.1,89.):upright?vec2(24.3,12.4):vec2(17.3,19.7);
      vec2 work=key*attr;
      if(strikePlate)work.y+=key.x*(.51+.45*wipe);
      nick=lumenPick(work+.713*wipe+.22*cloud);
    }
    float grain=(nick-.5)*scale*(strikePlate?.68:1.)+.49*pearl;
    float stain=0.,polish=0.,occlude=0.,cut=0.,fold=0.,reveal=0.,roughen=0.;
    if(lid){
      // Burnished rolled hems, vertical baffle shoulder and a ribbed
      // intake panel. Perforations integrate away before subpixel scale.
      float x=abs(p.x-(kiln?-1.036:.21));
      float edge=abs(x-.403);
      float soot=1.-smoothstep(.03,.23+pitch,edge);
      float rib=abs(fract(p.z*(kiln?.77:.59)+.5)-.5);
      float joint=(1.-smoothstep(.003,.011+pitch,rib))*min(1.,.016/pitch);
      float ink=0.;
      if(scale>.004 && n.y<-.7 && x<.312 && stock==65){
        vec2 holes=p.xz*vec2(21.,16.);
        holes.x+=.5*mod(floor(holes.y),2.);
        float d=length(fract(holes)-.5);
        ink=(1.-smoothstep(.078,.195+pitch*8.,d))*min(1.,.009/pitch);
      }
      stain=.21*soot+.128*wipe+.074*cloud+.08*grain;
      occlude=.25*soot+.32*joint+.65*ink;
      cut=.41*joint+.74*ink;
      polish=.34*smoothstep(.052,.26,abs(n.x)+abs(n.z));
      fold=sign(fract(p.z*(kiln?.77:.59))-.5)*joint*.275;
      roughen=(wipe-.5)*.21+.12*soot+.18*ink;
    }else if(wall){
      // Tie seats and chalky runoff on the real precast spandrel
      // between the head of each storefront and the concrete slab.
      float wy=p.y-3.384;
      float bay=kiln?2.172:3.051;
      vec2 cell=vec2(p.z+1.762,wy)/vec2(bay,kiln?2.023:3.053);
      vec2 rim=(fract(cell+.5)-.5)*vec2(bay,kiln?2.023:3.053);
      float joint=(1.-smoothstep(.006,.021+pitch,abs(rim.x)))*min(1.,.029/pitch);
      float strip=(1.-smoothstep(.014,.047+pitch,abs(rim.y)))*min(1.,.051/pitch);
      float plug=length(abs(rim)-vec2(.163,.206));
      float pin=(1.-smoothstep(.018,.037+pitch,plug))*min(1.,.048/pitch);
      float seat=1.-smoothstep(.028,.087+pitch,plug);
      float run=(1.-smoothstep(.02,.086+pitch,abs(abs(rim.x)-.163)))*
        smoothstep(-1.22,-.23,rim.y)*(1.-smoothstep(-.228,-.201,rim.y));
      float rub=1.-smoothstep(.021,.39+pitch,abs(rim.y)+.14*(cloud-.5));
      float drip=smoothstep(.44,.86,.68*wipe+.32*cloud+.47*run+.21*grain);
      float tie=lumenHash(vec2(floor(cell.x),floor(cell.y)+17.*sign(p.x)));
      occlude=.34*joint+.179*strip+.23*seat+.087*rub;
      stain=.39*drip+.16*rub+.12*wipe;
      cut=.48*joint+.24*strip+.41*pin+.18*seat;
      reveal=.056*drip+.18*max(0.,grain-.22)*rub+.12*(tie-.5);
      roughen=.193*(tie-.5)+.091*drip+.17*strip;
      fold=-.39*joint*sign(rim.x);
    }else if(pavement){
      // Wear starts at the corresponding real door, sweeps into the
      // public aisle and disperses where the cart is turned. Dust hangs
      // on the outside of the exposed trench, not uniformly on the mat.
      float side=abs(p.x);
      float door=kiln?(-1.653+.2845*32.446):(-.648+.2845*44.456);
      vec2 bend=vec2(side-3.803,p.z-door+1.592);
      float turn=abs(length(bend)-1.603);
      float trail=abs(turn-.281);
      float route=1.-smoothstep(.084,.451,turn+.117*grain);
      float burn=1.-smoothstep(.018,.041+pitch,trail+.03*grain);
      burn*=min(1.,.056/pitch);
      float heel=smoothstep(1.59,3.24,side)*(1.-smoothstep(.041,.41,abs(p.z-door)+.25*grain));
      float pocket=1.-smoothstep(.041,.214,abs(side-(kiln?3.137:3.89))+.123*grain);
      float edge=smoothstep(3.29,4.192,side+.143*grain);
      float mineral=smoothstep(.48,.852,.46*wipe+.54*cloud+.49*grain+.16*pocket);
      // Paired trolley wheels leave short scratches only where grit
      // pins a caster. Bias their drift with the local loading run.
      float course=kiln?p.x-.369*max(0.,p.z-5.69)+.173:p.x+.337;
      float scrape=abs(abs(course-.089*wipe)-(kiln?.563:.986));
      float scrapeCut=(1.-smoothstep(.007,.023+pitch,scrape+.006*grain))*
        min(1.,.021/pitch)*smoothstep(.43,.73,.73*wipe+.27*cloud+.412*grain);
      float hit=1.-smoothstep(.74,1.05,abs(p.z-door));
      route*=smoothstep(1.976,2.82,side)*smoothstep(-.32,.42,bend.y);
      polish=.47*route+.26*burn*route+.63*heel+.43*scrapeCut;
      occlude=.235*edge+.211*pocket;
      stain=.105*cloud+.093*wipe+.33*mineral+.23*pocket+.17*edge;
      cut=.21*route+.16*burn*route+.112*heel+.37*scrapeCut;
      reveal=(.147*edge+.087*hit+.041)*mineral;
      roughen=.14*grain+.136*mineral;
    }else{
      // Boot scuffs on the hinged strike, and small, directional
      // chips along the vertical channel nearest the reader and lock.
      float uprightBand=clamp(.5+(wipe-.5)*1.28+.32*pearl,.0,1.);
      float rub=1.-smoothstep(.032,.142+pitch,abs(p.y-.163)+.061*grain);
      float strike=1.-smoothstep(.019,.119+pitch,abs(p.y-.823)+.079*grain);
      float chalk=1.-smoothstep(.045,.81,p.y+.17*grain);
      float chip=smoothstep(.481,.727,.38*wipe+.24*cloud+.48*grain);
      float wear=(strikePlate?.52:.19)*rub+.243*strike*uprightBand;
      float score=scale*smoothstep(.69,.94,nick+.25*pearl);
      polish=wear*(.65+.83*score)+.24*chip;
      reveal=(chip*(.065+.374*wear)+score*wear*.37)*
        (strikePlate?.91:stock==67?.045:.341);
      occlude=.21*chalk;
      stain=.131*wipe+.308*chalk+.077*cloud;
      cut=.061*strike;
      roughen=.081*chalk+.112*grain;
    }
    vec3 salt=kiln?vec3(.263,.154,.074):vec3(.173,.171,.142);
    vec3 raw=wall||pavement?salt:vec3(.365,.354,.316);
    float contrast=.206*(cloud-.5)+.147*(wipe-.5)+.217*grain;
    vec3 base=albedo*max(.09,1.+contrast-.56*stain-cut);
    base+=.218*min(vec3(.115),albedo)*polish;
    base=mix(base,raw,clamp(reveal,0.,.47));
    albedo=mix(albedo,base,reach);
    float sheen=stock==67?.23:1.;
    rough=clamp(rough+reach*(roughen+.133*stain-.257*polish*sheen),.096,.973);
    if(!pavement&&stock!=67)metal=mix(metal,.591,min(1.,reach*polish*.382));
    ao*=1.-clamp(reach*occlude,0.,.74);
    bump.z+=reach*fold;
  }
}
#endif
`
