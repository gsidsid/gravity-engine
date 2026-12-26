import { chartGLSL } from '../genesis/lawn'
import { before, finish, splice, spliced, surface } from './splice'

/** Hands the ground of land/ground.ts to the light stage as a surface. */
export const ground = spliced(({ vertexSource, fragmentSource }) => {
  return {
    vertexSource,
    fragmentSource: splice(fragmentSource, [
      before('varying vec3 landPoint,eye;', surface + '#ifdef CHARTED\n' + chartGLSL + '#endif\n'),
      ['vec3 color=ground*(ambient+beamTint()*beam*(1.36*direct+.05)*mix(1.,cavity,.5));', 'vec3 color=ground;'],
      before(
        'float glint=',
        `gN=n;gRough=mix(mix(mix(.95,.8,rock),.82,snow),.12,sat(slick*1.2));
  gSun=beam;
  gAo=sat(ao);
  vec3 open=color;float open_=1.;
  `,
      ),
      [
        'wet,illumination.g,\n          beam*sat(dot(sun,normalize(side.xyz))),prevailing.z);',
        'wet,1.,.46,prevailing.z);\n  open=mix(open,color,paved);open_=1.-paved;gN=normalize(mix(gN,normalize(side.xyz),.85*paved));gRough=mix(gRough,.78,paved);',
      ],
      // The darkest turf is meant for a sky that also lit it by itself.
      [
        finish,
        `gTone=natural(open);
  gTone=mix(gTone,mix(vec3(.55,.585,.63),vec3(.69,.71,.735),sat(mid.z+.4*(broad.w-.5)))*(1.-.3*lip),snow*open_*(1.-.35*lip));
  gTone+=.032*vec3(.8,1.,.42)*living*(1.-rock)*(1.-snow)*(1.-sat(dot(gTone,vec3(6.))));
#ifdef CHARTED
  vec4 low=chartOf(p.xz+2.6*smoothstep(8.,45.,range)*ragged);
  low.a*=(1.-trodden)*(1.-smoothstep(25.,95.,range))*(1.-rock)*(1.-snow)*(1.-scree)*open_;
#ifdef SHORE
  low.a*=(1.-sandy)*smoothstep(.02,.5,p.y-SHORE+.8*(fine.z-.5)+.6*(mid.z-.5));
#endif
  float coarse=max(length(px),length(py)),narrow=min(length(px),length(py));
  float stands=smoothstep(3.,9.,range)*rich,turfy=1.;
  if(low.a>0.){
    // Bare soil and sand have no tufts.
    if(stands<1.&&rich>0.)turfy=mix(1.,tufts(p.xz,coarse),rich);
    if(stands>0.)turfy=mix(turfy,upright(p.xz,v,.17*rich*(1.-.6*biome.w),narrow),stands);
  }
  vec3 cover_=low.rgb*weave*turfy;
  if(low.a>0.&&biome.w>.01)cover_=fallen(cover_,p.xz,.9*sat(biome.w),biome.x,coarse);
  gTone=mix(gTone,mix(cover_,natural(brush.rgb),brush.a),low.a);
  gAo=mix(gAo,sat(illumination.g*(1.-.5*shade)),low.a);
  gSun=mix(gSun,illumination.r*(1.-.91*shade),low.a);
  gN=normalize(mix(gN,normalize(side.xyz),.35*low.a));
#endif
  grow();gl_FragColor=vec4(0.);`,
      ],
    ]),
  }
})
