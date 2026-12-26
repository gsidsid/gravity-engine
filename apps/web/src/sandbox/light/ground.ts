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
        `gN=n;gRough=mix(mix(mix(.95,.8,rock),.7,snow),.12,sat(slick*1.2));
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
      [finish, 'gTone=natural(open);gTone+=.032*vec3(.8,1.,.42)*living*(1.-rock)*(1.-snow)*(1.-sat(dot(gTone,vec3(6.))));\n#ifdef CHARTED\n  vec4 low=chartOf(p.xz+2.6*smoothstep(8.,45.,range)*ragged);low.a*=(1.-smoothstep(25.,95.,range))*(1.-rock)*(1.-snow)*(1.-scree)*open_;gTone=mix(gTone,mix(strewn(low.rgb*weave*mix(tufts(p.xz,max(length(px),length(py))),upright(p.xz,v,.17*rich*(1.-.6*biome.w),min(length(px),length(py))),smoothstep(3.,9.,range)*rich),p.xz,.9*sat(biome.w),biome.x,max(length(px),length(py))),natural(brush.rgb),brush.a),low.a);gAo=mix(gAo,sat(illumination.g*(1.-.5*shade)),low.a);gSun=mix(gSun,illumination.r*(1.-.91*shade),low.a);gN=normalize(mix(gN,normalize(side.xyz),.35*low.a));\n#endif\n  grow();gl_FragColor=vec4(0.);'],
    ]),
  }
})
