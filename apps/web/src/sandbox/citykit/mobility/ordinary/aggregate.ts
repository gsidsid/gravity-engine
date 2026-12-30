// Shared by the two port material paths. Only street asphalt with
// a surveyed station and the six-lane viaduct opt in. All dimensions
// are metres. No screen noise, additional maps or animation.
export const aggregate = String.raw`
      // Bias the exposed mineral toward light basalt or ochre quartz.
      // Pressure closes the pores first and then buffs the stone tops.
      float closeChip = 1.-smoothstep(.008,.029,span);
      if(closeChip > 0.){
        // Rotate each grading independently. Integer transforms keep
        // the phase and cell key continuous across the 16 m origins.
        // Rotate the small remainder so millimetre edges survive when
        // the actual site origin is several kilometres from the lane.
        vec2 home=floor(world*(1./16.))*16.;
        vec2 bedP=(world-home)+vec2(.014*(stone-.5),.033*(scuff-.5));
        mat2 sieve=mat2(27.,-13.,13.,27.);
        vec2 quarry=sieve*bedP;
        float id=siteHash(sieve*home+floor(quarry));
        vec3 cut=fract(id*vec3(89.23,161.72,227.61));
        vec2 cell=fract(quarry)-.5;
        vec2 q=cell-.235*(cut.xy-.5);
        // A broken edge and two pressure facets on the same stone.
        float shear=(cut.z-.5)*1.13;
        vec2 h=q+shear*vec2(q.y,-q.x);
        vec2 a=abs(h);
        float shape=max(max(a.x,a.y*.918),.647*a.x+.772*a.y+.106*h.y);
        float size=.191+.146*fract(121.19*id);
        float sdf=shape-size;
        float aa=max(.04,span*17.83);
        float gain=closeChip*smoothstep(0.,.108,.5-max(abs(cell.x),abs(cell.y)));
        float face=gain*(1.-smoothstep(-aa,aa,sdf));
        float rim=gain*(1.-smoothstep(.009,.049+aa,abs(sdf-.011)));
        float exposure=(.676+.493*stone)*(1.-.34*wheel);
        float light=fract(63.414*id)-.428;
        float pore=rim*(1.-.61*wheel);
        grit+=exposure*(face*(.219+1.071*light)-.287*pore-.052*closeChip);
        depression*=1.-.107*pore;
        surface+=exposure*(.087*pore-face*(.094+.065*light+.028*wheel));
        // Keep the rough edge normal and the pale inclusion coincident.
        // The cut is asymmetric, but the rounding rolls all the way to
        // the binder. Transform it back out of the sieve coordinates.
        // A wider sample sees more of the rim but also the opposing
        // facets. Only its coherent tilt survives the footprint. The
        // remaining variance belongs to the roughness of the binder.
        float facet=1.-.81*smoothstep(.003,.022,span);
        slope+=facet*((q*sieve)*(.0289/(.072+shape)))*
          (.239*pore+.082*face)*exposure*closeChip;
        pavementTint+=face*exposure*mix(vec3(.028,.004,-.037),vec3(.097,.008,-.139),dry);

        // Finer sand is visible in between the larger stones. Integrate
        // it out before subpixel grain can sparkle in a moving camera.
        float fine=(1.-smoothstep(.0024,.0104,span))*(1.-face*.91);
        if(fine>0.){
          mat2 crush=mat2(12.,77.,-77.,12.);
          vec2 gritP=crush*bedP;
          float k=siteHash(crush*home+floor(gritP));
          vec2 localCell=fract(gritP)-.5;
          vec2 f=localCell-.204*(fract(k*vec2(47.132,73.607))-.5);
          float v=max(abs(f.x+.29*f.y),abs(f.y-.165*f.x)*.94);
          float aa2=max(.065,42.*span);
          float grain=fine*(1.-smoothstep(.26-aa2,.302+aa2,v))*
            smoothstep(.0,.084,.5-max(abs(localCell.x),abs(localCell.y)));
          float dust=(k-.44)*grain;
          grit+=exposure*(.744*dust-.049*fine);
          surface+=grain*(.053-.098*k)*exposure;
          slope+=(f*crush)*(.00338*grain*exposure);
        }
      }
`

// The hot and cold edges of successive paver passes take repairs in
// different seasons. A short, darker squeegee bead lies alongside a
// divider at a sparse set of sites. No second stripe in the wheel run.
export const lapSeal = String.raw`
      if(asphalt>.5&&span<.089){
        bool inner=chain<6.18;
        float jointDistance=chain-(inner?4.102:8.279);
        if(abs(jointDistance)<.183){
          float age=.47*bank+.28*scuff+.25*bed;
          float job=smoothstep(.534,.742,inner?age:1.-age);
          float pressure=.029*(stone-.5)+.011*(fines-.5);
          float edgeRun=jointDistance+.067*(scuff-.5)+.046*(bank-.5)+pressure;
          float radius=.011+.014*scuff+.006*fines;
          float aa=max(.002,.74*span);
          float amount=job*(1.-smoothstep(.025,.089,span))*min(1.,radius/aa);
          float join=amount*(1.-smoothstep(radius-aa,radius+aa,abs(edgeRun)));
          float lip=amount*(1.-smoothstep(.001,.007+aa,abs(abs(edgeRun)-radius)));
          brightness*=1.-.365*join-.093*lip;
          surface-=.193*join-.038*lip;
          depression*=1.-.169*lip;
          damage+=.107*lip;
        }
      }
`
