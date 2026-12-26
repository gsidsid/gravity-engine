// Walls of the district's buildings: curtain walls, cast frames, panels and
// plated tanks. Every wall knows its own width and height in metres, so bays
// and floors always fit it whole. Windows have depth, rooms behind them, and
// panes that never hang quite true. Uses wear.ts and fixings.ts.

import type { Shell } from '../vessel/geometry'

/** What each vertex of a building must know about the wall it stands in.
 * span: half the width (a ring's radius if negative, 0 for a floor or roof),
 * then the wall's foot and head. at: place along the wall, or a ring's centre.
 * scale turns the drawing units of centres and radii into the mesh's own. */
export function wallsOf(shell: Shell, scale: number) {
  const count = shell.pos.length / 3,
    span = new Float32Array(count * 3),
    at = new Float32Array(count * 2)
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
      at[i * 2] = u
      low = Math.min(low, height(i))
      high = Math.max(high, height(i))
      box[0] = Math.min(box[0], u)
      box[1] = Math.max(box[1], u)
      box[2] = Math.min(box[2], v)
      box[3] = Math.max(box[3], v)
    }
    for (let i = first; i < first + size; i++) {
      span[i * 3 + 1] = low
      span[i * 3 + 2] = high
      if (flat > 0.3) {
        span[i * 3] = (box[1] - box[0]) / 2
        at[i * 2] -= (box[0] + box[1]) / 2
      } else at[i * 2] = Math.min(box[1] - box[0], box[3] - box[2])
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
      span.set([-radius * scale, low, high], i * 3)
      at.set([centre[0] * scale, centre[2] * scale], i * 2)
    }
  }
  return { span, at }
}

export const facades = String.raw`
// Share of a pixel p wide that a..b of every unit covers.
float facSpan(float x,float a,float b,float p){
  p=max(p,1e-4);vec2 e=vec2(x-.5*p,x+.5*p),f=floor(e)*(b-a)+clamp(fract(e)-a,0.,b-a);
  return clamp((f.y-f.x)/p,0.,1.);
}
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

// A box of a room seen through its window. at: on the glass, in metres from
// the room's lower left corner. d points inward.
vec3 facRoom(vec2 at,vec3 room,vec3 d,float id,float lamp,vec3 day){
  vec3 o=vec3(at,0.),far=vec3(d.x>0.?room.x:0.,d.y>0.?room.y:0.,room.z);
  vec3 t=(far-o)/(d+vec3(d.x>=0.?1e-4:-1e-4,d.y>=0.?1e-4:-1e-4,1e-4));
  float k=min(t.x,min(t.y,t.z));vec3 q=o+d*k;
  float a=wearHash(vec2(id,3.)),b=wearHash(vec2(id,7.));
  vec3 paint=mix(vec3(.5,.47,.42),vec3(.42,.46,.48),a),c;
  float ceiling=0.;
  if(k==t.y){
    c=d.y>0.?vec3(.6):mix(vec3(.16,.13,.1),vec3(.2,.21,.22),b);
    if(d.y>0.){vec2 g=abs(fract(q.xz/vec2(1.8,2.4))-.5);ceiling=step(g.x,.33)*step(g.y,.1);}
  }else{
    c=paint;
    // Desks, cupboards and people blur into a darker lower half.
    float rows=wearHash(vec2(floor((k==t.z?q.x:q.z)/.9)+id*3.,5.));
    c*=1.-.65*step(q.y,.7+.9*rows*rows);
    c=mix(c,vec3(.3,.2,.14)*(.6+b),step(.8,rows)*step(q.y,2.1)*.7);
  }
  vec3 tone=mix(vec3(1.,.74,.47),vec3(.86,.95,1.),smoothstep(.25,.8,a));
  return c*(day*exp(-q.z*.38)+lamp*tone*(.35+.25*b))+ceiling*lamp*tone*1.6;
}

// p: metres from the wall's lower left corner. e, l: toward the eye and the
// sun, as right, up and out of the wall. look: this building's own numbers.
void facWindows(inout Face s,inout vec3 glow,inout float pane,inout float sunlit,
  vec2 p,vec2 size,vec3 e,vec3 l,vec2 px,float seed,vec4 look,vec3 paint,vec3 day){
  float wide=max(px.x,px.y);
  int style=int(look.x*4.);
  vec3 alloy=mix(vec3(.055,.05,.046),vec3(.36,.37,.38),step(.45,look.y));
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
    s.albedo=mix(alloy,vec3(.075,.085,.09)*(.8+.5*look.w),slab);s.metal=.85;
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
  vec3 coat=look.y<.33?vec3(.1,.13,.145):look.y<.66?vec3(.115,.125,.125):vec3(.15,.125,.1);
  coat*=.75+.6*look.w;coat*=1.+(h1-.5)*.12*each_;
  float metal=.92,rough=.055+.03*h2+.05*(1.-each_);
  vec2 slope=((vec2(h2,h3)-.5)*.014+(g-mid)/half_*.0045)*each_;
  // Mullions divide wide openings.
  float bars=0.;
  if(style==3||style==1){
    float parts=style==3?3.:2.;
    bars=facSpan((g.x-cellLo.x)/(2.*half_.x)*parts+.5,.482,.518,px.x*parts/(2.*half_.x));
  }
  // Blinds, let down by whoever sat there.
  float idle=style==0?.7:.56,drop=h3<idle?0.:h3<.86?(h3-idle)*3.:1.;
  float blind=mix(.24,smoothstep(-px.y,px.y,g.y-mix(cellHi.y,cellLo.y,drop)),each_);
  float slats=.82+.18*mix(.5,step(.3,fract(g.y/.07)),1.-smoothstep(.02,.06,px.y));
  vec3 cloth=mix(vec3(.21,.205,.19),vec3(.1,.11,.115),h1)*slats;
  vec3 glass=mix(coat,cloth,blind*.8);
  metal=mix(metal,.3,blind*.8);
  // Rooms are a few bays wide. Whole floors tend to be in use together.
  float per=style==3?1.:style==1?2.:4.,start=floor(3.*wearHash(vec2(id.y,seed)));
  float number=floor((id.x+start)/per);
  float use_=wearHash(vec2(number+seed*7.,id.y+11.)),busy=wearHash(vec2(id.y+seed*5.,17.));
  float lamp=smoothstep(.7,.74,use_*.6+busy*.4);
  vec3 inside=day*.3+.02;
  if(each_>.01){
    vec2 at=vec2((id.x+start-number*per)*cell.x+f.x,f.y)-e.xy/max(e.z,.18)*deep*near;
    vec3 room=vec3(per*cell.x,cell.y*.9,5.5+3.*h2);
    vec3 view=facRoom(clamp(at,vec2(.01),room.xy-.01),room,-e,number+id.y*31.+seed,lamp,day);
    inside=mix(inside,view,each_);
  }
  float past=1.-blind*mix(1.,.72,lamp);
  vec3 lit=inside*past*(.34+.2*look.w);
  float solid=max(bars,0.);
  s.albedo=mix(s.albedo,mix(glass,alloy,solid),seen);
  s.metal=mix(s.metal,mix(metal,.85,solid),seen);
  s.rough=mix(s.rough,mix(rough,.4,solid),seen);
  s.slope=mix(s.slope,slope,seen);
  pane=seen*(1.-solid);
  glow+=lit*pane;
  if(plant>0.){
    float slat=mix(.42,.12+.75*smoothstep(.25,.7,fract(p.y/.28)),1.-smoothstep(.08,.28,px.y));
    float post=facSpan(u.x+.5,.47,.53,px.x/cell.x);
    vec3 blade=mix(paint,vec3(.2),.5)*mix(slat,.8,post);
    s.albedo=mix(s.albedo,blade,plant);s.metal=mix(s.metal,.2,plant);s.rough=mix(s.rough,.6,plant);
    s.slope=mix(s.slope,vec2(0.,.35*(1.-smoothstep(.08,.28,px.y))),plant);
  }
  vec3 trim=style==0?alloy:s.albedo;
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
    vec3 v=each_>.01?facRoom(clamp(g-a,vec2(.01),b-a-.01),vec3(b-a,9.),-e,id.x+seed*9.,lamp,day):vec3(.1);
    lit=mix(day*.3+.03,v,each_)*.4*glass;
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
