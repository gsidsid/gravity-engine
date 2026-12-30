import type { Works } from '../../port/kit'
import type { PortTheme } from '../../berths/reserve'

// The apron starts where the public walk meets the first bay. Store its
// station and climate on bare, opaque stock. No new vertex streams, and no
// interference with the measured facade faces or the indoor/weather bit.
// Family 99/100/101 have half-depths of 20/23/26 m respectively.
export function tagCourt(g:Works,first:number,v:number,theme:PortTheme) {
  const last=g.g.pos.length/3,previous=g.chartStock
  const station=-(384+(theme==='ice'?32:theme==='badlands'?64:0)+v)
  g.chartStock=(positions,faces)=>{
    previous?.(positions,faces)
    for(let i=first*4;i<last*4;i+=4){
      if(faces[i]>0||faces[i+1]!==0)continue
      const id=faces[i+2]
      if((id>=64&&id<=68)||id===72||id===74)faces[i+1]=station
    }
  }
}

// The street probes have no samples between the underside of a lintel
// and its return. Estimate the sky they lose from the actual overhang.
// Treatment is local to the two street-facing decks and leaves optics,
// retroreflectors, glass, pavement and all safety markings alone.
export const courtFinish=String.raw`
#ifndef MOTOR_TRACTION
if(fitted.y< -403.5 && fitted.y> -474.5){
  float survey=floor(.5-fitted.y)-384.;
  float climate=floor(survey/32.);
  float depth=survey-climate*32.-lumenP.z;
  float y=lumenP.y;
  float px=max(.00001,.5*(length(dpx)+length(dpy)));
  if(depth<17. && y<9.61 && px<1.2){
    bool winter=climate==1., desert=climate==2.;
    bool stone=stock==74, bare=stock==65||stock==66, seal=stock==67;
    float keep=(1.-smoothstep(11.7,17.,depth))*(1.-smoothstep(8.77,9.61,y))*
               (1.-smoothstep(.24,1.2,px));
    vec3 w=abs(n);
    bool planar=w.y>max(w.x,w.z);
    float face=1.-smoothstep(.53,.98,w.y);
    float head=smoothstep(3.66,4.17,y);
    float deck=max(0.,y-mix(.038,4.17,head));
    float gap=max(0.,mix(3.67,8.685,head)-y);
    float overhang=max(0.,depth-mix(.52,.404,head));
    float soffit=max(0.,-n.y);
    float entry=1.-smoothstep(.32,2.6+gap,overhang);
    float shadow=overhang*inversesqrt(overhang*overhang+.87+gap*gap);
    float socket=1.-smoothstep(.018,.28+.5*px,min(deck,gap));
    float stripe=1.-smoothstep(.012,.19+.33*px,abs(y-5.181));
    float ring=face*max(socket,stripe*(1.-smoothstep(.71,1.31,depth)));
    float sky=clamp(.43*shadow+.21*soffit+.23*ring,0.,.68);
    ao*=1.-keep*sky;
    // Dirt in the folded returns stays put when the street face is washed.
    // Keep the downpipes and wear in place across differently split LODs.
    vec2 p=planar?lumenP.xz:w.x>w.z?lumenP.zy:lumenP.xy;
    vec2 surveyUV=siteP.xz*vec2(.17,.23)+p*vec2(.79,.31);
    float field=lumenPick(surveyUV);
    float scale=1.-smoothstep(.041,.34,px);
    float close=1.-smoothstep(.008,.066,px);
    float streak=.5,fleck=.5;
    if(scale>0.){
      streak=mix(.5,lumenPick(p*vec2(6.14,.48)+field*.77),scale);
      if(close>0.)fleck=mix(.5,lumenPick(p*vec2(32.,46.)+field*1.7),close);
    }
    float grit=.53*(skin.height-.5)+.47*(fleck-.5);
    float splash=1.-smoothstep(.05,.56+.38*field+.19*streak+px,deck+.18*grit);
    float track=smoothstep(.41,.84,.33*field+.67*streak+grit*.42);
    float fall=track*(.34+.66*(1.-smoothstep(.04,1.93,gap)))*face;
    float film=clamp((.13+.57*field+.26*track+.61*grit)*
       (.59*splash+.36*max(0.,n.y)+.25*ring+.37*fall+.091),0.,1.);
    vec3 deposit=winter?vec3(.228,.262,.271):desert?vec3(.225,.106,.048):vec3(.083,.072,.049);
    float strength=keep*(winter?.5:desert?1.:.82);
    float dirt=film*strength;
    float exposureWeight=seal?.31:bare?.74:1.;
    albedo*=1.-keep*(.18*shadow+.096*soffit+.105*ring)
      +strength*exposureWeight*((streak-.5)*.217+(field-.5)*.262+grit*.38-.32*fall);
    albedo=mix(albedo,deposit,dirt*exposureWeight*(stone?.28:.19));
    albedo*=1.-dirt*exposureWeight*(winter?.19:desert?.42:.56);
    float etch=0.;
    if(close>0. && !seal){
      // Local breaks in the powder coat. Salt collects at the foot, while
      // steel abrasive wear follows the height of a bumper and the jambs.
      float jamb=min(abs(lumenP.x+10.3),abs(abs(lumenP.x+.05)-3.428));
      float scuff=face*(1.-smoothstep(.15,.56,jamb))*
                  (1.-smoothstep(.07,.31,abs(deck-.584)))*entry;
      float scratch=lumenPick(p*vec2(3.8,83.)+field);
      float chip=grit+.16*track+.21*splash+.31*ring+scuff*(.19+.46*scratch);
      // Keep the breach concentrated at tyre height. Headboards can have
      // streaks from above, but never a grazed line across the lettering.
      etch=close*strength*(1.-smoothstep(.93,1.58,y))*smoothstep(.53,.724,chip);
      if(!stone&&!bare){
        albedo=mix(albedo,mix(vec3(.071,.052,.035),vec3(.29,.284,.254),scratch),etch*.74);
        metal=mix(metal,.73,etch);
      }else albedo*=1.-etch*(stone?.48:.35);
      vec3 tangent=planar?vec3(0.,0.,1.):vec3(0.,1.,0.);
      bump+=tangent*((scratch-.5)*(.034+.076*scuff)+.083*grit)*close*strength;
    }
    rough=clamp(rough+keep*(seal?.023:stone?.061:bare?.045:.065)
          +dirt*(bare?.36:.21)+strength*(.18*grit+.101*fall-.105*etch),.088,.983);
    metal*=1.-.46*dirt;
  }
}
#endif
`
