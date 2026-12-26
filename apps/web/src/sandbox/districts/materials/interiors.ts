// Panes are recessed in the physical frame. Cast a second ray from the
// inner face through a standard-height suite or a lit security vestibule.
// All coordinates use metres. Moving the camera reveals different returns,
// ceilings, furniture and the back wall, independently of the pane film.
export const interiors = `
float thin(float x,float w,float aa){
  return (1.-smoothstep(w-aa,w+aa,abs(x)))*min(1.,1.5*w/aa);
}
float seam(float x,float pitch,float w,float aa){
  float line=thin((fract(x/pitch+.5)-.5)*pitch,w,aa);
  return mix(line,2.*w/pitch,smoothstep(.17,.48,aa/pitch));
}

// Intersect in room space. Negative depth lies outside the window.
float interiorHit(vec3 p,vec3 inv,vec3 center,vec3 size,out vec3 normal){
  vec3 offset=(center-p)*inv;
  vec3 radius=size*abs(inv);
  vec3 a=offset-radius,b=offset+radius;
  float nearZ=max(a.x,max(a.y,a.z)),farZ=min(b.x,min(b.y,b.z));
  normal=-sign(inv)*step(vec3(nearZ-.00001),a);
  return nearZ>0.&&nearZ<farZ?nearZ:1000.;
}

// Intersect a softened seat cushion or a lamp shade. Return distance in
// the caller's ray parameter, so curved and planar pieces share depth.
float cushion(vec3 start,vec3 ray,vec3 centre,vec3 radius,out vec3 normal){
  vec3 p=(start-centre)/radius,dir=ray/radius;
  float a=dot(dir,dir),b=dot(p,dir),disc=b*b-a*(dot(p,p)-1.);
  float hit=(-b-sqrt(max(0.,disc)))/a;
  normal=normalize((p+hit*dir)/radius);
  return disc>=0.&&hit>0.?hit:1000.;
}

// Passenger compartment measured from the same 1.245 m reference as the
// stamped windscreen. Side and rear windows share the driver and passenger
// seats, steering rim, dashboard and view through the opposite glass.
vec3 truckCab(vec3 p,vec3 ray,vec3 view,float aa,float d){
  vec3 inv=mix(vec3(-1.),vec3(1.),step(vec3(0.),ray))/max(abs(ray),vec3(.0001));
  float roof=((inv.y>0.?.832:.106)-p.y)*inv.y;
  float side=(sign(inv.x)*1.034-p.x)*inv.x;
  float back=(.385-p.z)/max(.0001,ray.z);
  float front=(p.z-.92*p.y+2.514)/max(.0001,.92*ray.y-ray.z);
  float hit=min(min(roof,side),min(front,back));
  vec3 q=p+hit*ray;
  float band=thin(q.y-.449,.305,aa);
  if(hit==side)band*=1.-max(thin(q.z+.972,.049,aa),thin(q.z+1.76,.057,aa));
  if(hit==roof)band=0.;
  if(hit==back)band*=thin(q.x,.768,aa);
  vec3 lining=vec3(.019,.024,.028)*(.45+sat(q.y)*.67);
  vec3 sceneBehind=reflectionField(-view,.174,d);
  vec3 transmitted=mix(lining,sceneBehind*vec3(.217,.319,.396),band);
  vec3 n;
  float dash=interiorHit(p,inv,vec3(0.,.052,-1.835),vec3(.951,.172,.355),n);
  if(dash<hit){
    hit=dash;
    q=p+hit*ray;
    float vent=thin(q.z+1.92,.067,aa)*seam(q.x,.027,.008,aa);
    transmitted=vec3(.022,.026,.031)*(.57+.431*n.y-.481*vent);
  }
  for(int i=0;i<2;i++){
    float x=i==0?-.484:.484;
    // Clip the upholstery against its firm bolsters. The horizontal
    // cushion remains separate from the headrest above the two posts.
    vec3 centre=vec3(x,.142,-.482),soft;
    float box=interiorHit(p,inv,centre,vec3(.317,.287,.112),n);
    float bolster=cushion(p,ray,centre,vec3(.392,.424,.174),soft);
    float seat=max(box,bolster);
    if(seat<hit){
      hit=seat;q=p+hit*ray;
      float stitch=thin(abs(q.x-x)-.207,.006,aa);
      float panel=thin(q.x-x,.167,aa)*seam(q.y,.069,.004,aa);
      float shoulder=thin(abs(q.x)-.744,.026,aa);
      float light=.696+.44*(bolster>box?soft.y:n.y)-.266*panel;
      transmitted=vec3(.036,.039,.046)*light+vec3(.102,.054,.027)*stitch;
      transmitted=mix(transmitted,vec3(.017),shoulder);
    }
    if(abs(ray.z)>.0001){
      float posts=(-.398-p.z)/ray.z;
      vec2 bar=(p+posts*ray).xy-vec2(x,.474);
      if(posts>0.&&posts<hit&&abs(bar.y)<.069&&abs(abs(bar.x)-.082)<.014){
        hit=posts;transmitted=vec3(.068,.082,.091);
      }
    }
    centre=vec3(x,.581,-.398);
    box=interiorHit(p,inv,centre,vec3(.171,.096,.081),n);
    bolster=cushion(p,ray,centre,vec3(.213,.141,.116),soft);
    float head=max(box,bolster);
    if(head<hit){
      hit=head;q=p+hit*ray;
      float stitch=thin(abs(q.x-x)-.132,.005,aa);
      transmitted=vec3(.027,.031,.042)*(.671+.54*(bolster>box?soft.y:n.y));
      transmitted+=vec3(.087,.071,.06)*stitch;
    }
  }
  float wheel=(-1.342-p.z+.412*(p.y-.219))/(ray.z-.412*ray.y+.00001);
  if(wheel>0.&&wheel<hit){
    vec2 offset=(p+ray*wheel).xy-vec2(.479,.241);
    float rim=thin(length(offset)-.191,.021,aa);
    float spoke=thin(offset.y,.012,aa)*thin(offset.x,.178,aa);
    transmitted=mix(transmitted,vec3(.008),max(spoke,rim));
  }
  return transmitted*(.17+.83*smoothstep(-.14,.41,sun.y));
}

float roomUse(float seed){
  return randomAt(vec2(floor(seed*911.),1.702));
}

vec3 suite(vec2 p,vec2 slope,vec3 sunRay,float seed,float activeRoom,float aa,float sunAccess,bool lobby){
  float layoutId=roomUse(seed);
  float orientation=!lobby&&fract(layoutId*2.)>.5?-1.:1.;
  if(!lobby){
    p.x*=orientation;
    slope.x*=orientation;
    sunRay.x*=orientation;
  }
  float floorY=lobby?-1.37:-1.61;
  float ceiling=lobby?1.44:1.41;
  float depth=lobby?5.81:mix(3.94,5.16,seed);
  float side=lobby?1.83:1.537;
  vec3 ray=vec3(slope,1.);
  vec3 inv=mix(vec3(-1.),vec3(1.),step(vec3(0.),ray))/max(abs(ray),vec3(.0001));
  vec2 limit=vec2(sign(inv.x)*side,inv.y>0.?ceiling:floorY);
  vec2 hits=(limit-p)*inv.xy;
  float reach=min(depth,min(hits.x,hits.y));
  bool floorTile=reach==hits.y,sidePanel=reach==hits.x;
  vec3 q=vec3(p+slope*reach,reach);
  float width=aa*(1.+.28*reach);
  float service=lobby?1.:step(.51,layoutId);
  vec3 lamp=mix(vec3(1.,.563,.263),vec3(.619,.855,1.),service);
  vec3 incandescent=lamp*activeRoom;
  vec3 finishPaint=mix(vec3(.399,.37,.323),vec3(.35,.421,.448),service);
  vec3 surface=finishPaint;
  vec3 emission=vec3(0.);
  float cavity=1.;
  if(floorTile){
    vec2 ceilingPlan=q.xz;
    float rail=abs(ceilingPlan.x)-mix(.722,.973,service);
    float grid=max(seam(q.z,.61,.011,width),seam(q.x,.61,.01,width));
    if(inv.y>0.){
      // Acoustic tiles, recessed cross tees and return-air slots.
      float slot=thin(rail,.126,width);
      float diffuser=thin(rail,.057,width)*rect(vec2(0.,q.z-2.16),vec2(1.,1.864),width);
      float vent=thin(q.x,.29,width)*seam(q.z,.064,.015,width)*service;
      grid*=service;
      if(service<.5){
        // Staggered timber soffit with three downlights in each return.
        float centre=length(vec2(rail,(fract(q.z/1.437)-.5)*1.437));
        slot=thin(centre,.128,width);
        diffuser=thin(centre,.092,width);
        surface=mix(vec3(.264,.19,.124),vec3(.524,.402,.243),grain(q.xz*vec2(21.,1.51)));
      }
      surface*=.94-.31*grid-.53*vent-.67*slot;
      emission=incandescent*(2.55*diffuser+.21*exp(-6.*abs(rail)));
    }else{
      float threshold=thin(q.z-.23,.18,width);
      float carpet=grain(q.xz*vec2(1.19,7.63));
      grid*=service;
      float mat=rect(q.xz-vec2(0.,1.13),vec2(1.086,.683),width);
      surface=mix(vec3(.138,.086,.047)*(.72+.54*carpet),vec3(.112,.132,.136)*(.84-.23*grid),service);
      surface*=1.-.58*mat*service-.47*threshold;
      surface+=.072*lamp*thin(rail,.035,width);
      // Lost energy at the kick board and the base of the counter.
      cavity=.44+.56*smoothstep(0.,.59,min(side-abs(q.x),depth-q.z));
      cavity*=1.-.57*rect(q.xz-vec2(.82,1.17),vec2(.61,.48),width+.097);
    }
  }else{
    bool back=!sidePanel;
    float across=back?q.x:q.z;
    float corner=back?side-abs(q.x):min(q.z,depth-q.z);
    float kick=q.y-floorY;
    float apron=thin(kick-.092,.088,width);
    float cornice=thin(q.y-ceiling+.11,.11,width);
    float gasket=seam(across,.812,.009,width);
    float rack=thin(q.y-.285,.083,width);
    surface*=.88-.55*apron-.27*cornice-.21*gasket;
    surface=mix(surface,vec3(.091,.119,.128),rack*.71*service);
    if(service<.5){
      float grainTone=grain(vec2(across*17.1,q.y*1.38));
      float wainscot=1.-smoothstep(-.26-width,-.26+width,q.y);
      surface=mix(surface,vec3(.281,.149,.081)*(.67+.49*grainTone),wainscot);
      surface+=vec3(.168,.102,.035)*thin(q.y+.248,.022,width);
    }
    vec2 hatchCoord=vec2(across+(lobby?0.:.652),kick-1.129);
    if(back){
      // Fire door, small sight light, room number and key cylinder.
      float door=rect(hatchCoord,vec2(.572,1.121),width);
      float skirt=rect(hatchCoord,vec2(.715,1.22),width+.084);
      surface*=1.-.44*skirt;
      float trim=rect(hatchCoord,vec2(.638,1.189),width);
      float port=rect(hatchCoord-vec2(-.204,.342),vec2(.121,.336),width);
      float trimLight=thin(hatchCoord.y-1.271,.034,width)*thin(hatchCoord.x,.473,width);
      float latch=rect(hatchCoord-vec2(.371,-.093),vec2(.101,.024),width);
      surface=mix(surface,vec3(.042,.049,.053),trim);
      vec3 doorPaint=mix(vec3(.198,.125,.071),vec3(.095,.142,.155),service);
      surface=mix(surface,doorPaint,door);
      float bevel=rect(hatchCoord-vec2(-.204,.342),vec2(.153,.368),width);
      float grille=seam(hatchCoord.y,.083,.009,width);
      float lock=thin(length(hatchCoord-vec2(.412,-.091)),.063,width);
      surface*=1.-.62*bevel-.216*lock;
      surface+=vec3(.512,.451,.338)*latch;
      surface+=vec3(.148,.166,.145)*thin(hatchCoord.y+.637,.127,width)*door*.51;
      emission+=incandescent*(1.27*trimLight+.29*port*(1.-.69*grille));
      emission+=lamp*.167*exp(-6.72*length(vec2(hatchCoord.x*.24,hatchCoord.y-1.271)))*activeRoom;
      vec2 control=vec2((across-1.017)*orientation,q.y-.166);
      if(service>.5){
        float board=rect(control,vec2(.371,.212),width);
        float writing=ink(lobby?14.:15.,control/vec2(.689,.351),width*2.);
        surface=mix(surface,vec3(.012,.024,.031),board);
        emission+=vec3(.164,.497,.678)*(.041*board+.97*writing)*(.49+.51*activeRoom);
      }else{
        // A framed lithograph in the living space. The colors echo the
        // landscape outside, with a white stock margin and wood rebate.
        vec2 art=control+vec2(.123*orientation,-.127);
        float frame=rect(art,vec2(.479,.347),width);
        float paper=rect(art,vec2(.446,.316),width);
        float printMask=rect(art,vec2(.371,.244),width);
        float distant=grain(vec2(art.x*5.7,seed*12.));
        float close=grain(vec2(art.x*8.9,seed*31.));
        float ridge=smoothstep(art.y-width,art.y+width,.22*distant-.137);
        float hill=smoothstep(art.y-width,art.y+width,.18*close-.217);
        vec3 vista=mix(vec3(.727,.511,.312),vec3(.186,.289,.314),ridge);
        vista=mix(vista,vec3(.079,.116,.121),hill);
        surface=mix(surface,vec3(.036,.025,.012),frame);
        surface=mix(surface,vec3(.683,.603,.496),paper);
        surface=mix(surface,vista,printMask);
      }
    }else{
      float rail=thin(q.y-.84,.014,width);
      float rackFace=rect(vec2(q.z-2.64,q.y-.239),vec2(1.267,.563),width);
      float ribs=seam(q.y,.075,.016,width);
      float shutter=step(.5,service)*rackFace*step(0.,q.x);
      surface=mix(surface,vec3(.068,.102,.129)*(1.+.69*ribs),shutter);
      surface+=vec3(.31,.33,.35)*rail;
      float under=thin(q.z-2.171,1.414,width);
      emission+=incandescent*.68*thin(q.y-.91,.023,width)*under;
      // Shelving on the service wall, or a reading alcove and warm
      // indirect wash on the timber lining in an inhabited room.
      if(q.x<0.){
        vec2 slot=vec2(q.z-2.24,q.y-.091);
        float ledge=rect(slot,vec2(1.216,.699),width);
        float shelves=seam(slot.y,.34,.019,width);
        vec2 box=vec2(slot.x/mix(.071,.312,service),slot.y/.34);
        float book=randomAt(floor(box)+23.*seed);
        float fill=rect(fract(box)-vec2(.49,.461),vec2(.421,.261+.157*book),width*3.);
        vec3 cargo=mix(vec3(.047,.115,.148),vec3(.379,.203,.094),book);
        float ticket=thin(fract(box.y)-.339,.054,width*2.)*fill;
        vec3 library=mix(vec3(.021,.027,.038),cargo,fill);
        library+=vec3(.31,.257,.197)*ticket;
        surface=mix(surface,mix(library,vec3(.261,.217,.173),shelves),ledge);
        emission+=incandescent*.146*exp(-23.*abs(fract(box.y)-.92))*ledge;
      }
    }
    cavity=.44+.56*smoothstep(0.,.481,min(corner,min(ceiling-q.y,kick)));
    cavity*=.76+.33*smoothstep(-1.18,1.28,q.y);
  }

  // The counter meets the wall. The control display and lower kick plate
  // stand forward of it at their own depth, independent of the back wall.
  vec3 face;
  float counterTop=lobby?-.31:mix(-.811,-.558,service);
  vec3 center=vec3(side-.558,.5*(floorY+counterTop),1.56);
  float counter=interiorHit(vec3(p,0.),inv,center,vec3(.557,.5*(counterTop-floorY),.706),face);
  if(counter<reach){
    reach=counter;
    q=vec3(p+slope*reach,reach);
    float run=abs(face.x)>.5?q.z:q.x;
    float toe=thin(q.y-floorY-.07,.067,width);
    float drawer=seam(q.y-counterTop,.224,.009,width);
    float rim=thin(q.y-counterTop+.022,.022,width);
    float handles=seam(q.y-counterTop+.057,.224,.012,width)*seam(run,.674,.104,width);
    vec3 cabinet=mix(vec3(.187,.101,.052),vec3(.063,.117,.144),service);
    surface=mix(cabinet,vec3(.381,.337,.272),max(rim,face.y));
    surface*=1.-(.47*drawer+.72*toe)*(1.-abs(face.y));
    surface+=vec3(.37)*handles*(1.-abs(face.y));
    cavity=.58+.42*max(0.,face.y);
    cavity*=.49+.51*smoothstep(.0,.34,q.y-floorY);
    emission=vec3(0.);
  }
  if(service>.5){
    vec3 screenCenter=vec3(side-.588,counterTop+.224,1.451);
    float display=interiorHit(vec3(p,0.),inv,screenCenter,vec3(.295,.224,.056),face);
    if(display<reach){
      reach=display;
      q=vec3(p+slope*reach,reach);
      vec2 xy=q.xy-screenCenter.xy;
      float panel=rect(xy-vec2(0.,.031),vec2(.26,.151),width);
      float led=thin(xy.x+.235,.017,width)*thin(xy.y+.164,.006,width);
      vec2 card=vec2(xy.x*orientation,xy.y-.031)/vec2(.499,.262);
      float status=ink(15.,card,width*3.);
      float edge=rect(xy-vec2(0.,.031),vec2(.271,.162),width)-panel;
      surface=vec3(.015,.021,.023)+vec3(.169)*edge;
      emission=vec3(.081,.526,.661)*panel*(.037+.783*status)+vec3(.187,.604,.337)*led;
      emission*=step(.7,abs(face.z))*(.168+.832*activeRoom);
      cavity=.72;
    }
  }else{
    // A reading lamp casts onto the actual top of the bedside cabinet.
    vec3 anchor=vec3(side-.506,counterTop+.449,1.447);
    vec3 toLamp=anchor-q;
    emission+=surface*incandescent*.203/(.124+dot(toLamp,toLamp));
    float stem=interiorHit(vec3(p,0.),inv,anchor-vec3(0.,.24,0.),vec3(.019,.227,.019),face);
    if(stem<reach){
      reach=stem;q=vec3(p+slope*reach,reach);
      surface=vec3(.119,.076,.043);emission=vec3(.122,.061,.016)*activeRoom;
    }
    // Tapered fabric shade with a brass lip. Intersect the finite cone,
    // preserving an open underside and a separate stem below the shade.
    vec3 delta=vec3(p,0.)-anchor;
    float radius=.153-.32*delta.y;
    float a=dot(ray.xz,ray.xz)-.1024*ray.y*ray.y;
    float b=dot(ray.xz,delta.xz)+.32*ray.y*radius;
    float c=dot(delta.xz,delta.xz)-radius*radius;
    float det=b*b-a*c;
    if(det>0.&&abs(a)>.0001){
      float shade=(-b-sqrt(det))/a;
      vec3 part=delta+shade*ray;
      if(shade>0.&&shade<reach&&abs(part.y)<.137){
        reach=shade;q=anchor+part;
        float pleat=seam(atan(part.x,part.z),.19635,.018,width*5.);
        float binding=thin(abs(part.y)-.131,.007,width);
        surface=vec3(.439,.319,.184);
        emission=incandescent*(.59+.68*abs(part.z)/.174)*(1.-.237*pleat-.69*binding);
      }
    }
  }
  // Project the aperture back onto the interior surface. The glazing
  // conceals the sun where the physical rail or the centre stile blocks it.
  vec2 source=q.xy+q.z*sunRay.xy/max(.04,sunRay.z);
  float solar=rect(source,vec2(1.26,1.15),.075+width)*step(.05,sunRay.z);
  solar*=1.-.9*thin(source.x,.041,.02+width);
  solar*=1.-.87*thin(source.y-.651,.036,.02+width);
  float skylight=.177/(.64+reach*.48)*(.18+.82*smoothstep(-.17,.24,sun.y));
  vec3 sourceOffset=vec3(abs(q.x)-mix(.722,.973,service),ceiling-q.y,q.z-clamp(q.z,.47,3.83));
  float lampWash=.417/(.561+dot(sourceOffset,sourceOffset));
  vec3 illumination=vec3(.59,.809,1.)*skylight+incandescent*(.158+lampWash)+sunlight()*(.32*solar*sunAccess);
  vec2 grainCoord=vec2(q.x+q.z*.951,q.y+q.z*.512);
  float patina=texture2D(alloy,grainCoord/1.069).a;
  float tint=grain(grainCoord*vec2(.478,1.27));
  surface*=.817+.101*patina+.238*tint;
  return (surface*illumination*cavity+emission)*vec3(.781,.909,.942);
}
`
