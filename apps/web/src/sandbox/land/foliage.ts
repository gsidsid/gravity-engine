import { lighting, air } from './atmosphere.ts'

export const planting = `uniform vec4 bounds;
uniform float nested;
vec2 cellOffset(vec2 p){
  vec2 v=abs(p);
  // Integrate the number of intervals from the contact lattice centre.
  vec2 offset=min(v,12.)*4.+clamp(v-12.,0.,16.)*2.+clamp(v-28.,0.,20.)+
              clamp(v-48.,0.,32.)*.5+max(v-80.,0.)*.25;
  return vec2(128.)+sign(p)*offset;
}
uniform highp sampler2D heightfield;
vec3 landPoint(vec3 p){
#ifdef WEBGL2
  // Match the CPU's two triangles exactly when a dense patch is installed.
  if(p.x>bounds.x&&p.z>bounds.y&&p.x<bounds.z&&p.z<bounds.w){
    vec2 uv=(p.xz-bounds.xy)/(bounds.zw-bounds.xy)*vec2(textureSize(heightfield,0)-1);
    if(nested>.5)uv=cellOffset(p.xz-(bounds.xy+bounds.zw)*.5);
    ivec2 a=min(textureSize(heightfield,0)-2,ivec2(floor(uv)));
    vec2 f=uv-vec2(a);
    float east=texelFetch(heightfield,a+ivec2(1,0),0).r;
    float south=texelFetch(heightfield,a+ivec2(0,1),0).r;
    if(f.x+f.y<=1.)p.y=texelFetch(heightfield,a,0).r*(1.-f.x-f.y)+east*f.x+south*f.y;
    else p.y=texelFetch(heightfield,a+ivec2(1,1),0).r*(f.x+f.y-1.)+east*(1.-f.y)+south*(1.-f.x);
  }
#endif
  return p;
}
`

export const woodland = `
vec3 leafTint(float kind,float seed){
  float tint=fract(seed*15.33);
  vec3 spruce=mix(vec3(.096,.142,.118),vec3(.206,.247,.151),tint);
  vec3 larch=mix(vec3(.197,.207,.119),vec3(.377,.311,.171),tint);
  vec3 birch=mix(vec3(.152,.227,.118),vec3(.303,.294,.164),tint);
  vec3 scrub=mix(vec3(.161,.216,.102),vec3(.374,.352,.143),tint);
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
export const vertexSource =
  lighting +
  planting +
  woodland +
  `
attribute vec3 position;
uniform sampler2D relief,cover;
uniform float extent;
attribute vec4 origin,detail;
varying vec3 clump;
varying vec3 coordinates;
varying vec3 hue;
varying vec3 light,wood;
uniform float layer;
uniform vec2 direction;
void main(){
  float seed=detail.z, kind=detail.w;
  bool bankGrass=kind>7.5;
  clump=vec3(position.xy,bankGrass?seed+.1:kind<3.5&&origin.w>=4.5?-1.:0.);
  if(bankGrass)kind=kind>8.5?7.:5.;
  float height=origin.w;
  vec3 p=landPoint(origin.xyz);
  vec3 eye=cameraPosition-(world*vec4(p,1.)).xyz;
  float range=length(eye);
  vec3 v=eye/max(.01,range);
  float rotation=6.28318*seed;
  if(layer<-.5) {
    // A rounded fracture envelope with irregular strata, eroded edges,
    // flat joints, and independent principal dimensions for each stone.
    vec3 q=position;
    float a=fract(seed*47.238);
    vec3 f=vec3(1.32-.59*a,.54+.63*fract(seed*82.793),.63+.53*seed);
    if(kind< -2.5)f*=vec3(1.62,.89,.927);
    vec2 r=vec2(cos(rotation),sin(rotation));
    mat2 turn=mat2(r.x,r.y,-r.y,r.x);
    vec3 box=q*q;
    float corner=inversesqrt(sqrt(dot(box,box)));
    vec3 stone=q*mix(1.,corner,kind< -2.5?.836:.375+.467*a);
    vec2 place=q.xz+q.y*vec2(.394,.782)+vec2(3.88,9.83)*seed;
#ifdef WEBGL2
    vec4 ridges=textureLod(relief,place*.29,1.);
    vec4 wear=textureLod(relief,place*.89+seed,1.);
#else
    vec4 ridges=texture2D(relief,place*.29);
    vec4 wear=texture2D(relief,place*.89+seed);
#endif
    float cut=dot(stone,normalize(vec3(.63,-.77,a-.39)));
    stone*=.924+.214*ridges.g+.091*(wear.r-.49)-.39*max(.0,cut-.81);
    stone.y*=1.-.21*stone.x;
    stone.x+=stone.y*(a-.5)*.44;
    stone.z+=.11*stone.x*stone.y;
    stone*=f;
    stone.xz=turn*stone.xz;
    vec3 norm=(mix(q,q*q*q,.51)+.105*(ridges.rgb-.5))/f;
    norm.xz=turn*norm.xz;
    float fade=abs(kind+2.)<.1?1.-smoothstep(33.,62.,range):1.-smoothstep(1750.,3440.,range);
    p+=height*fade*(stone-vec3(0.,.224,0.));
    coordinates=p;
    hue=vec3(.717+.378*seed,.61+.41*a,seed);
    light=norm;
  }else {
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
      height*=smoothstep(12.,32.,range);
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
      height*=1.-smoothstep(layer>1.5?104.:276.,layer>1.5?175.:429.,range);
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
        p.xz+=height*vertical*(.86+.544*seed)*vec2(-axis.y,axis.x);
      }else if(layer>1.5)p.xz-=horizontal*above*width*height*vertical*.59;
#endif
    } else {
      // Pitch the distant crown slightly when seen from directly above.
      p.xz-=horizontal*above*width*height*(vertical-.579)*.83;
      height*=1.-smoothstep(4180.,5560.,range);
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
    if(bankGrass){
      float warm=texture2D(relief,origin.xz*.009).g;
      hue=mix(vec3(.097,.169,.081),vec3(.439,.376,.158),sat(1.27*warm+.41*fract(23.217*seed)-.34));
#ifdef MEADOW
      hue=mix(hue,vec3(.711,.529,.23),.73*smoothstep(.531,.741,warm));
#endif
    }
    wood=barkTint(kind);
    float edge=dot(sun.xz,axis)*position.x+.117*dot(v,sun);
    float rim=pow(sat(-dot(v,sun)),4.);
    light=vec3(.5+edge,vertical,rim);
    coordinates=vec3((vec2(position.x+.5,position.y)+vec2(kind,floor(4.*variety)))*vec2(.125,.25),range);
  }
  illuminate(p,detail.xy);
#ifdef WOODLAND
  if(layer<0. || layer>1.5 || kind>3.5){
    vec2 shade=crownShade(p.xz,texture2D(cover,p.xz/extent+.5).rg);
    illumination.r*=1.-.86*sat(shade.r+.37*shade.g);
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
void main(){
  vec3 color;
  if(layer<-.5){
    vec3 dx=dFdx(coordinates),dy=dFdy(coordinates);
    vec3 facet=normalize(cross(dx,dy));
    vec3 radial=normalize(light);
    vec3 n=normalize(mix(radial,facet*sign(dot(facet,radial)),.24));
    vec2 p=vec2(coordinates.x+.87*coordinates.y,coordinates.z+.36*coordinates.y)+hue.yz*17.31;
    vec4 slab=texture2D(relief,p*.23);
    vec4 grit=texture2D(relief,p*1.36);
    vec4 quartz=texture2D(relief,p*3.1);
    float r=.329*slab.g+.278*slab.r+.232*grit.r+.161*grit.b;
    float seam=smoothstep(.5,.88,slab.g+.31*grit.r-.076);
    float surface=.067*slab.r+.037*slab.g+.012*grit.r+.003*quartz.b+.024*seam;
    vec3 a=cross(dy,n),b=cross(n,dx);
    float det=dot(dx,a);
    vec3 perturb=normalize(max(.0000001,abs(det))*n-sign(det)*(a*dFdx(surface)+b*dFdy(surface)));
    n=normalize(mix(n,perturb,.65));
    vec3 stone=mix(vec3(.176,.155,.131),vec3(.398,.374,.342),r);
    float bed=texture2D(relief,vec2(p.x*.016,coordinates.y*.14+.037*p.y)+.031*grit.gb).r;
    stone*=.826+.132*seam+.111*grit.r+.226*(quartz.b-.49)+.184*bed;
    stone+=vec3(.061,.057,.054)*smoothstep(.711,.916,quartz.g+.152*grit.g);
#ifdef DESERT
    stone*=vec3(1.22,.851,.637);
#elif defined(GLACIAL)
    stone*=vec3(.692,.871,1.07);
    stone=mix(stone,vec3(.695,.813,.896),smoothstep(.07,.79,n.y+.28*(r-.47)));
#endif
    vec3 ambient=vec3(.41,.464,.536)*illumination.g*(.49+.51*max(0.,radial.y));
    vec3 direct=beamTint()*illumination.r*max(.0,dot(n,sun));
    color=stone*(.361+.743*hue.x)*(ambient+direct);
    color*=1.-.16*climateAir.y;
  }else{
    vec4 branch=texture2D(atlas,coordinates.xy);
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
      vec2 at=clump.xy-vec2(0.,.34);
      float margin=dot(at*vec2(4.21,2.43),at);
      vec2 uv=vec2(at.x*.146,at.y*.063)+clump.z*13.717;
      vec3 grain=texture2D(relief,uv,-1.).rgb;
      float gap=dot(grain,vec3(.42,.21,.37));
      float fray=smoothstep(.17,.963,margin+.73*(gap-.5));
      threshold=mix(.494,.431,smoothstep(39.,163.,coordinates.z))+.441*fray+1.392*(gap-.47);
      threshold=max(.105,threshold);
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
      albedo=mix(albedo,vec3(.328,.341,.122),.42);
      lit=lit*.86+illumination.g*vec3(.161,.168,.106);
    }
#endif
    if(clump.z>.0){
       albedo=mix(albedo,vec3(.273,.293,.147),.49);
       lit=lit*.598+illumination.g*vec3(.317,.349,.256)+illumination.r*vec3(.249,.208,.107);
    }
    lit*=1.-.24*illumination.b*(1.-light.y);
    color=albedo*lit*(.581+.789*detail.r);
    color=mix(color,vec3(dot(color,vec3(.27,.56,.17))),.093);
#ifdef WOODLAND
    if(layer>1.5){
      float small=smoothstep(51.,174.,coordinates.z);
      float tips=smoothstep(.117,.743,footprint);
      vec3 turf=vec3(.268,.279,.126);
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
