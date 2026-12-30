// Environment lighting is evaluated in the real pressure frame. The
// outside cube is shared with the hull. It never contains the flight deck.
export const directionalLight = `
uniform mat4 world;
uniform vec3 solar;
#ifdef CABIN_CAPTURE
uniform samplerCube outside;
uniform float maxMip;
#endif
vec3 lookOutside(vec3 r,float rough){
  #ifdef CABIN_CAPTURE
    vec3 d=normalize(world[0].xyz)*r.x+normalize(world[1].xyz)*r.y+normalize(world[2].xyz)*r.z;
    float level=clamp(rough*rough*1.37+.08,.08,.93)*maxMip;
    vec3 sampleRGB=textureLod(outside,d*vec3(1.,-1.,-1.),level).rgb;
    return pow(max(sampleRGB,vec3(0.)),vec3(2.2));
  #else
    return day*mix(vec3(.05),vec3(.29,.35,.42),sat(.52+.47*dot(r,sky)));
  #endif
}
float aperture(vec3 d){
  return smoothstep(-.53,.41,.21*d.y-d.z)*smoothstep(-.61,.04,d.y);
}
vec3 radiance(vec3 r,float rough,vec3 point){
  float outer=smoothstep(-.34,-.17,point.y);
  float admit=mix(aperture(r),.32+.68*aperture(r),outer);
  vec3 window=lookOutside(r,rough);
  return (.026+.84*admit)*window;
}
`
