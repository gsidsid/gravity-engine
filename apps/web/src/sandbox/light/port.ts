import { apron } from './apron'
import { heatedFloorKind, surfaceOutputs, response } from './glsl'
import { layers, metresPerTile, slopeRange } from './substance'

// Pavement and apron markings are painted over physical aggregate.
// Buildings publish their own measurements directly from WGSL.
const list = (values: readonly number[]) => values.map((v) => v.toFixed(3)).join(',')
export const portDefinitions =
  surfaceOutputs +
  response +
  apron +
  String.raw`
precision highp sampler2DArray;
uniform sampler2DArray grainMap,finishMap;
#if defined(PORT_FACE) && defined(DIFFUSE)
varying vec4 fitted;
#endif
const float tileMetres[8]=float[8](${list(metresPerTile)});
const float slopeRange[8]=float[8](${list(slopeRange)});
struct Skin{vec3 tint;float height;vec3 bump;float rough;float metal;};
float lumenHash(vec2 p){vec3 a=fract(p.xyx*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
// Two reads of the tile at places picked by a slow noise, blended where the
// pick changes, so that no patch ever comes back in rows (after I. Quilez).
float lumenPick(vec2 p){
  vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(lumenHash(i),lumenHash(i+vec2(1,0)),f.x),mix(lumenHash(i+vec2(0,1)),lumenHash(i+vec2(1,1)),f.x),f.y);
}
void lumenTap(int layer,vec2 uv,vec2 dx,vec2 dy,out vec4 a,out vec4 b){
  float k=lumenPick(uv*.17)*6.,i=floor(k),f=k-i;
  vec2 o1=sin(vec2(3.,7.)*i+vec2(1.3,4.1))*3.7,o2=sin(vec2(3.,7.)*(i+1.)+vec2(1.3,4.1))*3.7;
  // Share of the tile under a pixel, along the narrow side of its footprint.
  float x2=dot(dx,dx),y2=dot(dy,dy),far=smoothstep(.015,.03,sqrt(min(x2,y2)));
  if(far<1.){
    vec4 a1=textureGrad(grainMap,vec3(uv+o1,float(layer)),dx,dy),a2=textureGrad(grainMap,vec3(uv+o2,float(layer)),dx,dy);
    float t=smoothstep(.2,.8,f-.25*(a1.a-a2.a))*(1.-far);
    a=mix(a1,a2,t);
    b=mix(textureGrad(finishMap,vec3(uv+o1,float(layer)),dx,dy),textureGrad(finishMap,vec3(uv+o2,float(layer)),dx,dy),t);
  }else{
    // A few dozen pixels per tile: one plain read shows the same.
    float lod=.25*log2(max(1e-12,x2*y2))+log2(float(textureSize(grainMap,0).x));
    a=textureLod(grainMap,vec3(uv+o1,float(layer)),lod);
    b=textureLod(finishMap,vec3(uv+o1,float(layer)),lod);
  }
  // Weathering wider than the tile.
  float wide=lumenPick(uv*.21+7.)*.6+lumenPick(uv*.067+3.)*.4;
  a.rgb*=.86+.28*wide;
}
Skin lumenSkin(int layer,vec3 p,vec3 n,vec3 dpx,vec3 dpy,float scale){
  float k=1./(tileMetres[layer]*scale);
  p*=k;dpx*=k;dpy*=k;
  vec3 w=abs(n);
  int major=w.x>w.y&&w.x>w.z?0:w.y>w.z?1:2;
  vec2 uv=major==0?p.zy:major==1?p.xz:p.xy;
  vec2 dx=major==0?dpx.zy:major==1?dpx.xz:dpx.xy,dy=major==0?dpy.zy:major==1?dpy.xz:dpy.xy;
  vec4 a,b;lumenTap(layer,uv,dx,dy,a,b);
  Skin s;s.tint=a.rgb*2.;s.height=a.a;s.rough=b.b;s.metal=b.a;
  vec2 t=(b.rg*2.-1.)*slopeRange[layer];
  // Slopes back to object axes.
  s.bump=major==0?vec3(0.,t.y,t.x):major==1?vec3(t.x,0.,t.y):vec3(t.xy,0.);
  return s;
}
`
const L = layers
// The same gravel as the ground beyond the pavement (land/palette.ts).
const gravelled = String.raw`
      #if PORT_STYLE==0
      if(siteMargin>0.){
        vec3 grit=pow(vec3(.27,.258,.238)*1.36*(.72+.34*siteNoise(at*.09)+.24*siteBand(at*1.7,1.7*px)),vec3(2.2));
        albedo=mix(albedo,mix(vec3(dot(grit,vec3(.25,.6,.15)))*vec3(1.06,1.,.82),grit,.76),siteMargin);
        rough=mix(rough,.95,siteMargin);ao=mix(ao,1.,siteMargin);
      }
      #endif`
export const portSurface = (kind: 'deck' | 'street') => String.raw`
{
  vec3 N=normalize(vNormalW);
  if(dot(N,viewDirectionW)<0.)N=-N;
  vec3 glow=vec3(0.);
  float rough=.6,metal=0.,sunlit=1.,ao=1.,kindOut=1.;
  bool deiced=false;
  #if defined(PORT_FACE) && defined(DIFFUSE)
    deiced=fitted.x<-.5;
  #endif
  vec3 albedo=pow(max(baseColor.rgb,vec3(0.)),vec3(2.2)),bump=vec3(0.);
  int layer=${L.concrete};
  #ifdef DIFFUSE
    {
      // The authored paint, markings and stains are the albedo.
      albedo=pow(clamp(color.rgb,0.,1.),vec3(2.2));
      vec2 xz=siteP.xz;
      layer=${kind === 'deck' ? L.concrete : L.asphalt};
      ${
        kind === 'deck'
          ? String.raw`
      // Cast slabs with sealed joints, each poured in its own shade.
      vec2 slab=xz/vec2(12.,8.);slab.x+=.5*mod(floor(slab.y),2.);vec2 g=fract(slab),e=min(g,1.-g)*vec2(12.,8.);
      float px=length(fwidth(xz));
      // Across a joint only the pixel's reach in that direction counts, or a
      // low view would smear two centimetres into thirty.
      vec2 wide=max(vec2(1e-4),abs(dFdx(xz))+abs(dFdy(xz)));
      vec2 cut=clamp((.013-e)/wide+.5,0.,1.)*min(vec2(1.),.026/wide);
      float joint=max(cut.x,cut.y);
      float shade=lumenHash(floor(slab));
      float keep=1.-smoothstep(.3,1.6,px);
      albedo*=1.+(shade-.5)*.055*keep;
      albedo*=1.-.48*joint*keep;ao=1.-.32*joint*keep;`
          : ''
      }
    }
  #endif
  {
    Skin skin=lumenSkin(layer,siteP,vec3(0.,1.,0.),dFdx(siteP),dFdy(siteP),1.);
    albedo*=skin.tint;
    metal=.6*skin.metal*step(float(layer),1.5);
    rough=clamp(skin.rough,.08,1.);
    bump+=skin.bump*(1.-smoothstep(.02,.4,length(dFdx(siteP))+length(dFdy(siteP))));
    ao*=.72+.28*smoothstep(.1,.6,skin.height);
    if(siteN.y>.7){
      vec2 at=siteP.xz,far=abs(at);
      float px=max(1e-4,.5*(length(dFdx(at))+length(dFdy(at))));
      Worn aged=Worn(albedo,rough,ao,vec2(0.));
      // Stands and yards are busy, the strip in the middle is only crossed.
      float busy=mix(.35,1.,smoothstep(40.,56.,far.x));
      ${kind === 'deck' ? 'apronWeather(aged,at,busy,.5,px);' : 'apronWeather(aged,at,busy,1.,px);'}
      #if PORT_STYLE==0
      ${kind === 'deck' ? 'if(far.x<39.&&far.y>60.)apronRubber(aged,at,px);' : ''}
      #endif
      apronAge(aged,at,busy,px);
      #if PORT_STYLE==0
      ${kind === 'deck' ? 'if(far.x<60.&&far.y<60.&&siteP.y<3.)apronScorch(aged,at,px);' : ''}
      #endif
      albedo=aged.albedo;rough=clamp(aged.rough,.2,.96);ao=aged.ao;
      bump+=vec3(aged.slope.x,0.,aged.slope.y);
      ${gravelled}
    }
  }
  vec3 wn=N;
  #ifdef DIFFUSE
  if(dot(bump,bump)>1e-7){
    vec3 a1=dFdx(vPositionW),a2=dFdy(vPositionW);
    // World gradient whose derivatives match the object-space ones.
    vec3 r1=cross(a2,wn),r2=cross(wn,a1);
    float det=dot(a1,r1);
    vec3 dp1=dFdx(siteP),dp2=dFdy(siteP);
    vec3 grad=(r1*dot(bump,dp1)+r2*dot(bump,dp2))/(abs(det)<1e-12?1e-12:det);
    float reach=length(grad);
    grad*=min(1.,1.2/max(1e-5,reach));
    N=normalize(wn+grad);
  }
  #endif
  // Widen the gloss by the bend of the normal across a pixel.
  vec3 nx=dFdx(N),ny=dFdy(N);
  float spread=min(.18,.25*(dot(nx,nx)+dot(ny,ny)));
  rough=sqrt(sqrt(clamp(pow(rough,4.)+(kindOut<1.5?spread:0.),0.,1.)));
  glow+=albedo*lumenLamps;
  gl_FragColor=vec4(pack(glow),0.);
  // Even worn black paint returns a few percent. Keep its hue.
  if(kindOut<1.5)albedo+=(1.-metal)*max(0.,.025-dot(albedo,vec3(.3,.6,.1)))*mix(vec3(1.),albedo/max(.002,dot(albedo,vec3(.3,.6,.1))),.5);
  // Keep the ordinary opaque finish through shading. Only weather needs
  // the distinction between an exposed apron and an actively heated lift.
  if(deiced&&kindOut==1.)kindOut=${heatedFloorKind}.;
  lumenSurface(N,albedo,rough,metal,sunlit,ao,kindOut,0.);
}`
