// Walls of the district's buildings: curtain walls, cast frames, panels and
// plated tanks. Every wall knows its own width and height in metres, so bays
// and floors always fit it whole. Windows have depth, rooms behind them, and
// panes that never hang quite true. Uses wear.ts and fixings.ts.

import { furnitureGLSL, roomLight } from './rooms.ts'
import type { Shell } from '../vessel/geometry'

/** What each vertex of a building must know about the wall it stands in.
 * span: half the width (a ring's radius if negative, 0 for a floor or roof),
 * then the wall's foot and head. at: place along the wall, or a ring's centre.
 * scale turns the drawing units of centres and radii into the mesh's own. */
export function wallsOf(shell: Shell, scale: number) {
  // Span and centre share a WebGPU binding. Write their final layout here
  // to avoid another 20 bytes per vertex and a conversion as districts load.
  const walls = new Float32Array((shell.pos.length / 3) * 5)
  const height = (i: number) => shell.pos[i * 3 + 1]
  for (const [first, size] of shell.flats) {
    const nx = shell.norm[first * 3],
      nz = shell.norm[first * 3 + 2],
      flat = Math.hypot(nx, nz)
    let low = Infinity,
      high = -Infinity
    const box = [Infinity, -Infinity, Infinity, -Infinity]
    for (let i = first; i < first + size; i++) {
      const x = shell.pos[i * 3],
        z = shell.pos[i * 3 + 2]
      const u = flat > 0.3 ? (x * nz - z * nx) / flat : x,
        v = flat > 0.3 ? 0 : z
      walls[i * 5 + 3] = u
      low = Math.min(low, height(i))
      high = Math.max(high, height(i))
      box[0] = Math.min(box[0], u)
      box[1] = Math.max(box[1], u)
      box[2] = Math.min(box[2], v)
      box[3] = Math.max(box[3], v)
    }
    for (let i = first; i < first + size; i++) {
      walls[i * 5 + 1] = low
      walls[i * 5 + 2] = high
      if (flat > 0.3) {
        walls[i * 5] = (box[1] - box[0]) / 2
        walls[i * 5 + 3] -= (box[0] + box[1]) / 2
      } else walls[i * 5 + 3] = Math.min(box[1] - box[0], box[3] - box[2])
    }
  }
  for (const { first, end, at: centre, radius } of shell.rounds) {
    let low = Infinity,
      high = -Infinity
    for (let i = first; i < end; i++) {
      low = Math.min(low, height(i))
      high = Math.max(high, height(i))
    }
    for (let i = first; i < end; i++) {
      walls[i * 5] = -radius * scale
      walls[i * 5 + 1] = low
      walls[i * 5 + 2] = high
      walls[i * 5 + 3] = centre[0] * scale
      walls[i * 5 + 4] = centre[2] * scale
    }
  }
  return walls
}

export const facades = String.raw`
${furnitureGLSL}
float facSpan(float x,float a,float b,float p){return baySpan(x,a,b,p);}
vec2 facSpan(vec2 x,vec2 a,vec2 b,vec2 p){return vec2(facSpan(x.x,a.x,b.x,p.x),facSpan(x.y,a.y,b.y,p.y));}
float facIn(vec2 p,vec2 lo,vec2 hi,vec2 px){
  vec2 c=clamp((min(p-lo,hi-p))/px+.5,0.,1.);return c.x*c.y;
}
// Rain draws dust down in threads that begin at an edge, d metres above.
float facRuns(vec2 p,float d,float seed,float px){
  float fine=mix(wearNoise(vec2(p.x*9.+seed,p.y*.22)),.5,smoothstep(.04,.15,px));
  float broad=mix(wearNoise(vec2(p.x*1.3+seed*3.,p.y*.05+5.)),.5,smoothstep(.3,1.,px));
  return exp(-max(d,0.)*.22)*smoothstep(.35,.95,fine*.55+broad*.6);
}
// Large, faint differences, as sun and soot leave on any tall wall.
float facAge(vec2 p,float seed,float px){return wearCloud(vec3(p*vec2(.09,.045),seed),px*.09)-.5;}

// e points from the pane to the eye in the right/up/out basis. Room
// depth instead increases inward. Flipping all three components sends
// the rear wall behind the camera and reverses horizontal parallax.
vec3 facRoom(vec2 at,vec3 room,vec3 e,vec3 l,vec2 id,float lamp,vec3 day,
             vec2 px,vec2 sill,vec2 head,float bay,float unresolved,vec3 mean){
  vec3 inward=normalize(vec3(-e.xy,max(.025,e.z)));
  vec2 o=clamp(at,vec2(.003),room.xy-.003);
  float line=max(px.x,px.y),blend=smoothstep(.048,.115,line);
  vec3 result=vec3(0.);
  if(blend<1.){
    float sky=clamp(3.2*dot(day,vec3(.22,.7,.08)),0.,.5);
    vec4 sunIn=vec4(l.xy,-l.z,sky*1.6);
    result=paneRoom(vec3(o,0.),inward,room,id,sill,head,bay,sunIn,sky,lamp);
  }
  if(blend>0.){
    vec3 source=mean,key=vec3(.5);
    if(unresolved<1.){
      key=vec3(paneHash(id),paneHash(id+17.3),paneHash(id+41.7));
      vec3 electric=paneHue(key.y)*(lamp*paneLoad(key.z)*(.65+.6*paneHash(id+61.)));
      source=mix(electric,mean,unresolved);
    }
    vec3 radiance=bayView(o,room,inward,px,day*3.2,source*${roomLight.toFixed(3)},key);
    result=mix(result,radiance,blend);
  }
  return result;
}

// p: metres from the wall's lower left corner. e, l: toward the eye and the
// sun, as right, up and out of the wall. look: this building's own numbers.
void facWindows(inout Face s,inout vec3 glow,inout float pane,inout float sunlit,
  vec2 p,vec2 size,vec3 e,vec3 l,vec2 px,float seed,vec4 look,vec3 paint,vec3 day){
  float wide=max(px.x,px.y);
  int style=int(look.x*4.);
  vec3 frameAlloy=mix(vec3(.055,.05,.046),vec3(.177,.187,.19),step(.45,look.y));
  // Corner posts and a coping close the wall.
  vec2 rim=vec2(min(.45,size.x*.08),min(.7,size.y*.08));
  float frame=1.-facIn(p,rim,size-rim,px);
  p-=rim;size-=2.*rim;
  vec2 want=style==0?vec2(1.5,3.9):style==1?vec2(3.1,3.5):style==2?vec2(1.8,3.7):vec2(4.2,3.8);
  want*=.92+.2*look.zw;
  vec2 count=max(vec2(1.),floor(size/want+.5)),cell=size/count,u=p/cell;
  vec2 id=clamp(floor(u),vec2(0.),count-1.),f=p-id*cell;
  vec2 lo=style==0?vec2(.025,.235):style==1?vec2(.2,.24):style==2?vec2(.018,.35):vec2(.085,.13);
  vec2 hi=style==0?vec2(.975,.985):style==1?vec2(.8,.8):style==2?vec2(.982,.86):vec2(.915,.93);
  float deep=style==0?.07:style==1?.34:style==2?.14:.62;
  float near=1.-smoothstep(.3,1.1,wide/deep),each_=1.-smoothstep(.35,1.1,max(px.x/cell.x,px.y/cell.y));
  // A plant floor now and then, open to the air behind blades.
  float every=11.+floor(look.z*8.),turn=mod(id.y+floor(look.y*every),every);
  float plant=count.y>9.?mix(1./every,1.-step(.5,turn),each_):0.;
  vec2 c2=facSpan(u,lo,hi,px/cell);float hole=c2.x*c2.y*(1.-frame)*(1.-plant);

  // The wall itself.
  if(style==0){
    // Glass runs past the floor slabs, with a dark box behind it there.
    float slab=facSpan(u.x,lo.x,hi.x,px.x/cell.x)*facSpan(u.y,.02,.22,px.y/cell.y);
    s.albedo=mix(frameAlloy,vec3(.075,.085,.09)*(.8+.5*look.w),slab);s.metal=.85;
    s.rough=mix(.38,.13,slab);
    float cap=facSpan(u.x+.5,.488,.512,px.x/cell.x);
    s.slope.x+=(fract(u.x+.5)-.5)*cell.x/.04*.5*cap*(1.-smoothstep(.01,.04,px.x));
  }else if(style==2){
    s.albedo=mix(paint,vec3(.33,.34,.345),.4);s.metal=.35;s.rough=.42;
    float joint=max(facSpan(u.x+.5,.495,.505,px.x/cell.x),facSpan(u.y+.5,.497,.503,px.y/cell.y));
    s.albedo*=1.-.6*joint;
    s.slope+=(vec2(wearHash(id+seed),wearHash(id+seed+4.))-.5)*.02*each_;
  }else{
    s.albedo=mix(paint,vec3(.31,.3,.28),style==1?.62:.35);s.metal=0.;s.rough=.78;
    vec2 g=u*(style==1?vec2(.5,1.):vec2(1.));
    float joint=max(facSpan(g.x+.5,.4965,.5035,px.x/cell.x),facSpan(g.y+.5,.496,.504,px.y/cell.y));
    s.albedo*=(1.-.55*joint)*(1.+(wearHash(floor(g+vec2(0.,.5))+seed)-.5)*.1*each_);
  }
  float sill=(f.y-lo.y*cell.y);
  float runs=facRuns(p,sill<0.?-sill:cell.y*.35-sill,seed,wide);
  s.albedo*=1.-(style==0?.12:.42)*runs*mix(.5,1.,look.w);

  // Look past the reveal to the glass that stands behind the wall's face.
  vec2 cellLo=lo*cell,cellHi=hi*cell,mid=.5*(cellLo+cellHi),half_=.5*(cellHi-cellLo);
  vec2 g=f-e.xy/max(e.z,.18)*deep*near;
  float seen=mix(1.,facIn(g,cellLo,cellHi,px),near)*hole;
  float jamb=hole-seen;
  s.albedo=mix(s.albedo,s.albedo*.72,jamb);s.ao*=1.-.4*jamb;
  vec2 cast_=g+l.xy/max(l.z,.12)*deep;
  float open_=mix(1.,facIn(cast_,cellLo,cellHi,px+.02),near);
  sunlit*=mix(1.,open_,hole);
  // Soft shade where the head of the opening hides the sky.
  s.ao*=1.-.45*seen*near*exp(-max(0.,cellHi.y-g.y)/deep*.9);

  // Panes: coated, a little warped, each hung at its own slight angle.
  vec2 name=id+seed*vec2(13.,29.);
  float h1=wearHash(name),h2=wearHash(name+41.),h3=wearHash(name+83.);
  vec3 coat=look.y<.33?vec3(.052,.076,.087):look.y<.66?vec3(.073,.085,.085):vec3(.089,.074,.061);
  coat*=.8+.35*look.w;coat*=1.+(h1-.5)*.12*each_;
  float metal=.92,rough=.055+.03*h2+.05*(1.-each_);
  vec2 slope=((vec2(h2,h3)-.5)*.014+(g-mid)/half_*.0045)*each_;
  // Mullions divide wide openings.
  float bars=0.;
  if(style==3||style==1){
    float parts=style==3?3.:2.;
    bars=facSpan((g.x-cellLo.x)/(2.*half_.x)*parts+.5,.482,.518,px.x*parts/(2.*half_.x));
  }
  // Blinds hang behind the pane. A partly lowered blind transmits
  // through the gaps, depending on the elevation of the eye.
  float idle=style==0?.7:.56;
  float drop=smoothstep(idle,.976,h3);
  float slatY=g.y-.118*e.y/max(e.z,.08);
  float length_=cellHi.y-cellLo.y;
  float fabric=bayStrip(slatY,cellHi.y-drop*length_,cellHi.y,px.y);
  float close_=clamp(.53+.36*h1-.43*e.y/max(e.z,.08),.18,.96);
  float blind=mix(.146,fabric*baySpan(slatY/.068,.0,close_,px.y/.068),each_);
  vec3 cloth=mix(vec3(.128,.107,.082),vec3(.058,.079,.091),mix(.5,h1,each_));
  vec3 glass=mix(coat,cloth,blind*.64);
  metal=mix(metal,.42,blind*.56);
  rough=mix(rough,.22,blind*.74);

  // Adjacent bays share the same back wall, lights and circuit. A short
  // end room stops at the actual corner of the building.
  float per=style==3?1.:style==1?2.:4.;
  float start=floor(per*wearHash(vec2(id.y,seed)));
  float number=floor((id.x+start)/per);
  float first=max(0.,number*per-start);
  float columns=max(1.,min(count.x,(number+1.)*per-start)-first);
  vec2 suiteId=vec2(number+seed*3.,id.y+mod(seed*7.,97.));
  float use_=wearHash(vec2(number+seed*7.,id.y+11.)),busy=wearHash(vec2(id.y+seed*5.,17.));
  float lamp=smoothstep(.507,.606,use_*.61+busy*.39);
  float unresolved=smoothstep(.27,.93,max(px.x/(cell.x*columns),px.y/cell.y));
  vec3 mean=mix(vec3(1.,.68,.41),vec3(.76,.9,1.03),.18+.61*look.y);
  mean*=.36*bayCircuit(u,px/cell,look.zw);
  float solid=max(bars,0.);
  pane=seen*(1.-solid);
  if(pane>.0001){
    vec2 at=vec2((id.x-first)*cell.x+g.x,g.y);
    vec3 room=vec3(columns*cell.x,max(cellHi.y+.014,cell.y-.21),4.2+3.2*paneHash(suiteId+2.));
    vec3 inside=facRoom(at,room,e,l,suiteId,lamp,day,px,cellLo,cellHi,cell.x,unresolved,mean);
    // Through two laminated leaves. At grazing incidence the outer
    // reflection grows and the opening behind the frame loses light.
    float cosine=clamp(e.z,.0,1.);
    float transmit=1.-pow(1.-cosine,5.);
    glow+=inside*(.49+.156*look.w)*transmit*transmit*(1.-.79*blind)*pane;
  }
  s.albedo=mix(s.albedo,mix(glass,frameAlloy,solid),seen);
  s.metal=mix(s.metal,mix(metal,.85,solid),seen);
  s.rough=mix(s.rough,mix(rough,.4,solid),seen);
  s.slope=mix(s.slope,slope,seen);
  if(plant>0.){
    float slat=mix(.42,.12+.75*smoothstep(.25,.7,fract(p.y/.28)),1.-smoothstep(.08,.28,px.y));
    float post=facSpan(u.x+.5,.47,.53,px.x/cell.x);
    vec3 blade=mix(paint,vec3(.2),.5)*mix(slat,.8,post);
    s.albedo=mix(s.albedo,blade,plant);s.metal=mix(s.metal,.2,plant);s.rough=mix(s.rough,.6,plant);
    s.slope=mix(s.slope,vec2(0.,.35*(1.-smoothstep(.08,.28,px.y))),plant);
  }
  vec3 trim=style==0?frameAlloy:s.albedo;
  s.albedo=mix(s.albedo,trim*(1.-.3*runs),frame);
}

// Folded panels on rails, or a cast wall when the paint is rough.
void facPanels(inout Face s,vec2 p,vec2 size,vec2 want,vec2 px,float seed,float worn){
  float wide=max(px.x,px.y);
  vec2 count=max(vec2(1.),floor(size/want+.5)),cell=size/count,u=p/cell,id=floor(u);
  vec2 g=(fract(u)-.5)*cell,edge=.5*cell-abs(g);
  float each_=1.-smoothstep(.3,1.,max(px.x/cell.x,px.y/cell.y));
  vec2 name=id+seed*vec2(17.,37.);
  vec2 j=vec2(facSpan(u.x+.5,.5-.012/cell.x,.5+.012/cell.x,px.x/cell.x),facSpan(u.y+.5,.5-.012/cell.y,.5+.012/cell.y,px.y/cell.y));
  float joint=max(j.x,j.y);
  s.albedo*=1.+((wearHash(name)-.5)*.1)*each_;
  s.rough+=(wearHash(name+5.)-.5)*.1*each_;
  // Sheet metal never lies flat between its fixings.
  s.slope+=((vec2(wearHash(name+9.),wearHash(name+13.))-.5)*.016+g/cell*.022*(wearHash(name+15.)-.3))*each_;
  s.slope-=sign(g)*(1.-smoothstep(vec2(0.),vec2(.03),edge))*.5*(1.-smoothstep(.008,.03,wide));
  s.albedo*=1.-.6*joint;s.ao*=1.-.4*joint;
  float runs=facRuns(p,size.y-p.y,seed,wide)+.4*facRuns(p+91.,cell.y-(g.y+.5*cell.y),seed+3.,wide);
  s.albedo=mix(s.albedo,s.albedo*vec3(.5,.46,.41),clamp(runs*worn,0.,.8));
  s.rough=clamp(s.rough+.15*runs*worn,.1,1.);
}

// Welded courses around a tank. Water sits on every ring and starts rust.
void facTank(inout Face s,vec2 p,vec2 size,vec2 px,float seed,float age){
  float wide=max(px.x,px.y);
  float rows=max(1.,floor(size.y/2.7+.5)),row=floor(p.y/size.y*rows),h=size.y/rows,fy=p.y-row*h;
  float cols=max(3.,floor(size.x/8.5+.5)),w=size.x/cols,x=p.x/w+.37*row+wearHash(vec2(row,seed)),col=mod(floor(x),cols);
  float fx=(fract(x)-.5)*w;
  float each_=1.-smoothstep(.2,.9,wide/h);
  vec2 name=vec2(col,row)+seed*31.;
  s.albedo*=1.+(wearHash(name)-.5)*.07*each_;
  float seam=max(facSpan(p.y/h+.5,.5-.014/h,.5+.014/h,px.y/h),facSpan(x+.5,.5-.012/w,.5+.012/w,px.x/w));
  s.albedo*=1.-.3*seam;s.rough+=.12*seam;
  // Weld shrinkage pulls the plates into a shallow quilt.
  s.slope+=vec2(fx/w*2.*.03,(fy/h-.5)*2.*.028)*each_*(.6+.8*wearHash(name+3.));
  vec3 q=vec3(p*vec2(.35,.5),seed);
  s.slope+=(vec2(wearNoise(q),wearNoise(q+31.))-.5)*.03*(1.-smoothstep(1.,3.,wide));
  float runs=facRuns(p,size.y-p.y,seed,wide)*.8+.5*facRuns(p+57.,h-fy,seed+7.,wide);
  // Rust starts at welds and under rings, then follows the water down.
  float weld=exp(-min(fy,(.5*w-abs(fx))*1.5)*6.)*each_;
  float bloom=smoothstep(.76,.95,wearCloud(vec3(p*vec2(1.7,.7),seed),wide*1.7)+.1*(age-.5)+.2*weld+.14*runs);
  s.albedo=mix(s.albedo,s.albedo*vec3(.52,.45,.38),clamp(runs*.7,0.,.8));
  s.albedo=mix(s.albedo,vec3(.13,.058,.026)*(.7+.6*wearHash(floor(p*9.))),bloom*.5*(.3+age));
  s.rough=clamp(s.rough+.2*runs+.3*bloom,.15,1.);
  float foot=exp(-p.y*.5);s.albedo*=1.-.35*foot;
}

// Street level: piers with doors, shutters or shop glass between them.
void facGround(inout Face s,inout vec3 glow,inout float pane,inout float sunlit,vec2 p,vec2 size,
  vec3 e,vec3 l,vec2 px,float seed,vec4 look,float trade,vec3 paint,vec3 day){
  float wide=max(px.x,px.y);
  vec2 count=max(vec2(1.),floor(size/vec2(7.2,5.4)+.5)),cell=size/count,u=p/cell,id=floor(u),f=p-id*cell;
  float each_=1.-smoothstep(.3,1.,max(px.x/cell.x,px.y/cell.y));
  bool street_=id.y<.5;float deep=street_?1.1:.5;
  vec2 lo=vec2(.075,street_?.0:.14),hi=vec2(.925,street_?.84:.86);
  vec2 c2=facSpan(u,lo,hi,px/cell);float hole=c2.x*c2.y,near=1.-smoothstep(.3,1.2,wide/deep);
  s.albedo=mix(paint,vec3(.27,.262,.245),.7);s.rough=.82;s.metal=0.;
  fixBare(s,p,true,look.w,wide);
  float runs=facRuns(p,size.y-p.y,seed,wide);s.albedo*=1.-.35*runs;
  vec2 a=lo*cell,b=hi*cell,g=f-e.xy/max(e.z,.18)*deep*near;
  float seen=mix(1.,facIn(g,a,b,px),near)*hole,jamb=hole-seen;
  s.albedo*=1.-.35*jamb;s.ao*=1.-.55*jamb;
  sunlit*=mix(1.,facIn(g+l.xy/max(l.z,.12)*deep,a,b,px+.03),hole*near);
  // A whole storey is let to one trade, with an exception here and there.
  float pick=wearHash(vec2(id.y+seed*11.,wearHash(id+seed)<.86?3.:id.x)),shade=.5*exp(-max(0.,b.y-g.y)/deep);
  vec3 c;float r,m,glass=0.;vec2 slope=vec2(0.);vec3 lit=vec3(0.);
  float shop=trade<1.5?.72:trade<2.5?.1:.25;
  if(pick<shop){
    // Glazed bay with a transom and a lobby behind.
    vec2 q=vec2((g.x-a.x)/(b.x-a.x)*4.,(g.y-a.y));
    float bars=max(facSpan(q.x+.5,.485,.515,px.x*4./(b.x-a.x)),fixLine(abs(q.y-2.7),.04,px.y));
    glass=1.-bars;c=mix(vec3(.05,.052,.055),vec3(.1,.11,.115),glass);r=mix(.4,.06,glass);m=.9;
    vec2 n_=vec2(floor(q.x),step(2.7,q.y))+id*7.+seed;
    slope=(vec2(wearHash(n_),wearHash(n_+3.))-.5)*.012*each_;
    float lamp=step(.45,wearHash(id+seed*3.));
    if(glass*seen>.0001){
      vec2 name=id+vec2(seed*3.,mod(seed*5.,173.));
      vec3 room=vec3(max(b-a,vec2(.1)),7.7);
      vec3 light_=facRoom(g-a,room,e,l,name,lamp,day,px,vec2(0.),room.xy,room.x,
                          1.-each_,vec3(.433,.348,.277));
      float pass=1.-pow(1.-clamp(e.z,0.,1.),5.);
      lit=light_*(.58*glass*pass*pass);
    }
  }else if(pick<shop+(1.-shop)*.7){
    // Roller shutter: slats between guides, bent and patched low down.
    float y=g.y/.11,k=1.-smoothstep(.03,.1,px.y);
    c=mix(mix(vec3(.17,.18,.18),paint*.8,step(.6,wearHash(id+seed+5.))),vec3(.24,.235,.22),wearHash(id+seed+8.)*.6);
    c*=.88+.12*mix(.5,smoothstep(0.,.35,fract(y)),k);
    r=.52;m=.45;slope.y=(fract(y)-.5)*.55*k;
    slope+=(vec2(wearNoise(g*1.3+id*9.),wearNoise(g*1.1+id*9.+40.))-.5)*.05;
    c=mix(c,vec3(.12,.075,.045),smoothstep(.55,.85,wearCloud(vec3(g*1.6,seed+id.x),wide*1.6)+.25*exp(-g.y*1.5))*.6);
    float guide=fixLine(b.x-a.x-abs(2.*g.x-a.x-b.x),.16,px.x*2.);c=mix(c,vec3(.09),guide);
    float bar=fixLine(abs(g.y-a.y-.08),.08,px.y);c=mix(c,vec3(.3,.22,.04)*(.4+.6*step(.5,fract((g.x+g.y)*1.6))),bar*step(.4,look.z)*float(street_));
  }else{
    // Louvres to a plant room or a parking deck.
    float k=1.-smoothstep(.05,.18,px.y);
    c=mix(vec3(.11,.113,.115),paint*.5,.3)*mix(.6,.2+.8*smoothstep(.2,.7,fract(g.y/.2)),k);r=.6;m=.3;slope.y=.4*k;
  }
  s.albedo=mix(s.albedo,c,seen);s.rough=mix(s.rough,r,seen);s.metal=mix(s.metal,m,seen);s.slope=mix(s.slope,slope,seen);
  s.ao*=1.-shade*seen*near;pane=glass*seen;glow+=lit*seen;
  // A lamp under the head of every street bay.
  if(street_){
    vec2 o=(g-vec2(.5*(a.x+b.x),b.y-.12))/vec2(.55,.045);
    float d=max(abs(o.x),abs(o.y));
    glow+=vec3(1.,.8,.55)*1.5*clamp((1.-d)*.045/px.y+.5,0.,1.)*min(1.,.09/px.y)*seen;
  }
}

// Flat roofs: welded sheets, ponds that dried, patches over old leaks.
void facRoof(inout Face s,vec2 p,float seed,float px,vec3 paint){
  float strip=floor(p.x/2.1),each_=1.-smoothstep(.5,1.8,px);
  s.albedo=mix(mix(vec3(.23,.228,.22),vec3(.105,.105,.105),step(.55,wearHash(vec2(seed,3.)))),paint,.18);
  s.metal=0.;s.rough=.88;
  s.albedo*=1.+(wearHash(vec2(strip,floor(p.y/11.+wearHash(vec2(strip,seed))))+seed)-.5)*.12*each_;
  s.albedo*=1.-.25*facSpan(p.x/2.1,.0,.03,px/2.1);
  float pond=wearCloud(vec3(p*.13,seed+3.),px*.13);
  s.albedo*=1.-.35*smoothstep(.5,.72,pond);
  s.albedo=mix(s.albedo,s.albedo*1.25+.01,.2*(smoothstep(.485,.5,pond)-smoothstep(.5,.54,pond)));
  s.albedo*=.9+.2*wearCloud(vec3(p*1.1,seed),px*1.1);
}
`
