export const film=`vec3 film(vec3 light){
  // Catmull-Rom can undershoot beside a bright edge. Keep the signed
  // history for reconstruction, but never send negative light to pow.
  vec3 v=pow(1.-exp(-5.6*max(light,vec3(0.))),vec3(1./2.2));
  return mix(v,v*v*(3.-2.*v),.8);
}`
