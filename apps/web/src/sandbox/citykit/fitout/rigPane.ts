// The article already exists behind its rebate. Project each visible
// fragment along the view ray to the one +Z laminate, then combine the
// weak dielectric return with the native rough metal beneath. The rest of
// the building, including the back-room glass, keeps its own UV program.
export const rigFilm=String.raw`
#ifdef PORT_FACE
if(stock>=64&&stock<75&&abs(vDiffuseUV.x+13.)<.23&&vDiffuseUV.y>21.&&vDiffuseUV.y<22.){
  float band=(vDiffuseUV.y-21.)*16.;
  float halfSpan=1.195+floor(band)*.03;
  vec3 article=vec3((vDiffuseUV.x+13.)*8.,lumenP.y,fract(band)/.94);
  // Resolve the shop's yaw from the same two vectors before/after the
  // instance transform. Use the longer tangent on a horizontal ledge.
  vec2 local=n.xz,rendered=normalize(vNormalW).xz;
  vec2 ax=dFdx(vPositionW).xz,ay=dFdy(vPositionW).xz;
  if(dot(local,local)<.02){
    bool wide=dot(dpx.xz,dpx.xz)>dot(dpy.xz,dpy.xz);
    local=wide?dpx.xz:dpy.xz;
    rendered=wide?ax:ay;
  }
  vec2 pose=vec2(dot(local,rendered),local.y*rendered.x-local.x*rendered.y);
  pose*=inversesqrt(max(1.e-25,dot(pose,pose)));
  vec3 sight=vec3(dot(viewDirectionW.xz,pose*vec2(1.,-1.)),viewDirectionW.y,dot(viewDirectionW.xz,pose.yx));
  float faceCos=clamp(sight.z,.09,1.);
  vec2 hit=article.xy+article.z*sight.xy/faceCos;
  vec2 fromEdge=vec2(halfSpan-abs(hit.x),min(hit.y-1.145,3.32-hit.y));
  float edge=min(fromEdge.x,fromEdge.y);
  float widthPx=max(.0008,min(.16,(length(dpx)+length(dpy))*.54/faceCos));
  float cover=smoothstep(-.018,.017+widthPx,edge)*smoothstep(.015,.14,sight.z);
  // Compression by the two screwed retaining dogs bends the reflection
  // at the same measured heights as the real jamb hardware.
  vec2 clampOffset=vec2(fromEdge.x+.021,min(abs(hit.y-1.299),abs(hit.y-3.231)));
  float torque=1./(1.+dot(clampOffset,clampOffset)*54.);
  float grain=lumenPick(hit*vec2(56.,2.7));
  float seal=1.-smoothstep(.009,.104+widthPx,edge);
  float dust=seal*(.36+.43*grain)+(.078+.22*seal)*(1.-smoothstep(.022,.32,fromEdge.y));
  float roughFilm=.034+.114*dust+.013*grain+.027*torque;
  float groundShift=.018*torque+.0021*(grain-.5);
  vec3 ray=vec3(-sight.xy,sight.z);
  ray.y+=groundShift;
  float fresnel=.041+.863*pow(1.-faceCos,5.);
  float day=smoothstep(-.09,.22,citySun.y);
  float horizon=smoothstep(-.08,.4,ray.y);
  vec3 environment=mix(vec3(.054,.052,.046),vec3(.36,.435,.511),horizon)*(.126+.874*day);
  // Thin double return from the top rail and the second 12 mm pane.
  // Both disappear under the silk-screened seal. Front reflections never
  // track the normals of screws, impeller vanes or the cooler's fins.
  float q=hit.y+ray.y*1.22/max(.18,faceCos);
  float fp=roughFilm+.65*widthPx;
  float beam=(1.-smoothstep(.009,.026+fp,abs(q-3.235)))*min(1.,.039/fp);
  beam+=.39*(1.-smoothstep(.008,.019+fp,abs(q-3.173)))*min(1.,.027/fp);
  vec3 lightTint=portClimate==2.?vec3(1.,.79,.564):portClimate==1.?vec3(.843,.955,1.):vec3(.97,1.,.903);
  vec3 reflected=environment+lightTint*(.029+.79*beam+.066*dust);
  float film=cover*(1.-.81*seal);
  // Approximate the two shielded linear lamps as short area sources.
  // Limit the specular lobe by emitter width and material roughness.
  vec3 source=vec3(clamp(article.x,-halfSpan*.68,halfSpan*.68)-article.x,
                   3.289-article.y,article.z-.296);
  float d2=max(.038,dot(source,source));
  vec3 l=source*inversesqrt(d2);
  float illumination=clamp(dot(l,n),0.,1.);
  float gloss=pow(max(0.,dot(reflect(-l,n),sight)),mix(39.,5.,stockRough));
  float mask=smoothstep(1.11,1.39,article.y);
  float bulb=(.21+.64*illumination)*(.66+.34*mask)/(1.+.84*d2);
  vec3 detail=albedo*(.115+.45*bulb)+(.033+.104*metal)*bulb*gloss;
  float transmission=1.-film*(fresnel+.036+.083*dust);
  albedo*=transmission;
  sunlit*=.84-.17*film;
  stockRough=clamp(stockRough+.071*dust+.056*torque+.021*(grain-.5),.095,.86);
  glow+=detail*lightTint*transmission+reflected*(film*fresnel)+seal*cover*.004;
}
#endif
`
