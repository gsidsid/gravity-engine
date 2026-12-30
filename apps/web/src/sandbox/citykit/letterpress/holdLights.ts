/**
 * Frost's six outer induction lanes. Recessed bidirectional optical guides
 * occupy the shoulders between the HOLD stencil and the edge lines. The
 * centre of a glyph is ordinary painted asphalt lit by both light guides.
 * Keep all light in the deck's own space, including on a curved planet.
 */
export const holdLights = String.raw`
  {
    float x=abs(abs(siteP.x)-136.);
    float z=min(abs(siteP.z+874.),min(abs(siteP.z+51.),abs(siteP.z-773.)));
    // Compute derivatives before crossing the boundary of a light field.
    vec2 footprint=max(vec2(.0005),fwidth(siteP.xz));
    if(x<8. && z<9.){
      // Each bank carries five sealed cells in a flush isolation trench.
      vec2 q=vec2(abs(x-5.103), abs(z-min(2.,floor(z/1.42+.5))*1.42));
      vec2 outer=clamp((vec2(.234,.663)-q)/footprint+.5,0.,1.);
      vec2 slot=clamp((vec2(.139,.523)-q)/footprint+.5,0.,1.);
      vec2 glass=clamp((vec2(.074,.385)-q)/footprint+.5,0.,1.);
      float casing=outer.x*outer.y, rubber=slot.x*slot.y;
      float lens=glass.x*glass.y;
      float fade=1.-smoothstep(.12,1.48,max(footprint.x,footprint.y));
      float stud=(1.-smoothstep(.021,.041,length(q-vec2(.162,.583))))*fade;
      vec3 metalwork=mix(vec3(.33,.37,.392),vec3(.085,.102,.117),rubber);
      metalwork=mix(metalwork,vec3(.654,.687,.687),max(stud,lens));
      color.rgb=mix(color.rgb,metalwork,casing*fade);

      // Flux from the two opposing asymmetric reflectors, including the
      // long throw across the centre of the lane. Preserve the tyre film.
      float lane=1.-smoothstep(5.24,7.88,x);
      float falloff=1.-smoothstep(2.42,8.84,z);
      float reach=lane*falloff;
      float spill=.54/(1.+.73*q.x*q.x+.91*q.y*q.y);
      vec3 pool=vec3(.758,.868,1.)*reach*(.219+spill);
      vec3 source=vec3(2.78,1.495,.438)*lens*fade;
      #ifdef LUMEN
        lumenLamps+=pool+source;
      #else
        color.rgb+=pool*baseColor.rgb*.6+source*.52;
      #endif
    }
  }
`
