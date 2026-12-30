// Interior strip of the existing 74 foliage chart. Only planted coppices
// use U below .102. This fragment runs entirely within the leaf branch
// in arboretum/finish. Do not change depth, panel alpha, snow or coverage.
export const sprayFinish = String.raw`
      float course=-vDiffuseUV.y-61.02;
      float species=clamp(floor((course+.004)/.306),0.,2.);
      float low=step(.148,course-.306*species);
      vec2 unitPitch=vec2(.0064,.022);
      vec2 spray=vec2(vDiffuseUV.x-.075,course-.306*species-.151*low-.07)/unitPitch;
      float px=max(foot.x/unitPitch.x,foot.y/unitPitch.y);
      float fir=1.-step(.5,abs(species-1.));
      float thorn=step(1.5,species);
      pigment=mix(vec3(.968,.986,.963),vec3(1.13,1.121,1.052),low);
      glossShift=.057+.037*low;
      // Open sprays have cooler shadows and sparse warm outer shoots.
      // Let very distant plants integrate to the vertex colours alone.
      if(px<.34){
        float mass=siteNoise(spray*2.694+vec2(12.127,5.312))-.5;
        float sun=siteNoise(mat2(.84,.54,-.54,.84)*spray*6.35+1.27*mass)-.5;
        float shade=(.596*mass+.862*sun*(1.-smoothstep(.046,.189,px)))
                 *(1.-smoothstep(.117,.34,px));
        pigment*=1.+shade*vec3(1.114,.958,.921);
        crossSlope=shade*.172;
        // Two tangles of non-aligned compound leaves. Distortion and
        // jitter stay attached to the branch. The narrow second flush
        // resolves only at arm's length. The blade boundary is a paint
        // and normal transition inside an opaque, closed silhouette.
        if(px<.101){
          vec2 tissue=mat2(.823,-.571,.571,.823)*spray;
          tissue+=vec2(.041*mass,.059*sun);
          for(int tier=0;tier<2;tier++){
            float scale=(tier==0?6.73:15.43)*(1.+.26*thorn+.121*fir);
            float fw=px*scale;
            if(fw<.681){
              vec2 tile=(tier==0?tissue:mat2(.35,.938,-.938,.35)*tissue+3.285)*scale;
              vec2 id=floor(tile);
              float tilt=siteHash(id+vec2(37.12,-11.63));
              float colour=siteHash(id+vec2(-5.117,13.289));
              vec2 dir=normalize(vec2((tilt-.5)*2.77,.157+.83*colour));
              vec2 delta=fract(tile)-.5+.069*(vec2(colour,tilt)-.5);
              vec2 uv=vec2(dot(delta,vec2(dir.y,-dir.x)),dot(delta,dir));
              float d=abs(uv.x)*(.81+.51*colour+.344*thorn+1.08*fir);
              float nick=abs(uv.y+.109*tilt-.054);
              float r=length(vec2(1.48*d,nick))+.53*d*nick;
              float fade=(1.-smoothstep(.129,.681,fw))*(1.-smoothstep(.397,.493,max(abs(delta.x),abs(delta.y))));
              float edge=(1.-smoothstep(.321-.233*fw,.404+.156*fw,r))*fade;
              float centre=(1.-smoothstep(.247,.349+fw*.08,r))*edge;
              float tendon=(1.-smoothstep(.009,.032+fw*.191,d))*(1.-smoothstep(.028,.24,fw));
              float fleck=(colour-.29)*edge*.742-.518*(edge-centre)+.228*tendon*centre;
              pigment*=1.+fleck*(tier==0?1.:.757);
              pigment+=vec3(.108,.068,.023)*(tilt-.171)*centre;
              crossSlope+=edge*(delta.x*.534+.122*sign(uv.x)*dir.y);
              glossShift-=centre*(.041+.036*tilt);
            }
          }
        }
      }
      pigment=clamp(pigment,vec3(.31),vec3(1.872,1.851,1.688));
      crossSlope=clamp(crossSlope,-.20,.20);
`
