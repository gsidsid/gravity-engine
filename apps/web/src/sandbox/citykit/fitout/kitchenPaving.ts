// Shop finishes live on the existing metric walking face, below the sill.
// The tiles and boards run with the premises, including reversed arcade
// bays. Offcuts stop at the real wall. A quiet mip is important in flight.
export const floorDefinitions=String.raw`
#if defined(PORT_FACE) && defined(DIFFUSE) && !defined(MOTOR_TRACTION) && !defined(CITY_SHAPES)
// Box-filter a thin line across its projected footprint. Retain coverage
// at glancing angles instead of growing the grout to a whole pixel.
float floorRibbon(float dist,float halfWidth,float footprint){
  float a=max(.00032,footprint*.563);
  return max(0.,min(halfWidth,dist+a)-max(-halfWidth,dist-a))/(2.*a);
}

// Local x along the shopfront, y from the glass towards the rear wall.
void layFloor(vec2 uv,vec2 fp,int mixId,inout vec3 pigment,inout float rough,
              inout float metal,inout float ao,out vec2 slope){
  slope=vec2(0.);
  float pp=max(fp.x,fp.y),near=1.-smoothstep(.031,.182,pp);
  if(near<=0.)return;
  float tooth=1.-smoothstep(.006,.028,pp);
  float age=lumenPick(uv*vec2(.819,1.437)+vec2(14.,2.));
  float smear=lumenPick(uv*vec2(6.2,4.)+vec2(7.,.3));
  // Honed aggregate, fired quarry plate, dense blockboard, or two
  // courses of acid-resistant plant flooring separated by a flush grate.
  bool mosaic=mixId==1,board=mixId==2,works=mixId==3;
  vec2 stepSize=mixId==0?vec2(.303):mosaic?vec2(.598):
    board?vec2(1.341,.174):works?vec2(1.19,.794):vec2(.714,.427);
  vec2 o=uv+vec2(.084,-.105);
  if(board)o.x+=.447*mod(floor(o.y/stepSize.y),3.);
  if(mixId==4)o.x+=.357*mod(floor(o.y/stepSize.y),2.);
  vec2 cell=floor(o/stepSize),where=fract(o/stepSize);
  vec2 edge=(where-step(.5,where))*stepSize;
  float tone=lumenHash(cell+float(mixId)*vec2(15.,7.))-.5;
  float joint=board?.0019:mosaic?.0028:works?.0042:.004;
  joint+=.0015*(smear-.45);
  float groutX=floorRibbon(edge.x,joint,fp.x),groutY=floorRibbon(edge.y,joint,fp.y);
  float grout=groutX+groutY-groutX*groutY;
  vec2 bevel=sign(edge)*max(vec2(0.),1.-abs(abs(edge)-joint)/max(vec2(.005),fp));
  vec2 sub=1.-smoothstep(vec2(.006),vec2(.038),fp);
  slope=bevel*sub*(board?.084:works?.14:.122);
  vec3 diffuse=pigment*(1.+tone*(board?.417:mosaic?.196:.294)+.183*(smear-.5)+.26*(age-.5));
  float gloss=clamp(.54*rough+.46*(board?.434:works?.598:mosaic?.33:.464)+.088*tone-.096*age,.26,.83);
  float metalness=metal*.32;
  float mark=0.;
  if(board){
    // Quarter-sawn grain bends around the annual growth. The height
    // stays below the varnish. Don't let a plank act like a mirror.
    float bend=lumenPick(vec2(uv.x*.83,cell.y*9.+.291))-.5;
    float grain=lumenPick(vec2(uv.x*2.05,(uv.y+bend*.068)*83.)+cell.y*7.92);
    diffuse*=vec3(1.091,.927,.778)*(1.+.322*(grain-.5)*sub.y);
    float join=length(abs(edge)-vec2(.026,.028));
    float dowel=(1.-smoothstep(.003,.008+min(pp,.012),join))*tooth;
    diffuse*=1.-.71*dowel;
    gloss+=.033*(grain-.36);
  }else if(mosaic){
    // Interrupted chips are irregularly cut, with an unbroken fine
    // brass expansion runner on the approach to the dining booths.
    vec2 q=uv*vec2(71.,59.);
    float bit=lumenHash(floor(q));
    vec2 chip=fract(q)-.5;
    chip.x+=chip.y*(bit-.5);
    float body=1.-smoothstep(.09,.174,dot(chip,chip));
    diffuse*=1.+tooth*body*(smoothstep(.83,1.,bit)*1.27-.591*(1.-smoothstep(.03,.17,bit)));
    float run=abs(uv.y-.692);
    float shelf=floorRibbon(run,.062,fp.y);
    diffuse=mix(diffuse,diffuse*vec3(.165,.203,.227),shelf);
    mark=floorRibbon(run-.044,.0055,fp.y);
  }else if(works){
    // A replaceable tread cassette spans the service opening. A rubbed
    // steel check breaks at the expansion gaps and fades with pitch.
    float tray=floorRibbon(uv.y-.522,.248,fp.y);
    vec2 t=vec2(uv.x+uv.y,uv.x-uv.y)*vec2(12.,16.);
    vec2 stud=fract(t)-.5;
    float check=1.-smoothstep(.14,.23,abs(stud.x)*.49+abs(stud.y));
    diffuse=mix(diffuse,diffuse*(.48+.64*check*tooth),tray);
    metalness=mix(metalness,.486+.313*check*tooth,tray);
    gloss=mix(gloss,.573-.19*check*tooth,tray);
    slope+=tray*.046*tooth*check*sign(stud.y)*vec2(1.,-1.);
    mark=floorRibbon(abs(uv.y-.522)-.254,.0065,fp.y);
  }else if(mixId==0){
    // Kiln flashes stay on one tile. A flush replaceable apron at the
    // back protects the clay from the legs of heavy appliances.
    diffuse*=mix(vec3(.808,.913,1.066),vec3(1.104,.943,.841),tone+.5);
    float strip=floorRibbon(uv.y-3.856,.448,fp.y);
    float stud=1.-smoothstep(.218,.399,length(fract(uv/.034)-.5));
    diffuse=mix(diffuse,vec3(.019,.022,.021)*(.917+.278*stud*tooth),strip);
    gloss=mix(gloss,.724-.076*stud*tooth,strip);
    grout*=1.-strip;
    slope*=1.-strip;
  }
  vec3 caulk=board?vec3(.008,.007,.005):vec3(.014,.016,.015);
  diffuse=mix(diffuse,min(caulk,diffuse*.42),grout*.874);
  gloss=mix(gloss,.73,grout);
  if(mark>0.){
    vec3 edgeColour=mosaic?vec3(.292,.182,.077):vec3(.176,.187,.172);
    diffuse=mix(diffuse,edgeColour*(.726+.481*smear),mark);
    metalness=mix(metalness,.808,mark);
    gloss=mix(gloss,.278+.118*age,mark);
  }
  pigment=mix(pigment,diffuse,near);
  rough=mix(rough,gloss,near);
  metal=mix(metal,metalness,near);
  ao*=1.-.23*grout*near;
  slope*=near;
}
#endif
`

export const roomFloor=String.raw`
#if defined(PORT_FACE) && defined(DIFFUSE) && !defined(MOTOR_TRACTION) && !defined(CITY_SHAPES)
  if(enclosed&&abs(fitted.x+2.)<.01&&stock>=64&&stock<=74&&n.y>.98&&
     vDiffuseUV.y< -64.&&vDiffuseUV.y> -102.&&vDiffuseUV.x>=0.){
    vec2 q=vec2(vDiffuseUV.x,-vDiffuseUV.y-64.);
    int family=int(floor(q.y*.125));
    q.y-=8.*float(family);
    vec2 dx=vec2(duv.x,-duv.y),dy=vec2(duw.x,-duw.y),s;
    vec2 fp=sqrt(dx*dx+dy*dy);
    layFloor(q,fp,family,albedo,rough,metal,ao,s);
    // Transport both partial derivatives into the mesh frame. The port
    // then handles planetary curvature and instance rotation as usual.
    float d=dpx.x*dpy.z-dpx.z*dpy.x;
    if(abs(d)>1.e-13){
      float a=dot(s,dx),b=dot(s,dy);
      bump.xz=.52*bump.xz+vec2(a*dpy.z-b*dpx.z,b*dpx.x-a*dpy.x)/d;
    }
  }
#endif
`
