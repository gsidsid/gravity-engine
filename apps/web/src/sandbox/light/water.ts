import { surfaceOutputs } from './glsl'
import { before, splice, type Source } from './splice'

/** Hands the sea and inland water to the light stage. The water's own shader
 * keeps deciding waves, depth, colour and foam. Rays then find what it
 * reflects, the hull and the shore included, and what shades it. */
export function water({ vertexSource, fragmentSource }: Source): Source {
  return {
    vertexSource,
    fragmentSource: splice(fragmentSource, [
      before('uniform vec3 cameraPosition, sun;', surfaceOutputs),
      // The flat mirror and the capsule shadow of the ship give way to rays.
      ['if(mirrorAmount>.001){', 'if(false){'],
      ['float shadow=hullShadow();', 'float shadow=0.;'],
      before(
        'vec3 froth=mix(',
        String.raw`if(v.y>=0.||dot(n,v)>=0.){
    // Light that comes back out of the column, as a share of what went in.
    vec3 body=pow(max(water,vec3(0.)),vec3(2.2))*3.4;
    body+=vec3(.004,.05,.045)*(wash+.7*churn)*(.53+.9*breakup);
    // Waves too small for a pixel spread the reflection instead.
    float unseen=smoothstep(12.,1300.,dist);
    float rough=mix(.13,.45,sqrt(unseen))*(.72+.28*seaState.z)+.12*gale;
    // Sea haze takes most of the direct sun before its glare reaches the lens.
    float sunlit=mix(mix(.4,.16,sqrt(unseen)),.8,smoothstep(.04,.75,foam));
    float cover=smoothstep(.04,.75,foam);
    // Turned away from the lens by a filtered slope, a wave would show its
    // back. Lean it just far enough to face the eye.
    n=normalize(n+v*max(0.,.02-dot(n,v)));
    lumenSurface(n,mix(body,vec3(.74,.77,.77),cover),mix(rough,.85,cover),0.,sunlit,1.,cover>.5?1.:2.,0.);
    gl_FragColor=vec4(0.);
    return;
  }
  // Below the surface the older picture of the underside remains.
  lumenSurface(vec3(0.,-1.,0.),vec3(0.),1.,0.,0.,1.,1.,0.);
  `,
      ),
    ]),
  }
}
