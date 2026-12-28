import { layers as L } from '../light/substance'

// Keep the single LUMEN surface read. PortMetal has one sampler for all
// its stock, so only change its source and finish for the four street
// materials. The same surveyed metres cross joints in the traffic bed,
// its markings and adjacent blocks regardless of prototype or scale.
export const roadDefinition = String.raw`
#if defined(PORT_FACE) && defined(DIFFUSE) && !defined(CITY_SHAPES) && !defined(WALL_FABRIC)
Skin cityRoadSkin(inout int layer, vec3 p, vec3 n, vec3 dx, vec3 dy, float scale) {
  int kind=int(floor(fitted.z+.5));
  bool paved=kind>=76 && kind<80;
  bool slots=kind==79 && fitted.w<.45;
  if(paved) {
    layer=kind<=77?${L.asphalt}:slots?${L.steel}:${L.concrete};
    scale=kind<=77?.88:slots?.39:.72;
  }
  Skin s=lumenSkin(layer,p,n,dx,dy,scale);
  if(!paved) return s;

  float pixel=max(length(dx.xz),length(dy.xz));
  float resolved=1.-smoothstep(.014,.129,pixel);
  float ground=lumenPick(siteP.xz*.093);
  float streak=.5;
  if(resolved>0.) streak=lumenPick(p.xz*vec2(.63,17.6)+ground);
  // Stock is mixed at .41 for manufactured parts. Restore more of the
  // aggregate on exposed tarmac, retain the coating over road paint.
  float grain=smoothstep(.16,.81,s.height);
  s.tint=clamp(1.+(s.tint-1.)*(kind==77?.63:1.92),.08,2.3);
  s.bump*=kind==77?.87:1.91;
  s.rough+=.49*(ground-.5);
  if(kind<=77) {
    float tracks=kind==76 && fitted.w<.7?1.:0.;
    float wear=streak-.5;
    s.tint*=1.+.37*(ground-.5)+(.18+.45*tracks)*resolved*wear;
    s.rough+=tracks*resolved*wear;
    s.bump*=1.-.52*tracks;
    if(kind==77) {
      // Road paint wears through at the high points. The chips share
      // aggregate with the exposed asphalt on the other side of the cut.
      float chip=smoothstep(.64,.86,.55*grain+.35*streak+.1*ground)*resolved;
      s.tint-=chip*1.86;
      s.rough+=chip*.94;
    } else {
      // Fine material deposited in sheltered low spots takes the hue of
      // the local soil. Heated lanes stay free of snow and standing frost.
      float dust=(.21+.58*portDust.w)*smoothstep(.42,.93,.68*ground+.32*(1.-grain));
      s.tint+=dust*(portDust.rgb*2.-.48)*(1.-.66*tracks);
    }
  } else if(kind==78) {
    float broom=(streak-.5)*resolved;
    s.tint*=1.+.28*broom+.29*(ground-.5);
    s.bump.z+=.076*broom;
  } else {
    // Rolled drain lips, recesses and individual truncated guide studs.
    // Filter in metres before the repeat becomes smaller than a pixel.
    float resolve=1.-smoothstep(.006,.035,pixel);
    if(resolve>0.) {
      vec2 f=fract(p.xz/vec2(.08,.08))-.5;
      float r=slots?abs(f.x):length(f);
      float opening=1.-smoothstep(.116,.217,r);
      float slope=smoothstep(.093,.16,r)*(1.-smoothstep(.16,.246,r));
      vec2 normal=slots?vec2(sign(f.x),0.):f/max(.012,r);
      s.bump.xz+=normal*(slots?-.65:.51)*slope*resolve;
      s.tint+=resolve*(slots?.62-2.36*opening:.34*opening-.37*slope);
      s.rough+=resolve*(slots?.42:-.36)*opening;
    }
  }
  // Keep the stock mix positive even at the bottom of a worn groove.
  s.tint=max(s.tint,vec3(-1.15));
  return s;
}
#endif
`

// Scope the override to this plugin's material pass, so adding a street
// cannot change the samplers used by terrain, glass or vehicle plugins.
export function roadSurface(shader: string) {
  return (
    '\n#if defined(PORT_FACE) && defined(DIFFUSE) && !defined(CITY_SHAPES) && !defined(WALL_FABRIC)\n#define lumenSkin cityRoadSkin\n#endif\n' +
    shader +
    '\n#if defined(PORT_FACE) && defined(DIFFUSE) && !defined(CITY_SHAPES) && !defined(WALL_FABRIC)\n#undef lumenSkin\n#endif\n'
  )
}
