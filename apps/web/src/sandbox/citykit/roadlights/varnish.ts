// Lacquer over the pigmented base on a road vehicle. The stochastic
// path supplies the broad lobe and any foreground occluder. Sharp image
// features are evaluated at the actual sheet normal instead of at the
// quarter-resolution path sample shared with the neighbouring pixel.
export const carVarnish = String.raw`
void airFilm(vec3 P,vec3 N,vec3 V,float nv,float rough,float metal,
             float depth,float limit,float amount,inout vec3 light,
             inout vec3 incoming,inout vec3 reflected){
  float clean=amount*smoothstep(.047,.097,metal)*(1.-smoothstep(.291,.445,metal))
             *smoothstep(.086,.129,rough)*(1.-smoothstep(.192,.342,rough))
             *(1.-smoothstep(14.,29.,depth));
  if(clean<.006||nv<.09||limit<.41||(blockField.x<.5&&railCount<.5))return;
  vec3 ray=reflect(-V,N);
  // A 1.52 index resin film with a tighter slope distribution than
  // the metal flake below. Let the surveyed wall and the intervening
  // balustrade exchange places at their actual ray distances.
  float fine=clamp(rough*.531,.077,.166);
  vec4 local=streetElevation(P+.014*N,ray,fine,limit);
  if(local.w<=.001)return;
  float facing=clamp(1.-nv,0.,1.);
  float edge=facing*facing*facing*facing*facing;
  float fresnel=.0426+.9574*edge;
  float film=clean*smoothstep(.09,.34,nv)*local.w;
  // Retain the screen ray when it has seen a neon tube or a nearer
  // lamp. Do not add a ghost image of the same street a second time.
  float peak=max(incoming.r,max(incoming.g,incoming.b));
  float source=1.-smoothstep(.34,1.52,peak);
  float sight=film*(.38+.62*source);
  vec3 outer=mix(incoming,local.rgb,sight);
  // Transmitted light crosses the film twice. The base already
  // contains a dielectric return, so replace its sharp part first.
  float pass=1.-film*fresnel;
  vec3 inner=reflected*pass*pass;
  float narrow=film*min(fresnel,.19);
  vec3 part=min(inner,vec3(narrow*.56));
  vec3 gain=inner+vec3(narrow)-part;
  vec3 energy=(inner-part)*incoming+narrow*outer;
  light*=pass*pass;
  incoming=energy/max(gain,vec3(.00001));
  reflected=gain;
}
`
