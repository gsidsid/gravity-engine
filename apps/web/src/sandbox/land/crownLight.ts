// Half-metre receiver texels near the camera. The broad basin map is
// retained beyond the overlap and remains the sole caster above the valley.
export const crownSize = 768
export const crownSpan = 384
type Atlas = { pixels: Uint8Array; size: number }

// Downsample the exact same silhouettes used by the distant trees. Keep
// fractional transmittance where sunlight comes through individual sprays.
export function opacity(atlas: Atlas) {
  const { size, pixels } = atlas
  const width = 32
  const stride = 8 * width
  const step = size / stride
  const result = new Uint8Array(stride * stride)
  for (let j = 0; j < stride; j++)
    for (let i = 0; i < stride; i++) {
      let sum = 0
      for (let z = j * step; z < (j + 1) * step; z++)
        for (let x = i * step; x < (i + 1) * step; x++) sum += pixels[(x + z * size) * 4 + 3]
      result[i + j * stride] = Math.round(sum / (step * step))
    }
  return result
}

/** The highest cut of a sunbeam that the map of shadows can hold, metres. */
export const overtopping = 80

export const localLight = `
#ifdef WOODLAND
uniform sampler2D crownLight;
uniform vec4 crownFrame;
#endif
/** Sun left for a point some way above the ground by the trees around it. The beam
 * through that point ends further down the shadow, and the map says how high it
 * is cut off there. A tree doesn't count for itself: its own leaves do that. */
float overtopped(texture2D mapTex,sampler mapSample,vec2 xz,vec3 extent,vec3 sun,float above,float tall){
  vec2 end=xz-sun.xz/max(.145,sun.y)*above;
  float cut=texture(sampler2D(mapTex,mapSample),(end-extent.xy)/extent.z+.5).b*${overtopping.toFixed(1)},own=above+.15*tall+1.;
  return 1.-.88*smoothstep(own,own+6.,cut);
}
vec2 crownShade(vec2 xz,vec2 broad){
#ifdef WOODLAND
  float strength=length(crownFrame.zw);
  vec2 axis=crownFrame.zw/max(.0001,strength);
  vec2 p=vec2(dot(xz,vec2(axis.y,-axis.x)),dot(xz,axis))-crownFrame.xy;
  p/=${crownSpan.toFixed(1)};
  float blend=(1.-smoothstep(.318,.491,max(abs(p.x),abs(p.y))))*strength;
  vec2 closeup=texture2D(crownLight,p+.5).rg;
  return mix(broad,max(closeup,broad*vec2(.31,.39)),blend);
#else
  return broad;
#endif
}
#ifdef WOODLAND
float glade(vec2 q){
  vec2 i=floor(q),f=q-i;f=f*f*(3.-2.*f);
  vec4 h=fract(sin(mod(i.x+vec4(0.,1.,0.,1.),289.)*127.1+mod(i.y+vec4(0.,0.,1.,1.),283.)*311.7)*4375.85);
  return mix(mix(h.x,h.y,f.x),mix(h.z,h.w,f.x),f.y);
}
#endif
/** The map knows which share of the sun the leaves above let through. On the
 * floor of a wood that share is spots of full light, each a blurred picture of
 * the sun, and shade between them. \`p\` lies on the same ray to the sun as the
 * ground whose spots it takes. */
float dapple(vec3 p,vec3 sun,float shade){
#ifdef WOODLAND
  float strength=length(crownFrame.zw);
  vec2 axis=crownFrame.zw/max(.0001,strength);
  vec2 from=vec2(dot(p.xz,vec2(axis.y,-axis.x)),dot(p.xz,axis))-crownFrame.xy;
  float seen=strength*(1.-smoothstep(35.,85.,length(from)))*smoothstep(.04,.3,shade);
  if(seen<.01)return shade;
  float low=max(.2,sun.y);
  vec2 q=p.xz-sun.xz/low*p.y;
  // A low sun draws the spots out.
  q=vec2(dot(q,vec2(axis.y,-axis.x)),dot(q,axis)*mix(1.,low,.7));
  float gaps=.62*glade(q*1.1)+.38*glade(q*3.7+17.3);
  // Even a closed wood lets a tenth of the sun through, as small spots.
  float limit=mix(.2,.67,shade);
  return mix(shade,1.-smoothstep(limit-.05,limit+.07,gaps),seen*.92);
#else
  return shade;
#endif
}
`
