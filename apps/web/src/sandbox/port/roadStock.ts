import { layers as L } from '../light/substance'

// Share the measured tile with the adjacent road markings. The outward
// material pass contributes fines, slope and exposed mineral. Keep tyre
// pressure, grit and the dimensions of the actual street fittings in
// streetWear so neither pitch nor a second weather mask fights the first.
export const roadDefinition = String.raw`
#if defined(PORT_FACE) && defined(DIFFUSE) && !defined(CITY_SHAPES)
Skin cityRoadSkin(inout int layer, vec3 p, vec3 n, vec3 dx, vec3 dy, float scale) {
  int kind=int(floor(fitted.z+.5));
  bool paved=kind>=76 && kind<80;
  if(paved) {
    layer=kind<=77?${L.asphalt}:kind==79?${L.steel}:${L.concrete};
    scale=kind<=77?.88:kind==79?.39:.72;
  }
  Skin s=lumenSkin(layer,p,n,dx,dy,scale);
  if(!paved) return s;

  // readStock mixes 94% of the asphalt tint and 91% of the precast.
  // Keep the binder visible in shadow. Stacking a full mineral tint
  // on the older high-gain correction crushed the toe of both curves.
  float pixel=max(length(dx.xz),length(dy.xz));
  float resolved=1.-smoothstep(.014,.118,pixel);
  if(kind==76) {
    float fines=clamp(s.height-.5,-.36,.36)*resolved;
    s.tint=clamp(1.+(s.tint-1.)*1.13+fines*.119,.31,1.87);
    s.bump*=1.035;
    s.rough=clamp(s.rough+.171*fines,.18,.96);
  } else if(kind==77) {
    // Raised aggregate breaks the thermoplastic film; surrounding paint
    // remains legible in headlight and at grazing angles. The substrate
    // height, texture origin and mip selection are identical to the lane.
    float tooth=smoothstep(.592,.881,s.height)*resolved;
    s.tint=clamp(1.+(s.tint-1.)*.564-.832*tooth,.025,1.48);
    s.bump*=.74+.329*tooth;
    s.rough=clamp(s.rough+.296*tooth,.17,.97);
  } else if(kind==78) {
    s.tint=clamp(1.+(s.tint-1.)*.89,.43,1.71);
    s.bump*=.818;
  } else {
    // Brushed steel beneath the cut grate and cast guide studs. Both
    // contours are cut once, in streetWear, using their real pitches.
    s.tint=clamp(1.+(s.tint-1.)*.694,.65,1.39);
    s.bump*=.417;
  }
  return s;
}
#endif
`

// Scope the override to this plugin's material pass, so adding a street
// cannot change the samplers used by terrain, glass or vehicle plugins.
export function roadSurface(shader: string) {
  return (
    '\n#if defined(PORT_FACE) && defined(DIFFUSE) && !defined(CITY_SHAPES)\n#define lumenSkin cityRoadSkin\n#endif\n' +
    shader +
    '\n#if defined(PORT_FACE) && defined(DIFFUSE) && !defined(CITY_SHAPES)\n#undef lumenSkin\n#endif\n'
  )
}
