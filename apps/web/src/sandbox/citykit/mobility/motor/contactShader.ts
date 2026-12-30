// A contact field is evaluated in road metres on one quad per vehicle.
// Distance to the closest actual axle gives separate impressions for a
// tractor's tandem bogie. Steering is the inverse of rotateDrive's swivel.
export function contactFragment(lock: number, loaded = false) {
  return String.raw`
    precision highp float;
    varying vec2 localPoint;
    varying vec4 body;
    varying vec4 steering;
    varying float depth;
    ${loaded ? 'varying float support;' : 'const float support=0.;'}
    uniform float air;
    void main(){
      vec2 p=localPoint;
      float track=body.z,r=body.w;
      float spread=.202+.56*r;
      vec2 edge=abs(p)-body.xy+vec2(.29,.502);
      float outside=length(max(edge,vec2(0.)))+min(0.,max(edge.x,edge.y));
      float low=.626*(1.-smoothstep(-.32,spread+.39,outside));
      // A shallower penumbra on the two end overhangs.
      low*=1.-.28*smoothstep(body.y-.93,body.y+.22,abs(p.y));
      vec3 d=abs(steering.xyz-p.y);
      float z=d.x<d.y?steering.x:steering.y;
      if(d.z<min(d.x,d.y))z=steering.z;
      vec2 centre=vec2(sign(p.x)*track,z);
      vec2 q=p-centre;
      float t=clamp(z*steering.w/max(.01,1.-centre.x*steering.w),
        -${lock.toFixed(8)},${lock.toFixed(8)});
      q=mat2(1.,t,-t,1.)*q*inversesqrt(1.+t*t);
      // Flatten the contact patch across the tread. The rubber masks
      // most of the umbra at a grazing angle. Keep the dark point at
      // the tyre and feather the patch where the sidewall rises.
      vec2 footprint=max(abs(q)-vec2(.226,.097)*r,vec2(.0));
      float radius=length(footprint*vec2(1.,.79));
      float pixel=min(.29,.61*length(fwidth(p)));
      float rubber=1.-smoothstep(.011,.53*r+pixel,radius);
      float wheel=1.-smoothstep(.02,.98*r+pixel,radius);
      float tight=1.-smoothstep(.014,.277,pixel);
      float amount=low+(1.-low)*(.398*wheel+.492*rubber*tight);
      // Near the compact chassis, the tyre bears on a flat 146 mm
      // tread. Most of the diffuse shadow belongs to the long tray
      // and the rockers. The short core is confined to the footprint,
      // with a longer falloff along the rising arc of the tyre.
      if(body.x<1.01&&depth<36.){
        // The rocker sits lower than the wheelhouse. Draw its edge out
        // slightly between pivots, then take light in around each tyre.
        // Both changes taper out before the overhang or a distant LOD.
        float arch=1.-smoothstep(.631*r,1.56*r,abs(p.y-z));
        float sill=1.-smoothstep(0.,.25,max(steering.x-p.y,p.y-steering.y));
        float relief=mix(-.043*sill,.067,arch);
        float skirt=.706*(1.-smoothstep(-.105,.563,outside+relief));
        skirt*=1.-.29*smoothstep(body.y-.865,body.y+.13,abs(p.y));
        // On a loaded 343 mm tyre the fore/aft chord is 179 mm.
        // Hold the inner 108 mm dark and let the pressure fall towards
        // the ends. Retain the original field on suspended receivers.
        vec2 extent=vec2(.213,.087)+vec2(.008,.071)*support;
        vec2 tread=max(abs(q)-extent*r,vec2(0.));
        float heel=length(tread*(vec2(1.34,.73)+vec2(-.19,.17)*support));
        float penumbra=1.-smoothstep(.011,.488*r+.51*pixel,heel);
        float core=1.-smoothstep(0.,.126*r+.68*pixel,heel);
        float bearing=skirt+(1.-skirt)*((.318+.036*support)*penumbra+.508*core*tight);
        amount=mix(bearing,amount,smoothstep(13.,36.,depth));
      }
      float fade=(1.-smoothstep(122.,226.,depth))*exp(-max(0.,air*depth));
      gl_FragColor=vec4(.009,.012,.016,amount*fade);
    }
  `
}
