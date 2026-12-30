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
      pigment=mix(vec3(.873,.907,.899),vec3(1.036,1.035,1.021),low);
      glossShift=.057+.037*low;
      // Open sprays have cooler shadows and sparse warm outer shoots.
      // Let very distant plants integrate to the vertex colours alone.
      if(px<.34){
        float mass=siteNoise(spray*2.694+vec2(12.127,5.312))-.5;
        float sun=siteNoise(mat2(.84,.54,-.54,.84)*spray*6.35+1.27*mass)-.5;
        float shade=(.592*mass+.688*sun*(1.-smoothstep(.046,.189,px)))
                 *(1.-smoothstep(.117,.34,px));
        pigment*=1.+shade*vec3(1.029,.934,.899);
        crossSlope=shade*.172;
        // Screen the shaded inner twigs with two irregular orders of
        // pinnae. Their ribs are shared. A lighter blade catches the
        // sun with one edge, never with a dark border all the way round.
        if(px<.047){
          vec2 tissue=mat2(.823,-.571,.571,.823)*spray;
          tissue+=vec2(.061*mass+.035*sun,.033*mass-.047*sun);
          float grain=siteNoise(tissue*34.71)-.5;
          pigment*=1.+.419*grain*(1.-smoothstep(.013,.037,px));
          for(int tier=0;tier<2;tier++){
            float scale=(tier==0?3.267:5.863)*(1.+.21*thorn+.16*fir);
            float pairs=4.9+2.5*thorn+4.46*fir;
            float fw=px*scale*pairs;
            if(fw<.792){
              vec2 tile=(tier==0?tissue:mat2(.532,.847,-.847,.532)*tissue+3.285)*scale;
              vec2 id=floor(tile);
              float bend=siteHash(id+vec2(27.32,-11.63));
              float colour=siteHash(id+vec2(-5.117,13.289));
              vec2 dir=normalize(vec2((bend-.5)*3.32,.04+.66*colour));
              vec2 delta=fract(tile)-.5;
              vec2 blade=vec2(dot(delta,vec2(dir.y,-dir.x)),dot(delta,dir));
              blade.x+=.124*(colour-.51)+.176*blade.y*blade.y-.073*sun;
              float spread=abs(blade.x);
              float fork=blade.y-spread*(.413+.476*colour+.341*fir);
              float track=pairs*fork+.316*sign(blade.x)+.637*colour+.154*sun;
              float lobe=fract(track)-.5;
              float v=clamp(fork+.39,0.,1.);
              float arc=spread/(.071+.311*(1.-v*v));
              float gaps=abs(lobe)*(.98+.45*fir)+1.245*(arc-.491)*(arc-.491);
              float fade=(1.-smoothstep(.154,.792,fw))*(1.-smoothstep(.299,.486,max(abs(delta.x),abs(delta.y))));
              float pin=(1.-smoothstep(.222-.119*fw,.409+.161*fw,gaps))*fade;
              float needle=1.-smoothstep(.026,.224+fw*.117,abs(lobe));
              float side=sign(blade.x)*(lobe+.17*sun);
              float level=.401*colour-.072+.324*sun+.61*side+.127*needle;
              pigment*=1.+level*pin;
              pigment+=pin*vec3(.032,.022,-.007)*colour;
              crossSlope+=pin*(side*.433+.127*dir.y);
              glossShift-=pin*(.037+.032*colour);
            }
          }
        }
      }
      pigment=clamp(pigment,vec3(.31),vec3(1.744,1.729,1.648));
      crossSlope=clamp(crossSlope,-.20,.20);
`
