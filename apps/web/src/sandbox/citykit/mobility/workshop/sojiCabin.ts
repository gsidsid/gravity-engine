// The airport crew car and the stop-equipped shuttle share a running
// gauge. Only the crew car uses the enclosed upper UV register. Keep the
// four existing chairs, their orientation and both rows of grab rails.
// All work is local to the visible glass and its existing opaque pass.
export const sojiWindows=String.raw`
              if(!side){
                if(D.z<0.)cut=1.;
                else{
                  float border=1.-abs(hit.x)/.844;
                  float bow=.027*border*(2.-border)-.01;
                  float v=clamp((hit.y-.949-bow)/1.275,0.,1.);
                  cut=max(abs(hit.x)-.921*mix(.866,.807,v),
                    abs(hit.y-1.5865-bow)-.5715);
                }
              }else{
                float z=hit.z;
                // The fixed wall has intermediate uprights at different
                // stations from the two .674 m sliding leaves opposite.
                float postGap=D.x>0.?min(abs(z),abs(abs(z)-.674)):
                  min(abs(z+.823),abs(z-.326));
                if(z<1.554){
                  cut=max(max(-1.691-z,z-1.51),max(.044-postGap,abs(hit.y-1.738)-.4765));
                }else{
                  float v=clamp((hit.y-1.211)/1.055,0.,1.);
                  float tail=2.37-.431*v;
                  float u=clamp((z-1.554)/(tail-1.554),0.,1.);
                  v=clamp((hit.y-1.211+.195*u)/(1.055+.195*u),0.,1.);
                  u=(z-1.554)/(.816-.431*v);
                  cut=max((abs(u-.5)-.3857)*(.816-.431*v),
                    (abs(v-.5)-.4517)*(1.055+.195*u));
                }
              }
`

// Cut the carrier at the top corners and turn the leading edge around
// the cushion. Step to the actual sloping plane if it is the first
// surface seen. This leaves a solid side at oblique viewing angles.
export const sojiShoulder=String.raw`
              if(soji){
                float topCut=rest?.026:.054;
                vec2 plane=vec2(sign(r.x),1.);
                float lip=dot(plane,r.xy)-size.x-size.y+topCut;
                if(lip>0.){
                  float slope=-dot(plane,chairD.xy);
                  if(slope<.0001)continue;
                  t+=lip/slope;
                  if(t>=min(leave,closest))continue;
                  r=chairP+chairD*t-centre;
                }
                vec2 turn=sign(r.xz);
                lip=dot(turn,r.xz)-size.x-size.z+.017;
                if(lip>0.){
                  float slope=-dot(turn,chairD.xz);
                  if(slope<.0001)continue;
                  t+=lip/slope;
                  if(t>=min(leave,closest))continue;
                  r=chairP+chairD*t-centre;
                  if(abs(r.x)+r.y>size.x+size.y-topCut)continue;
                }
              }
`

export const sojiBack=String.raw`
              if(soji){
                vec2 margin=size.xy-abs(r.xy);
                float fold=min(min(margin.x,margin.y),
                  .7071*(margin.x+size.y-r.y-(rest?.026:.054)));
                float welt=1.-smoothstep(.002,.006+aa,abs(fold-.015));
                float corner=smoothstep(.005,.022,abs(r.x)+abs(r.z)-size.x-size.z+.018);
                // The outer faces carry a moulded hand recess, a map
                // pocket and a narrow satin retaining hoop. The face
                // toward the aisle has an inlaid, ribbed wool panel.
                if(!rest&&r.z*front<-.044){
                  vec2 a=abs(r.xy-vec2(0.,.135))-vec2(.102,.006);
                  float grip=length(max(a,0.))-.023;
                  float gripGlint=1.-smoothstep(.002,.009+aa,abs(grip-.008));
                  float lip=abs(r.y+.024)-.011;
                  float width=.156+.109*min(0.,r.y+.029);
                  float pocket=max(abs(r.x)-width,abs(r.y+.102)-.078);
                  float channel=1.-smoothstep(.002,.01+aa,abs(pocket));
                  float tag=max(abs(r.x-.08*sign(x))-.03,abs(r.y-.042)-.012);
                  upholstery=mix(leather*.74,vec3(.159,.174,.177),smoothstep(.009,.029,fold));
                  upholstery=mix(upholstery,vec3(.033,.048,.058),1.-smoothstep(-aa,aa,grip));
                  upholstery=mix(upholstery,vec3(.102,.122,.133),1.-smoothstep(-aa,aa,pocket));
                  upholstery+=vec3(.213,.203,.164)*gripGlint+.055*channel;
                  upholstery+=vec3(.087,.083,.059)*(1.-smoothstep(-aa,aa,max(lip,abs(r.x)-width)));
                  upholstery+=stripTint*.28*(1.-smoothstep(-aa,aa,tag));
                }else{
                  float seam=abs(fract((r.y+.043)*17.)-.5)/17.;
                  float pad=1.-smoothstep(.104,.138+aa,abs(r.x));
                  upholstery+=.037*pad-.032*pad*(1.-smoothstep(.002,.007+aa,seam));
                  if(rest)upholstery+=vec3(.128,.097,.051)*smoothstep(-.034,.051,r.y);
                }
                upholstery+=(.052*welt+.059*corner)*(1.-smoothstep(.002,.021,aa));
                upholstery*=.64+.36*smoothstep(-.24,.156,r.y);
              }
`

// A shallow luggage rack sits behind the capacity strip. A folded
// aluminium return, four restraints and the released door indicator
// share the existing intersection at X=±.764.
export const sojiRack=String.raw`
                if(soji){
                  float z=abs(p.x)-1.495;
                  float sy=p.y-1.961;
                  float bracket=max(abs(abs(z)-.348)-.016,abs(sy-.166)-.146);
                  float ledge=max(abs(z)-.452,abs(sy+.118)-.026);
                  float panel=max(abs(z)-.441,abs(sy)-.096);
                  float shoulder=.7071*(abs(z)+abs(sy)-.503);
                  panel=max(panel,shoulder);
                  float frame=min(min(bracket,ledge),panel);
                  float span=abs(fract((z+.019)*5.4)-.5)/5.4;
                  float spanGlow=1.-smoothstep(.009,.021+aa,length(vec2(span,sy)));
                  float rail=1.-smoothstep(.001,.008+aa,abs(sy));
                  float joint=1.-smoothstep(.003,.008+aa,abs(ledge+.016));
                  float line=max(abs(z)-.405,abs(sy)-.071);
                  vec3 rackInk=vec3(.174,.194,.197)*fill;
                  rackInk=mix(rackInk,vec3(.043,.066,.073)*fill,1.-smoothstep(-aa,aa,line));
                  rackInk+=vec3(.149,.248,.229)*rail;
                  rackInk+=(z<.09?vec3(.358,.698,.629):stripTint*.273)*spanGlow;
                  rackInk+=vec3(.129,.103,.08)*joint;
                  cabin=mix(cabin,rackInk,1.-smoothstep(-aa,aa,frame));
                  if(frame<0.)closest=t;
                }
`

// The ends have no driver's station. The rear face of the entry
// header instead carries a slender passenger entrance display and
// two ceiling mounts, seen through either windscreen or side lights.
export const sojiEntry=String.raw`
          if(soji&&aa<.058){
            float t=(.682-P.z)*inv.z;
            if(t>.0&&t<closest){
              vec2 s=P.xy+D.xy*t-vec2(0.,2.034);
              vec2 gap=abs(s)-vec2(.293,.062);
              float face=max(max(gap.x,gap.y),.7071*(gap.x+gap.y+.016));
              float bracket=max(abs(abs(s.x)-.218)-.014,abs(s.y-.141)-.093);
              float rim=min(bracket,face);
              if(rim<aa){
                float panel=max(abs(s.x)-.274,abs(s.y)-.046);
                float marks=abs(fract((s.x+.015)*21.)-.5)/21.;
                float bar=1.-smoothstep(.004,.009+aa,marks);
                float light=max(abs(s.x+.026)-.12,abs(s.y)-.019);
                float led=1.-smoothstep(.007,.018+aa,length(s-vec2(.234,0.)));
                vec3 metal=vec3(.216,.219,.208)*fill;
                vec3 tell=vec3(.041,.05,.056)*fill+vec3(.145,.464,.361)*led;
                tell+=stripTint*.52*bar*(1.-smoothstep(-aa,aa,light));
                vec3 board=mix(metal,tell,1.-smoothstep(-aa,aa,panel));
                cabin=mix(cabin,board,1.-smoothstep(-aa,aa,rim));
              }
            }
          }
`
