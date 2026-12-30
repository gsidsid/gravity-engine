// The two pixels of a distant running light cannot resolve the internal
// aperture. Integrate the bright stop as the pixel footprint grows instead
// of blinking the projector on and off under a moving camera.
export const projectorGlass=String.raw`
  #if defined(MOTOR_TRACTION) && defined(THIN_INSTANCES)
  if(coatId==5.&&vDiffuseUV.x<0.&&motorLights.y<0.){
    vec2 lens=vec2((-vDiffuseUV.x-.018)/.192,q.y);
    vec2 radius=abs(lens*2.-1.);
    float resolved=1.-smoothstep(.058,.735,px);
    float ridge=1.-smoothstep(.0,.38,abs(radius.y-.55));
    // The upper shutter shades the pupil. The small optical centre and
    // the larger return from the reflecting bowl are different sizes.
    float edge=1.-smoothstep(.79,1.,max(radius.x,radius.y));
    float pupil=exp2(-2.2*radius.x*radius.x-8.1*pow(abs(lens.y-.456)*2.,2.));
    float core=mix(.617,edge*(.24+.13*ridge+1.58*pupil),resolved);
    float glass=mix(.71,.6+.19*ridge+.32*edge,resolved);
    albedo=vec3(.012,.021,.034)*glass;
    rough=.091+.043*(1.-edge);
    finishMix=0.;
    kindOut=2.;
    if(motorLights.x<2.5){
      float day=smoothstep(-.044,.143,paneSun.y);
      float low=1.-.831*day*(1.-.88*smoothstep(.05,.6,paneFall.y));
      float facing=clamp(dot(N,viewDirectionW),0.,1.);
      float axis=smoothstep(.01,.54,facing);
      float cutoff=smoothstep(.925,.998,facing);
      // Off-axis the glass still returns light. Along its axis the
      // high intensity segment drives the existing glare and wet rays.
      glow=vec3(.85,.946,1.)*core*low*axis*(4.65+6.19*cutoff);
    }
  }
  #endif
`
