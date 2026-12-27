import { lighting, air } from './atmosphere.ts'
import { curve } from './curve.ts'
import { footing } from './footing.ts'

/** Needs `world` from `lighting`. Plants bend down with far ground. */
export const planting = curve + footing + `uniform vec4 bounds;
uniform float nested;
vec2 cellOffset(vec2 p){
  vec2 v=abs(p);
  // Integrate the number of intervals from the contact lattice centre.
  vec2 offset=min(v,12.)*4.+clamp(v-12.,0.,16.)*2.+clamp(v-28.,0.,20.)+
              clamp(v-48.,0.,32.)*.5+max(v-80.,0.)*.25;
  return vec2(128.)+sign(p)*offset;
}
uniform highp sampler2D heightfield;
// Height is looked up in chart coordinates, curvature in world coordinates.
// A lawn plot already includes its own translation in the chart point.
vec3 rooted(vec3 p,vec3 at){
#ifdef WEBGL2
  // Match the CPU's two triangles exactly when a dense patch is installed.
  if(p.x>bounds.x&&p.z>bounds.y&&p.x<bounds.z&&p.z<bounds.w){
    vec2 uv=(p.xz-bounds.xy)/(bounds.zw-bounds.xy)*vec2(textureSize(heightfield,0)-1);
    if(nested>.5)uv=cellOffset(p.xz-(bounds.xy+bounds.zw)*.5);
    ivec2 a=min(textureSize(heightfield,0)-2,ivec2(floor(uv)));
    vec2 f=uv-vec2(a);
    p.y=onTriangle(heightfield,a,f);
  }else p.y=drawnGround(p.xz,p.y);
  p.y-=fall(at);
#endif
  return p;
}
vec3 landPoint(vec3 p){
  return rooted(p,(world*vec4(p,1.)).xyz);
}
`

export const woodland = `
vec3 leafTint(float kind,float seed){
  float tint=fract(seed*15.33);
  vec3 spruce=mix(vec3(.096,.142,.118),vec3(.206,.247,.151),tint);
  vec3 larch=mix(vec3(.197,.207,.119),vec3(.377,.311,.171),tint);
  vec3 birch=mix(vec3(.152,.227,.118),vec3(.303,.294,.164),tint);
  vec3 scrub=mix(vec3(.12,.18,.08),vec3(.29,.3,.13),tint);
  // What stands in dry country is felted grey, or last year's straw.
  if(abs(kind-6.)<.5)scrub=mix(vec3(.25,.26,.19),vec3(.46,.39,.25),tint);
  vec3 leaves=kind<1.5?spruce:kind<2.5?larch:kind<3.5?birch:scrub;
#ifdef BADLANDS
  leaves=mix(leaves,vec3(.456,.237,.119),.54*tint);
#elif defined(MEADOW)
  leaves*=vec3(1.07,1.119,.96);
#elif defined(MARSH)
  leaves*=vec3(.92,1.061,.96);
#endif
  return leaves;
}
vec3 barkTint(float species){
 return abs(species-3.)<.49?vec3(.417,.404,.369):vec3(.257,.206,.163);
}
`
/** Clumps of the undergrowth have no height from this far. */
export const clumpReach = 175
export const vertexSource =
  lighting +
  planting +
  woodland +
  `
attribute vec3 position;
uniform sampler2D relief,cover;
uniform vec3 extent;
attribute vec4 origin,detail;
varying vec3 clump;
varying float across;
varying vec3 coordinates;
varying vec3 hue;
varying vec3 light,wood;
uniform float layer;
uniform vec2 direction;
void main(){
  float seed=detail.z, kind=detail.w;
  bool bankGrass=kind>7.5;
  clump=vec3(position.xy,bankGrass?seed+.1:kind<3.5&&origin.w>=4.5?-1.:0.);
  // How dry it stands comes as a fraction of its kind.
  float straw=bankGrass||kind>4.5&&kind<7.5?sat(2.5*fract(kind)*(.7+.6*fract(seed*41.7))):0.;
  if(bankGrass)kind=kind>8.5?7.:5.;
  else if(kind<7.5)kind=floor(kind+.5);
  float height=origin.w;
  vec3 p=landPoint(origin.xyz);
  vec3 eye=cameraPosition-(world*vec4(p,1.)).xyz;
  float range=length(eye);
  vec3 v=eye/max(.01,range);
  float rotation=6.28318*seed;
  {
    // The distant crown resolves into a set of crossed, independently lit
    // boughs near the observer. The central silhouette remains at every LOD.
    float vertical=position.y;
    float face=position.z;
    float variety=fract(seed*53.37);
    float spread=position.x;
    float breadth=kind<2.5?.647:kind<3.5?.784:1.63;
    float width=breadth*(.665+.691*fract(72.347*seed));

#ifdef WOODLAND
    if(bankGrass){
      width=(2.81+1.61*fract(seed*7.37));
      // They take over from the single blades, tall ones first.
      height*=smoothstep(5.,mix(28.,15.,sat(2.*height)),range+3.*seed);
    }else if(layer>1.5){
      height*=smoothstep(8.,29.,range)*(1.27+.43*seed);
      width*=1.292;
    }
#else
    if(layer>1.5)height*=smoothstep(19.,47.,range);
#endif

    vec2 horizontal=v.xz/max(.00001,length(v.xz));
    vec2 right=vec2(horizontal.y,-horizontal.x);
    float above=smoothstep(.5,.99,v.y);
    vec2 axis=right;
    if(layer>.5){
      float angle=rotation+face*1.0472;
      axis=vec2(cos(angle),sin(angle));
      height*=1.-smoothstep(layer>1.5?104.:276.,layer>1.5?${clumpReach.toFixed(1)}:429.,range);
#ifdef WOODLAND
      if(layer<1.5&&kind<3.5){
        // Neighboring planes sample different leaders of the same species.
        variety=fract(variety+face*.319);
        width*=.817+.349*fract(4.938*seed+face*.441);
        height*=.91+.107*fract(7.116*seed+face*.716);
      }
      if(bankGrass){
        // Different root elevations at the two ends follow the exact
        // contact surface on sloping ground, even when looking straight down.
        vec2 foot=p.xz+axis*(spread*width*height);
        p.y=landPoint(vec3(foot.x,p.y,foot.y)).y;
        // Short tufts spread to cover the ground, tall stems stand up.
        p.xz+=height*vertical*mix(.86+.544*seed,.18+.25*seed,smoothstep(.2,.55,origin.w))*vec2(-axis.y,axis.x);
      }else if(layer>1.5)p.xz-=horizontal*above*width*height*vertical*.59;
#endif
    } else {
      // Pitch the distant crown slightly when seen from directly above.
      p.xz-=horizontal*above*width*height*(vertical-.579)*.83;
      // Beyond this the ground itself carries the wood, see genesis/forest.ts.
      height*=1.-smoothstep(2900.,3860.,range);
    }
    float strength=clamp(prevailing.w*.082,.0,1.9);
#ifdef WOODLAND
    float wave=sin(gustPhase(p.xz,prevailing.xy)+seed*.32);
#else
    float wave=sin(.031*p.x+.023*p.z-prevailing.z*1.64+seed*.69);
#endif
    float gust=sin(2.11*prevailing.z+.09*p.z+3.*seed);
    vec2 bend=(.23+.44*wave+.156*gust)*strength*vertical*vertical*direction*.039;
    if(kind>3.5)bend*=4.;
    vec2 lean=.094*vec2(seed-.5,fract(seed*23.21)-.5);
    p.xz+=height*(axis*spread*width+bend+vertical*lean);
    p.y+=height*(vertical-.027);
    hue=leafTint(kind,seed);
    across=width;
    if(bankGrass){
      float warm=texture2D(relief,origin.xz*.009).g;
      // The colours of the turf around it, see ground.ts.
      hue=mix(vec3(.15,.205,.088),vec3(.36,.35,.17),sat(1.1*warm+.35*fract(23.217*seed)-.36));
      hue=mix(hue,mix(vec3(.42,.36,.23),vec3(.58,.51,.35),fract(23.217*seed)),straw);
    }else if(straw>0.)hue=mix(hue,mix(vec3(.42,.32,.18),vec3(.62,.49,.29),fract(23.217*seed)),straw);
    wood=barkTint(kind);
    float edge=dot(sun.xz,axis)*position.x+.117*dot(v,sun);
    float rim=pow(sat(-dot(v,sun)),4.);
    light=vec3(.5+edge,vertical,rim);
    coordinates=vec3((vec2(position.x+.5,position.y)+vec2(kind,floor(4.*variety)))*vec2(.125,.25),range);
  }
  illuminate(p,detail.xy);
#ifdef WOODLAND
  if(layer>1.5 || kind>3.5){
    vec2 shade=crownShade(p.xz,texture2D(cover,(p.xz-extent.xy)/extent.z+.5).rg);
    illumination.r*=1.-.86*dapple(p,sun,sat(shade.r+.37*shade.g));
    illumination.g*=1.-.42*shade.g;
  }
#endif
  gl_Position=worldViewProjection*vec4(p,1.);
}
`
export const fragmentSource =
  air +
  `
uniform sampler2D atlas,relief;
uniform float layer;
varying vec3 coordinates,hue,light,wood;
varying vec3 clump;
varying float across;
// Blades side by side on a card, as light and share of the pixel. x and foot,
// the width of a pixel, count in heights of the card, y runs from 0 to 1.
vec2 stalks(float x,float y,float foot,float own){
  const float pitch=.052;
  float lit=0.,hold=0.;
  for(int i=0;i<4;i++){
    float k=float(i),lean=(fract(own*7.3+k*.37)-.5)*.4;
    float q=(x-lean*pow(y,1.6))/pitch+k*.27+own*19.,cell=floor(q);
    vec2 dice=fract(vec2(.7548,.5698)*(cell+31.*k)+own*vec2(3.7,9.1)+.13*sin(cell*vec2(12.9,7.7)));
    // Ragged at the top and lower at both ends.
    float top=(.42+.58*dice.x)*(1.-smoothstep(.62,1.,2.*abs(x/max(.1,across))));
    float t=y/max(.02,top);
    float wide=.0085*sqrt(sat(1.-t))+(dice.y<.3?.0075*smoothstep(.74,.82,t)*(1.-smoothstep(.93,1.,t)):0.);
    float off=abs(fract(q)-.35-.3*dice.y)*pitch;
    float here=t<1.?sat((wide-off)/foot+.5):0.;
    lit=mix(lit,(.42+.42*dice.y)*(.8+.3*t),here*step(hold,.99)*(1.-hold));
    hold=max(hold,here);
  }
  // Far off a pixel holds many blades, and shows the share that they cover.
  // Tufts still show there, by their height and their light.
  float q=x/.17+own*41.,c=floor(q);
  vec2 dice=fract(vec2(.7548,.5698)*vec2(c)+vec2(3.7,9.1)*own+.13*sin(c*vec2(12.9,7.7)));
  vec2 next=fract(vec2(.7548,.5698)*vec2(c+1.)+vec2(3.7,9.1)*own+.13*sin((c+1.)*vec2(12.9,7.7)));
  dice=mix(dice,next,smoothstep(.25,.75,q-c));
  float mean=sat(1.25*(1.-smoothstep(.3,.95,y/((.55+.5*dice.x)*(1.-.8*smoothstep(.5,1.,2.*abs(x/max(.1,across))))+.01))));
  float even=smoothstep(.25,.9,foot/pitch);
  return vec2(mix(lit/max(.01,hold),(.4+.44*dice.y)*(.75+.45*y),even),mix(hold,mean,even));
}
void main(){
  vec3 color;
  {
    vec4 branch=texture2D(atlas,coordinates.xy);
    float foot=max(1e-4,fwidth(clump.x*across));
    if(clump.z>.0){
      vec2 grass=stalks(clump.x*across,clump.y,foot,clump.z);
      branch=vec4(grass.x,1.,.5,1.)*max(grass.y,.001);branch.a=grass.y;
    }
    float threshold=mix(.492,.143,smoothstep(120.,1690.,coordinates.z));
    if(layer<1.5)threshold=mix(1.28,threshold,smoothstep(24.,41.,coordinates.z));
#ifdef WOODLAND
    // At a few pixels across, the grass mask stores area coverage in
    // its mipmaps. A leaf-scale threshold erased entire banks of blades.
    if(layer>1.5)threshold=mix(.357,.142,smoothstep(26.,119.,coordinates.z));
#endif
    if(clump.z<-.5){
      // The physical trunk carries the lower silhouette on approach.
      float nearLimb=(1.-smoothstep(99.,149.,coordinates.z))*smoothstep(29.,42.,coordinates.z);
      threshold+=nearLimb*(.07+.46*(1.-smoothstep(.035,.119,light.y)));
    }
    if(clump.z>.0){
      threshold=mix(.5,.08+.84*fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))),smoothstep(.25,.9,foot/.052));
    }
#ifdef WOODLAND
    // Measure the pixel before the alpha test. A distant tussock covering
    // one pixel mostly shows its pale upper tips and the soil behind them.
    float footprint=max(fwidth(clump.x),fwidth(clump.y));
#endif
    if(branch.a<threshold)discard;
    // Coverage is premultiplied by alpha in the mip chain.
    vec3 detail=branch.rgb/branch.a;
    float sky=sat(light.y)*.59+.41;
    float cap=sat(light.x+.24*(detail.b-.5));
    float lambert=pow(cap,1.36)*(.41+.87*light.y);
    float transmissionLight=light.z*(.1+.53*max(.0,2.*abs(light.x-.5)))*detail.g;
    float leaf=detail.g;
    vec3 lit=illumination.g*vec3(.503,.558,.643)*sky;
    lit+=beamTint()*illumination.r*(.843*lambert+.547*transmissionLight);
    vec3 albedo=mix(wood,hue,leaf);
#ifdef WOODLAND
    // Light returned by the understory softens the canopy transition.
    lit+=vec3(.126,.141,.091)*illumination.g*(1.-.47*illumination.r);
    if(layer<1.5){
      float silhouette=sat(detail.b+.35*(detail.r-.51));
      float rim=pow(sat(light.y+.23*silhouette),2.);
      float fleck=smoothstep(.31,.9,detail.r+.156*(detail.b-.5));
      lit+=illumination.g*vec3(.146,.167,.163)*(.46+.77*rim);
      lit+=beamTint()*illumination.r*(.081+.47*fleck+.24*rim)*sat(light.x+.21);
      albedo*=.912+.141*silhouette+.062*rim;
    }
    if(layer>1.5){
      // Clumps have the colour of the turf that they stand in.
      if(clump.z<=.0)albedo=mix(albedo,vec3(.18,.225,.09),.42);
      lit=lit*.86+illumination.g*vec3(.161,.168,.106);
    }
#endif
    if(clump.z>.0){
       lit=lit*.598+illumination.g*vec3(.317,.349,.256)+illumination.r*vec3(.249,.208,.107);
    }
    lit*=1.-.24*illumination.b*(1.-light.y);
    color=albedo*lit*(.581+.789*detail.r);
    color=mix(color,vec3(dot(color,vec3(.27,.56,.17))),.093);
#ifdef WOODLAND
    if(layer>1.5){
      float small=smoothstep(51.,174.,coordinates.z);
      float tips=smoothstep(.117,.743,footprint);
      vec3 turf=vec3(.2,.235,.105);
#ifdef MEADOW
      turf*=vec3(1.081,1.151,.953);
#endif
      vec3 top=turf*(illumination.g*vec3(.798,.861,.817)+
                     beamTint()*illumination.r*(.166+max(.0,sun.y)));
      color=mix(color,top,.794*max(small,tips));
    }
#endif
    color*=1.-.18*climateAir.y;
  }
  gl_FragColor=vec4(haze(color),1.);
}
`
