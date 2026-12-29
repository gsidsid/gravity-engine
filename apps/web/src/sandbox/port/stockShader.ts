// The machine shop's material number is packed alongside its roughness by
// Works. Colours on those faces are pigments, never a choice of substrate.
// Keep the physically shaded path consistent with the forward port finish.
import { layers as L } from '../light/substance'
import { botanicalSubstrate, botanicalFinish } from '../citykit/arboretum/finish.ts'
import { streetWear } from '../urban/pavement/wear'
import { zincFinish } from '../citykit/roadlights/zincFinish'

export const stockDefinitions = String.raw`
#if defined(PORT_FACE) && defined(DIFFUSE)
  varying vec4 fitted;
#endif
`

// An explicit finish has priority over the sheet atlas and colour heuristics.
// Stamp coordinates include a gutter in both the artwork and the atlas.
export const readStock = String.raw`
#if defined(PORT_FACE)
  int stock=int(floor(fitted.z+.5));
  // The vector sign reader needs a continuous neighbourhood for screen
  // derivatives. Non-sign vertices use the early outside-sheet return.
  vec2 card=stock<80?vec2(-4.):vec2(mod(float(stock),2.),floor(float(stock-80)*.5))+
    (vDiffuseUV*vec2(4.,8.)-.12)/.76*vec2(.987,.958)+vec2(.0065,.021);
  vec4 lettering=legendFor(card*vec2(512.,128.),card/vec2(2.,8.),stock>=80);
  if(stock>=64){
    albedo=pow(paint,vec3(2.2));
    scale=.44;
    stockRough=fitted.w;
    if(stock>=80){
      albedo=lettering.rgb/max(lettering.a,.01);
      glow=albedo*fitted.w*1.5;
      worn=-.12;
      stockRough=.42;
      finishMix=.17;
    }else if(stock==65||stock==66){
      layer=${L.steel};
      metal=stock==66?.95:.85;
      scale=stock==66?.31:.52;
      finishMix=stock==66?.23:.42;
    }else if(stock==67||stock==73){
      layer=${L.rubber};
      scale=stock==73?.17:.34;
      finishMix=.66;
    }else if(stock==70){
      // Luminous insert. Only the lens emits, never its retaining frame.
      glow=albedo*4.1;
      albedo*=.19;
      finishMix=.04;
    }else if(stock==71||stock==75){
      kindOut=2.;
      rough=stockRough;
      albedo*=stock==71?.65:.27;
      float wave=lumenPick(lumenP.xz*.73+vec2(.28,.67)*lumenP.y)-.5;
      bump=vec3(.004,-.003,.002)*wave;
    }else if(stock==74){
      layer=${L.concrete};
      scale=.86;
      finishMix=.96;
      ${botanicalSubstrate}
    }else if(stock>=76 && stock<=79){
      // Traffic lanes, white lines, pedestrian strips, and cast iron or
      // brass fittings share a mesh. Avoid a common enamel response.
      if(stock==76 || stock==77){
        layer=${L.asphalt}; scale=.81;
        finishMix=stock==76?.94:.36;
      }else if(stock==78){
        layer=${L.concrete}; scale=.54; finishMix=.91;
      }else{
        layer=${L.steel}; scale=.19; metal=.76; finishMix=.29;
      }
    }else{
      finishMix=stock==64?.32:stock==68?.58:.41;
    }
  }else
#endif
`

// Tool marks are correlated along the drawing axis, down to sub-centimetre
// scale. Fade their slope when the footprint covers more than a groove.
export const finishStock = String.raw`
#if defined(PORT_FACE)
  if(stockRough>=0.){
    float pixel=max(.00001,.5*(length(dpx)+length(dpy)));
    vec3 w=abs(n);
    bool onTop=w.y>max(w.x,w.z);
    vec2 p=onTop?lumenP.xz:w.z>w.x?lumenP.xy:lumenP.zy;
    float ridges=0.;
    if(metal>.7 && pixel<.022){
      float grain=lumenPick(p*vec2(3.8,137.))-.5;
      ridges=grain*(1.-smoothstep(.002,.022,pixel));
      bump+=(onTop?vec3(0,0,1):vec3(0,1,0))*(ridges*.032);
    }
    float stain=0.;
    if(!onTop && pixel<.5){
      stain=(lumenPick(p*vec2(5.1,.23)+lumenPick(p*.61)*.52)-.5)
              *(1.-smoothstep(.06,.5,pixel));
    }
    float variation=finishMix*(skin.rough-.5);
    rough=clamp(stockRough+.4*variation+.11*ridges+.055*stain,.055,.984);
    albedo*=1.+.069*ridges+.12*stain*finishMix;
    ${botanicalFinish}
    if(stock>=76 && stock<=79 && n.y>.76){
      int coat=stock;
      float coating=stockRough,span=pixel,brightness=1.,depression=1.,surface=rough;
      vec2 at=p,slope=vec2(0.);
      vec3 pavementTint=vec3(1.);
      ${streetWear}
      albedo*=brightness*pavementTint;
      rough=surface;
      ao*=depression;
      bump+=vec3(slope.x,0.,slope.y);
    }
    ${zincFinish}
  }
#endif
`

// Sediment collects on ledges first. Heights and the broad field share the
// site coordinate frame across neighbouring meshes and detail transitions.
export const portResidue = String.raw`
  float exposure=.18,ice=0.;
  vec3 mineral=vec3(.291,.253,.19);
  #if defined(PORT_FACE)
    exposure=portDust.w;
    ice=smoothstep(.4,.56,exposure);
    mineral=pow(portDust.rgb,vec3(2.2));
  #endif
  float ledge=smoothstep(.21,.96,up.y),vertical=1.-abs(up.y);
  vec2 catchment=siteP.xz*.116+vec2(.031,.074)*siteP.y;
  float wind=lumenPick(catchment)+.38*(skin.height-.5);
  float bed=smoothstep(.34,.82,wind);
  float film=exposure*(.14+.86*bed)*(.43*ledge+.28*vertical*ground+.082*vertical);
  film*=mix(1.,.042,heated)*mix(.45,1.,finishMix);
  if(dot(glow,glow)>.01)film*=.06;
  albedo=mix(albedo,mineral,film*(.6+.4*ice));
  rough=mix(rough,.87,film);
  metal*=1.-film;
`
