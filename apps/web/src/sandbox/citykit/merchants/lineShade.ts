// Static material lighting already has the surveyed open area of its
// emitter. Resolve just the last few centimetres, where the width of a
// fork, handle or retaining clip is less than a triangle on the worktop.
// Emission is RGBA16F. Only these receivers have a negative alpha.
// The sign and exponent are exact. Store a 5+5 bit octahedral direction
// in the mantissa. Positive alpha is still reserved for finished colour.
export const lineShade=String.raw`
float lineVisibility(ivec2 q,vec3 N,float depth,float key){
  float unit=key>=4.?4.:key>=2.?2.:1.;
  float bits=floor(1024.*(key/unit-1.)+.5);
  vec2 address=vec2(mod(bits,32.),floor(bits/32.));
  vec3 L=octDecode((address+.5)/16.-1.);
  float nl=dot(N,L);
  if(nl<=.08)return 1.;
  // Reconstruct from view coordinates. Projecting from an absolute
  // city position introduces jumps larger than the contact bias.
  mat3 toEye=transpose(mat3(observer));
  vec3 n=toEye*N;
  vec3 origin=viewRay((vec2(q)+.5)/full)*depth;
  float pitch=2.*lens.y*depth/full.y;
  float span=.096*unit;
  vec3 ray=toEye*L;
  float inset=max(.00135,pitch*.8);
  // Combine the two sides of the diffuser. For narrow details use
  // graded steps close to the receiver. Farther taps remain soft at
  // the edge of a casing instead of leaving hard secondary outlines.
  vec2 arc=ray.xy+vec2(.0001);
  vec2 spread=vec2(-arc.y,arc.x)*(.119*span/max(.37,length(arc)));
  float sum=0.;
  for(int j=0;j<2;j++){
    vec3 stepRay=ray*span+vec3(spread*(j==0?-1.:1.),0.);
    float occupied=0.;
    for(int i=0;i<7;i++){
      float u=(float(i)+1.)/7.;
      u*=u;
      vec3 at=origin+u*stepRay;
      if(at.z>-.038)break;
      vec2 tc=.5-.5*(at.xy/(at.z*lens.xy)+lens.zw);
      if(any(lessThan(tc,vec2(0.)))||any(greaterThanEqual(tc,vec2(1.))))break;
      ivec2 tap=ivec2(tc*full);
      float z=metres(texelFetch(depthMap,tap,0).r);
      float gap=-at.z-z;
      // A distant foreground silhouette cannot sit between this
      // light and receiver. Do not count the surface itself either.
      float lengthHere=u*span;
      float width=.035+.54*lengthHere;
      vec3 d=viewRay((vec2(tap)+.5)/full)*z-origin;
      float lift=dot(n,d);
      float soft=max(inset,.042*lengthHere);
      float block=smoothstep(.25*soft,2.15*soft,gap)*
          (1.-smoothstep(width,2.65*width,gap))*
          smoothstep(inset,2.*inset+soft,lift);
      occupied=max(occupied,block*(1.-.58*u));
    }
    sum+=occupied;
  }
  // Retain light from the rest of the room and from the ends of the
  // strip. Reflected sky, the direct sun and the lamps remain separate.
  return 1.-.409*sum*smoothstep(.08,.31,nl)*(1.-smoothstep(.005,.019,pitch));
}
`
