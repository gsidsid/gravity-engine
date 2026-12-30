// Moving car paint only. The pigmented base returns a broad reflection
// from the traced scene. A smooth resin layer reflects a smaller solid
// angle at the individual sheet normal, including off-screen structures.
export const carVarnish = String.raw`
void airFilm(vec3 P,vec3 N,vec3 V,float nv,float rough,float metal,
             float depth,float limit,float amount,vec3 dye,inout vec3 light,
             inout vec3 incoming,inout vec3 reflected){
  float clean=amount*smoothstep(.042,.091,metal)*(1.-smoothstep(.292,.41,metal))
             *smoothstep(.086,.126,rough)*(1.-smoothstep(.181,.348,rough))
             *(1.-smoothstep(15.,29.,depth));
  if(clean<.006||limit<.18||nv<.046)return;

  vec3 ray=reflect(-V,N);
  float fine=clamp(rough*.59,.081,.172);
  vec4 local=streetElevation(P+.014*N,ray,fine,limit);
  // Preserve real fixtures in the traced image. A facade proxy can
  // only restore missing angular information on a wall or railing.
  float peak=max(incoming.r,max(incoming.g,incoming.b));
  float source=1.-smoothstep(.36,1.19,peak);
  float over=local.w*(.22+.78*source);
  vec3 outer=mix(incoming,local.rgb,over);

  // Clearcoat at IOR 1.52. Remove its energy on both journeys
  // through the film. At grazing angles the old lobe already carries
  // the Fresnel edge, so apportion only its colour here.
  float f=1.-nv;
  float edge=f*f*f*f*f;
  float veneer=clean*smoothstep(.047,.22,nv);
  float resin=.0426+.9574*edge;
  float skin=min(.27,resin);
  float pass=1.-veneer*skin;
  // A fine aligned metallic flake returns a tint along the surface.
  // At near-normal incidence its pigment is seen in the lamp axis.
  // At the perimeter the transparent layer supplies a neutral line.
  float g=smoothstep(.056,.207,metal);
  float flake=(.034+.053*g)*veneer*(1.-edge);
  float ink=max(.038,max(max(dye.r,dye.g),dye.b));
  vec3 dust=mix(vec3(1.),dye/ink,.47);
  float focus=dot(N,normalize(V+sunward+N*.0001));
  float sun=pow(max(0.,focus),22.)*max(0.,dot(N,sunward));
  float face=mix(.76,1.04,smoothstep(.08,.86,nv));
  float coat=pass*pass;
  light*=mix(1.,face*(.81-.09*g+.291*sun),veneer*(1.-.38*urbanNight.x))*coat;
  vec3 bottom=max(vec3(0.),reflected-vec3(veneer*skin*.774))*coat;
  vec3 lobe=vec3(skin*veneer)+dust*flake;
  vec3 gain=min(vec3(1.),bottom+lobe);
  vec3 energy=bottom*incoming+lobe*outer;
  reflected=gain;
  incoming=energy/max(gain,vec3(.00001));
}
`
